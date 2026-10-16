# QO-RC002 — Operational workflow results

This matrix distinguishes direct production API checks, automated contract/model checks, source-blocked facts, and unobserved browser behavior.

| Workflow | Verified evidence | Remaining limit |
|---|---|---|
| Overview source truth | Production GET /api/global-status returned three projects, fixed evidence references, and separate overall/source/research/freshness/runtime fields. | Engine research and runtime remain UNKNOWN; owner UI observation pending. |
| Market Data catalog | Production API returned AVAILABLE, 30 UTC days, 8,640 BTCUSDT 5-minute candles, and the pinned hashes. | Static history is not current market state. Browser chart/date interaction was not observed. |
| Market Analytics | Full suite passed formulas, UTC grouping, gaps, bounds, and no-lookahead tests. | Descriptive public-market calculation only; rendered navigation not observed. |
| Historical Explore and market-only Replay | Full suite passed chart model, cursor, selected-day, gap, and future-row tests. | Browser controls were not exercised. Strategy Replay V1 remains unavailable; production source allowlists are empty. |
| Offline Research Lab configuration and execution | Production source was AVAILABLE. One default bounded API run saved against the fixed 8,640-row catalog as HYPOTHETICAL_OFFLINE_SIMULATION. | Not engine research, a backtest result, realized PnL, or live result. QA-created, not owner-observed. |
| Saved run and evidence report | Production retrieval matched the saved run ID/output digest. Markdown export returned 200 and 95,852 bytes with exact catalog provenance and UNKNOWN creation time. | Browser result view and download click were not observed. |
| Reports index, preview, and download | Production index returned 37 fixed documents. QO-AC001-M09 preview/download each returned 200 and matched its indexed digest. | RC002 closeout files remain local mission artifacts and are not added to the application allowlist. |
| Incidents and explanation | Diagnostic model tests passed UNKNOWN/BLOCKED/ERROR handling, evidence-linked records, and no invented causes. | No source-engine incident evidence is available. UNKNOWN does not become an incident. UI rendering was not observed. |
| Mission metadata | Production Mission Center API returned schema v2 and nine fixed records. | It reflects the existing Full Web campaign index; QO-RC002 is not registered there. No agent execution or engine runtime is inferred. |
| Journal note and export | Full suite passed browser-local note validation, persistence/readback, export, restore merge, and conflict tests. | Browser storage, reload, and download interaction were not observed; source-backed trade journal remains empty. |
| Settings and preferences | Full suite passed theme, timezone, density, palette, storage fallback, and update tests. | Rendered Light/Dark, reset, and browser persistence were not observed. |
| Stop, restart, and restore | Production server reached READY on port 3101 and all API checks passed. Earlier smoke stops recorded EXIT_130 and cleared their locks. The final Ctrl+C stop left a lock after the runner PID and listener were absent; guarded `npm run qo:recover-lock -- --port 3101` removed it without terminating a process. Final status is lock ABSENT/port FREE. Export, idempotent restore, and cross-origin rejection passed. | Browser-profile restore UI and owner shutdown observation remain pending. |

The browser policy was not bypassed. No screenshots, desktop/mobile measurements, 375px rendering, zoom, keyboard walkthrough, or visible download behavior are claimed. Final rendered acceptance is OWNER_VISUAL_ACCEPTANCE_PENDING.
