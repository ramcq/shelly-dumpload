// SPDX-License-Identifier: MIT
// Copyright (c) 2025-2026 Robert McQueen
//
// Cross-references between the documents and from code to them. Run with: node --test tests/

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.join(__dirname, "..");

// Tracked-looking sources: top-level scripts and documents, and docs/ (not worktrees)
function sources() {
  const top = fs.readdirSync(REPO_ROOT)
    .filter((f) => /\.(js|md)$/.test(f))
    .map((f) => path.join(REPO_ROOT, f));
  const docs = [];
  (function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".md")) docs.push(p);
    });
  })(path.join(REPO_ROOT, "docs"));
  return top.concat(docs);
}

// GitHub's heading anchor: lower case, punctuation dropped, spaces to hyphens
function slug(heading) {
  return heading.trim().toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .replace(/ /g, "-");
}

function anchorsOf(file) {
  return fs.readFileSync(file, "utf8").split("\n")
    .filter((l) => /^#{1,6} /.test(l))
    .map((l) => slug(l.replace(/^#+ /, "")));
}

test("every DOC.md#anchor cited from code or documents names a heading", () => {
  const broken = [];
  sources().forEach((file) => {
    const text = fs.readFileSync(file, "utf8");
    const re = /\b([A-Z]+\.md)#([\p{L}\p{N}-]+)/gu;
    let m;
    while ((m = re.exec(text)) !== null) {
      const target = path.join(REPO_ROOT, m[1]);
      if (!fs.existsSync(target) || anchorsOf(target).indexOf(m[2]) < 0) {
        broken.push(path.relative(REPO_ROOT, file) + ": " + m[0]);
      }
    }
  });
  assert.deepStrictEqual(broken, [], "a cited section was renamed or removed");
});

test("every relative markdown link names a file that exists", () => {
  const broken = [];
  sources().filter((f) => f.endsWith(".md")).forEach((file) => {
    const text = fs.readFileSync(file, "utf8");
    const re = /\]\(([^)\s#]+)(#[^)\s]*)?\)/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (/^[a-z]+:/.test(m[1])) continue; // http:, mailto:
      if (!fs.existsSync(path.join(path.dirname(file), m[1]))) {
        broken.push(path.relative(REPO_ROOT, file) + ": " + m[1]);
      }
    }
  });
  assert.deepStrictEqual(broken, [], "a linked document was moved or removed");
});
