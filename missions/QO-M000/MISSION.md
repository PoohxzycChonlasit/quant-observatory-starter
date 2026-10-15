# QO-M000 — Source Truth & Harness Reconciliation

Status: **PLANNED — authorization NOT GRANTED.** Dependencies: none.

## Objective
Verify source-repo identity, latest accepted evidence, existing harness mechanisms and smallest genuine read-only adapter boundary.

## Expected output
Source truth register, integration matrix, research permissions, next vertical slice handoff.

## Non-negotiable boundary
No source repo modification, no protected evidence, no new captures or heavy tests. General constraints from `AGENTS.md` and `docs/SECURITY_GATES.md` remain in force.

## Verification and acceptance
- Record inspected source paths and exact version/Git SHA; UNKNOWN when unavailable.
- Provide command/test evidence relevant to output, include counterexamples or failures.
- Deliver mission-specific `MISSION_REPORT.md` and update `docs/PROJECT_STATUS.md` **only with verified results**.
- Use single integrator, selective read-only specialist reviews, bounded resource budget.
- Don't claim PASS merely because files exist. STOP if authority or source access is unsafe.

## Handoff
After verification report PASS/PARTIAL/BLOCKED/FAIL and propose at most one bounded next mission (or next approved item in a separately authorized campaign).
