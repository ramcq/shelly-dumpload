# shelly-dumpload

Shelly scripts controlling dump loads and heating relays on an off-grid Victron system at
Muttonhall.

## Where a fact goes

**README states; CONTROLS argues.** README says what a script does, reads, requires and how it
is deployed. Every *why* — the reason for a threshold, the alternative rejected, the cost paid
— is CONTROLS'. The rule and its reasoning:
[ADR 0002](docs/adr/0002-readme-states-and-controls-argues.md).

| Write it in | When it is about |
|---|---|
| `README.md` | one script |
| `CONTROLS.md` | two or more devices interacting, or any reason the site behaves as it does |
| `POWER.md` | the electrical installation, or the device inventory |
| `HEATING.md` | the heat plant |
| `HISTORY.md` | where past readings are logged, and how to query them |
| `GLOSSARY.md` | what a word means |
| `docs/adr/` | a decision, with what was rejected and what it cost |

POWER, HEATING and GLOSSARY argue within their own subject. README is the one document that
does not.

A table row or a clause may name another document's material. Prose that re-derives it goes in
the document that owns it, with a link to it from here.

## Code and commits

- A **commit** says what changed and why *this change*, in a body of about 3-8 lines. Reasoning
  that outlives the change moves to a document.
- **Code** says what it does and points at the document. `dhw-controller.js:1-12` is the shape.
  A comment is a line or two; a constant gets a trailing unit and meaning, not a paragraph.

Write plainly, in the fewest words that carry the reason, using the term GLOSSARY.md defines.
State; don't argue, tell anecdotes, or coin terms. A document section should read as rules
and their reasons, not as the history of how they were reached.

## Running things

Tests: `node --test tests/`. No dependencies and no build step — `tests/harness.js` stubs the
Shelly globals and exports a controller's internals. A behaviour test runs the device's path:
`boot()`, `deliver()`, `runTimers()`, `answer()`.

Commits run `.githooks/`: the doc lint on added lines, then the tests on the staged tree.

Several sessions work in this repo at once: make changes in a worktree, not the shared checkout.

`./deploy.py` writes to live plant. Deploy when the user asks, naming the device:
`./deploy.py --device <ip>`.

`Script.List` on a device is the record of what is running there. The documents keep no second
copy.

The site: `tools/site-status.py` for live readings. For history, `HISTORY.md` says whether to ask
the emoncms feeds or VRM (`tools/vrm-history.py`). The site LAN is reached over the user's VPN; when
nothing answers, ask the user to bring it up.

Review reads `CODING_STANDARDS.md` as well as this file.

## Agent skills

### Issue tracker

GitHub Issues on ramcq/shelly-dumpload, via `gh`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
