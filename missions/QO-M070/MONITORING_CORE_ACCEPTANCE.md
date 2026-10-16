# QO-M070 Monitoring Core Acceptance

**Verdict: PASS for the Monitoring Core only.** This is not full-product acceptance. QO-M060 remains `PARTIAL`; historical replay is not integrated and no replay dataset is approved.

## Scope and authority

- The user-pasted receipt `454aae19-de32-4f37-a1d2-ac9c6ad0b5df` authorizes QO-M070 only. Its exact asserted receipt is recorded in `MISSION_REPORT.md` and local mission metadata. The CLI records an operator assertion; it does not authenticate identity or launch agents.
- The fixed core manifest contains only QO-M070, caps heavy concurrency at one and read-only subagents at two, records a 120-minute proposed budget, stops on owner gates, and sets trading, source edits, protected data, replay access, paper promotion, and public deployment to false.
- No source trading repository was changed or executed. No protected outcomes, wallets, credentials, live market collection, order path, or paid service was accessed or activated.

## Acceptance matrix

| Criterion | Result | Evidence |
|---|---|---|
| Three projects are represented with source status separate from workflow, research, freshness, and runtime. | PASS | Production `GET /api/global-status` returned Futures, Polymarket, and OV1 in stable order. Current states and exact source references are recorded below and in `docs/INTEGRATION_MATRIX.md`. |
| Missing information stays explicitly unknown. | PASS | OV1 identity and all three projects' runtime/freshness remain `UNKNOWN`; research remains `UNKNOWN`. Analytics has no eligible metrics; the journal is `EMPTY` with an explicit warning that this does not mean no trades occurred. |
| Critical navigation, filtering, evidence detail, incidents, missions, reports, and replay states work locally. | PASS | Production browser navigation and project filters were exercised. Futures/Polymarket evidence detail exposed source paths and SHA-256 references. Replay showed no approved records and disabled playback controls. Reports and SHA-bound downloads were checked by the UI/API smoke. |
| No unresolved critical security defect remains. | PASS | Independent read-only security review found no proven critical defect. Known conditional local Git metadata and parent-path races remain documented in `SECURITY_RELIABILITY_REVIEW.md`. |
| Required regressions pass. | PASS | `npm test` 62/62; lint, typecheck, production build, starter validation, Python tests 14/14, and `git diff --check` pass. See `MISSION_REPORT.md` for the exact commands and results. |
| Locked visual architecture is preserved. | PASS with noted gaps | Light/Dark desktop and 375px mobile were inspected against the locked design. Base text-token contrast pairs exceed 4.5:1. 125% browser zoom and full keyboard-only journeys remain `UNVERIFIED`; see `UX_UI_VERIFICATION.md`. |
| Limitations remain visible and no trade data is invented. | PASS | No synthetic PnL, orders, fills, outcomes, incidents, market events, replay candles, or runtime status was added. Replay remains `PARTIAL` at the mission level and `UNKNOWN` by project data availability. |

## Current source evidence

| Project | Verified source evidence | Verified claim | Still `UNKNOWN` |
|---|---|---|---|
| Futures | Repository `adaptive-futures`, `main`, HEAD `594f0486e52a74676a0e1b8b7f8a6475697c999b`; `docs/ai_os/CURRENT_LOOP.md`, SHA-256 `CE7A6B7235A2867B303F11398A13B3F8A691A9445421C65123DE4A157FE0A2B7`. | Workflow document records the task as `CLOSED`; source validation is `VERIFIED`. | Research, freshness, source time, and runtime. The older linked report's deliverables remain unverified. |
| Polymarket | Fixed repository `C:/quant/Polymarket-EV-Inventory-Engine`, `main`, HEAD `d8e3d7bb17ec776b3e0ecccca35604d2c4a66d3e`; committed `README.md` SHA-256 `056450B60BF30EC60767E2CCACDB5E18099C309F3FB68F2CA257C29B13112861`, `schemas/run_manifest.schema.json` `29924A25967E1668CFE41C4690C3950EA3FDF420E3E6AFF1E72FE1AAB363EFB8`, and `schemas/event.schema.json` `9DCA23E817A7DA3F58B9220D4F4AA3BEE2535C46374DE01FA36D537C79FB2754`. | Allowlisted committed README/schema evidence is integrity-verified. Overall project status remains `UNKNOWN` because document integrity does not establish current workflow or research status. | Current workflow, research, source time, freshness, runtime, and outcomes. |
| OV1 Options | No approved repository identity or read surface. | None. No path was probed. | Source identity, workflow, research, freshness, source time, and runtime. |

The three source states are independent. Verified repository or schema evidence is not a runtime feed. The current source matrix and race notes remain in `docs/INTEGRATION_MATRIX.md`.

## Mission boundary

The Mission Center reports QO-M070 under `QO-CORE-ACCEPTANCE-001` after reading the separate local receipt. This is Observatory lifecycle metadata, not evidence of agent execution, trading runtime, or strategy readiness. QO-M060 remains `PARTIAL`; QO-RS002 or any later work requires new owner authorization. No replay source or dataset was admitted.
