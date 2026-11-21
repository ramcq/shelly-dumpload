#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (c) 2025-2026 Robert McQueen
//
// Checks the lines a diff adds to the documents against CLAUDE.md's writing rules.
// Usage: tools/lint-docs.js [git diff args]   (default: --cached, what is staged)
// Text in `backticks` is quoted, not used, and is skipped. Exits 1 on any finding.

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.join(__dirname, "..");
const MAX_COLUMNS = 100;

// Dated reports keep their history; the glossary and ADRs name the words to avoid.
const HISTORY_EXEMPT = /^docs\/outage-analysis-/;
const AVOID_EXEMPT = /^(GLOSSARY\.md|docs\/adr\/)/;
// Agent-skill setup files are written unwrapped by the skill that owns them.
const WIDTH_EXEMPT = /^docs\/agents\//;

// _Avoid_ entries that are ordinary words with other senses, so not checked by grep.
const ORDINARY = ["tank", "down", "primary", "disable", "export", "excess", "deficit",
  "broken", "unavailable", "master", "sink", "switch off", "emergency"];

// Words that tell how a rule was reached rather than state it; "would no longer" is not
const HISTORY = new RegExp("(?<!\\b(?:would|could|will|can) )" +
  "\\b(now|previously|used to|no longer|anymore|any more|was changed|recently)\\b", "i");

function avoidTerms() {
  const terms = [];
  fs.readFileSync(path.join(REPO_ROOT, "GLOSSARY.md"), "utf8").split("\n").forEach((l) => {
    const m = /^_Avoid_:\s*(.*)$/.exec(l);
    if (!m) return;
    m[1].split(",").map((t) => t.trim()).filter(Boolean).forEach((t) => {
      if (ORDINARY.indexOf(t.toLowerCase()) < 0) terms.push(t);
    });
  });
  return terms;
}

function escape(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Added lines of .md files: [{ file, line, text }]
function addedLines(diffArgs) {
  const diff = execFileSync("git", ["diff", "--unified=0", "--no-color"].concat(diffArgs,
    ["--", "*.md"]), { cwd: REPO_ROOT, encoding: "utf8" });
  const out = [];
  let file = null;
  let line = 0;
  diff.split("\n").forEach((l) => {
    let m;
    if ((m = /^\+\+\+ b\/(.*)$/.exec(l))) { file = m[1]; return; }
    if ((m = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(l))) { line = Number(m[1]); return; }
    if (file && l.startsWith("+") && !l.startsWith("+++")) {
      out.push({ file: file, line: line, text: l.slice(1) });
      line++;
    }
  });
  return out;
}

function lint(diffArgs) {
  const terms = avoidTerms().map((t) => ({
    // "terminal H1" names the terminal, which is how the label may appear
    term: t, re: new RegExp("(?<![\\w-])(?<!terminal )" + escape(t) + "(?![\\w-])", "i"),
  }));
  const findings = [];
  let inFence = false;

  addedLines(diffArgs).forEach((a) => {
    if (/^\s*```/.test(a.text)) { inFence = !inFence; return; }
    if (inFence) return;
    const where = a.file + ":" + a.line + ": ";
    const prose = a.text.replace(/`[^`]*`/g, "``");
    const isTable = /^\s*\|/.test(a.text);

    if (!isTable && !WIDTH_EXEMPT.test(a.file) && a.text.length > MAX_COLUMNS &&
        !/https?:\/\//.test(a.text)) {
      findings.push(where + a.text.length + " columns; wrap at " + MAX_COLUMNS);
    }
    if (!AVOID_EXEMPT.test(a.file)) {
      terms.forEach((t) => {
        if (t.re.test(prose)) {
          findings.push(where + "\"" + t.term + "\" is listed under _Avoid_ in GLOSSARY.md");
        }
      });
    }
    if (!HISTORY_EXEMPT.test(a.file)) {
      const m = HISTORY.exec(prose);
      if (m) {
        findings.push(where + "\"" + m[0] + "\" tells history; state the rule as it stands");
      }
    }
  });
  return findings;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const findings = lint(args.length ? args : ["--cached"]);
  findings.forEach((f) => console.error(f));
  if (findings.length) {
    console.error(findings.length + " documentation finding(s); see CLAUDE.md");
    process.exit(1);
  }
}

module.exports = { lint, avoidTerms };
