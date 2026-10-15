# QO-M060 — Verified Replay & Backtest Integration

Status: **AUTHORIZED for QO-M060 only** by the current owner-pasted receipt. The manifest remains `owner_authorized: false`; `missionctl` records an asserted receipt and does not authenticate identity.

## Objective
Connect engine-owned verified historical replay/backtest evidence where an approved fixed read surface exists. If no eligible historical artifact exists, implement the bounded source-blocked path with a typed contract, validation, truthful empty states, and a safe read-only workspace.

## Scope and boundaries
- Campaign: `QO-REPLAY-RESEARCH-001`; mission: `QO-M060`; dependency: accepted QO-M050.
- Only the Observatory repository may be changed. Reuse accepted source inventories; do not guess paths or inspect protected repositories, shadow worktrees, restricted outcomes, credentials, or external data.
- No source engine execution or mutation, live/paper campaign, orders, market collection, fabricated candles/events/PnL, public deployment, or QO-M070+ work.
- A governance document or schema is not a historical data instance. Missing evidence stays `UNKNOWN`; inaccessible protected evidence is `BLOCKED`.

## Deliverables
- `SOURCE_ELIGIBILITY_MATRIX.md` with exact accepted evidence and `ELIGIBLE`, `BLOCKED`, `UNKNOWN`, or `NOT_APPLICABLE` classifications.
- Versioned replay contract and validation report, including ordering, time alignment, provenance, bounds, fixed-path behavior, and future-data leakage checks.
- A locked-design Replay/Backtest workspace that keeps controls unavailable until eligible source records exist.
- Updated integration matrix, project status, mission/report records, focused tests, independent review, and local commits.

## Acceptance
Full PASS requires at least one owner-approved historical dataset, a read-only adapter, verified provenance, reproducible replay, correct event/time alignment, and all required regression/security/UX checks. If no eligible source exists, close PARTIAL or BLOCKED; do not claim replay integration PASS.

## Verification and handoff
Run the checks in the owner request, record exact results and remaining limits in `MISSION_REPORT.md`, and stop after QO-M060. The smallest follow-up owner action is to approve one exact historical artifact and its fixed repository identity/path/hash, source mode, time semantics, and any fill assumptions.
