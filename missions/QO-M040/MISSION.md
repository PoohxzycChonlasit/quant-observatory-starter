# QO-M040 — Analytics, Journal & Reports

Status: **PASS — see MISSION_REPORT.md.** Dependencies: QO-M030 (PASS). This records this authorized execution only; it does not authorize QO-M050 or later.

## Objective
Extend the Observatory with honest Analytics, Trade Journal, and Reports views. Display only source-backed local evidence; keep metrics and event rows UNKNOWN/EMPTY where eligible run or event instances are absent.

## Expected output
Versioned analytics and journal contracts; a read-only fixed-path local report index with SHA-256-bound downloads; responsive UI; updated integration matrix and project status; mission closeout evidence.

## Non-negotiable boundary
No PnL or outcomes are synthesized or aggregated. No orders, collectors, market events, protected outcomes, credentials, or source trading-repository writes are permitted. QO-M050+ is outside this authorization. General constraints from `AGENTS.md` and `docs/SECURITY_GATES.md` remain in force.

## Verification and acceptance
- Record inspected source paths and exact version/Git SHA; UNKNOWN when unavailable.
- Provide command/test evidence relevant to output, include counterexamples or failures.
- Deliver mission-specific `MISSION_REPORT.md` and update `docs/PROJECT_STATUS.md` **only with verified results**.
- Use single integrator, selective read-only specialist reviews, bounded resource budget.
- Don't claim PASS merely because files exist. STOP if authority or source access is unsafe.

## Handoff
After verification report PASS/PARTIAL/BLOCKED/FAIL and propose at most one bounded next mission (or next approved item in a separately authorized campaign).
