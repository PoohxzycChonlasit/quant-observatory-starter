# QO-M020 — First Verified Data Vertical Slice

Status: **PASS — bounded governance-status vertical slice verified under the QO-FOUNDATION-001 operator prompt (receipt recorded in missionctl).** Dependencies: QO-M010, PASS.

## Objective
Ingest one authorized source export through validated read-only adapter and display evidence in UI.

## Expected output
One project overview with provenance, test and export validation.

## Non-negotiable boundary
No writes to bot repo and no speculative fills/performance. General constraints from `AGENTS.md` and `docs/SECURITY_GATES.md` remain in force.

## Verification and acceptance
- Record inspected source paths and exact version/Git SHA; UNKNOWN when unavailable.
- Provide command/test evidence relevant to output, include counterexamples or failures.
- Deliver mission-specific `MISSION_REPORT.md` and update `docs/PROJECT_STATUS.md` **only with verified results**.
- Use single integrator, selective read-only specialist reviews, bounded resource budget.
- Don't claim PASS merely because files exist. STOP if authority or source access is unsafe.

## Handoff
After verification report PASS/PARTIAL/BLOCKED/FAIL and propose at most one bounded next mission (or next approved item in a separately authorized campaign).
