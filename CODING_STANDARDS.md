# Coding standards

Review applies these with CLAUDE.md's rules on where a fact goes and how code and commits are
written. Line width, GLOSSARY `_Avoid_` terms, history wording, dead anchors and commit shape
are checked by `.githooks/`; leave those to it.

## Terms

**A manufacturer's name for a thing is the term.** A terminal label, register number or wire
colour identifies it in a wiring table; it is not a term. The Grant calls terminal H1 the
back-up heater, so GLOSSARY defines *back-up heater* and lists `H1` under `_Avoid_`.

**A GLOSSARY entry says what a word means.** Thresholds, schedules, wiring and behaviour
belong in CONTROLS, HEATING or POWER, linked from the entry if needed.

**One signal has one name across controllers.** A topic read by two scripts (.164's input,
say) takes the same state name and helper name in both, and in both test files.

## Claims about equipment

**A claim about how manufacturer equipment behaves cites its source:** the manual and section,
a register map, or logged data. Without one it is marked unverified, not stated. Flag an
uncited claim about Quattro, Grant, Fröling or Shelly behaviour that a diff adds to a
document.

## Tests

**A behaviour change has a test through the broker:** `boot()`, `deliver()`, `runTimers()`
and `answer()` in `tests/harness.js`. A test that sets state and calls `checkSystemState()`
by hand misses a missing subscription, a lag to the next poll, and a reply that never lands.

**A test reads a threshold from the script's config**, so changing the number changes one
assertion, not the test names.

## Reviewing

**Trace a claim about code behaviour through the code before calling it a hard finding:**
from `processMqttMessage` to the relay. Say which lines show it.

**A diff that removes a documented cost or rule may carry a decision.** Read the commit
message and any ADR it touches before calling the removal a breach.
