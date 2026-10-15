# QO-M030 — Three-Engine Monitoring

Status: **PLANNED — authorization NOT GRANTED.** Dependencies: QO-M020.

## Objective
Read-only integration to remaining two engines, explicit UNKNOWN/STALE handling.

## Expected output
Global monitor with 3 project status sources and audit trail.

## Non-negotiable boundary
Preserve each engine research gates; unknown not live. General constraints from `AGENTS.md` and `docs/SECURITY_GATES.md` remain in force.

## Verification and acceptance
- Record inspected source paths and exact version/Git SHA; UNKNOWN when unavailable.
- Provide command/test evidence relevant to output, include counterexamples or failures.
- Deliver mission-specific `MISSION_REPORT.md` and update `docs/PROJECT_STATUS.md` **only with verified results**.
- Use single integrator, selective read-only specialist reviews, bounded resource budget.
- Don't claim PASS merely because files exist. STOP if authority or source access is unsafe.

## Handoff
After verification report PASS/PARTIAL/BLOCKED/FAIL and propose at most one bounded next mission (or next approved item in a separately authorized campaign).
