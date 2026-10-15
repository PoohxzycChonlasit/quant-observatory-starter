# Integration matrix — updated by QO-M030

Source snapshot checked at `2026-10-15T22:09:14.705Z` (2026-10-16 05:09:14.705 +07). This matrix records committed document/schema evidence only. Workflow, research, freshness, runtime, market state and trading outcomes are independent fields; unsupported values remain `UNKNOWN`.

| Project | Source identity and evidence | Verified claims | Explicitly unknown / excluded | Monitor status |
|---|---|---|---|---|
| Adaptive Multi-Regime Crypto Futures | `adaptive-futures`, `main`, HEAD `594f0486e52a74676a0e1b8b7f8a6475697c999b`; fixed artifact `docs/ai_os/CURRENT_LOOP.md`, SHA-256 `CE7A6B7235A2867B303F11398A13B3F8A691A9445421C65123DE4A157FE0A2B7`. | The approved workflow document records task `CANDIDATE_A_V3_SOURCE_BINDING_SUCCESSOR_IMPLEMENTATION_001` as `CLOSED`. The existing M020 adapter and provenance checks remain in use. | Source time and freshness are `UNKNOWN`; the older linked report still says `IN_PROGRESS` and `remote_verified=false`, so its deliverables remain unverified. Research gates, runtime, logs, market, orders, fills and outcomes were not read. | Overall `VERIFIED` for the workflow-document claim only; source validation `VERIFIED`; research, freshness and runtime `UNKNOWN`. |
| Polymarket EV Inventory Engine | Fixed repository `C:/quant/Polymarket-EV-Inventory-Engine`, branch `main`, HEAD `d8e3d7bb17ec776b3e0ecccca35604d2c4a66d3e`. The adapter reads committed Git blobs only: `README.md` SHA-256 `056450B60BF30EC60767E2CCACDB5E18099C309F3FB68F2CA257C29B13112861`; `schemas/run_manifest.schema.json` `29924A25967E1668CFE41C4690C3950EA3FDF420E3E6AFF1E72FE1AAB363EFB8`; `schemas/event.schema.json` `9DCA23E817A7DA3F58B9220D4F4AA3BEE2535C46374DE01FA36D537C79FB2754`. | The committed README describes V2 as bootstrap-only; both approved schema contracts pass required-field and safety-shape checks. The source repository/branch/HEAD and exact blob bytes are rechecked during each adapter read. | A current accepted workflow/research artifact, run/event instance, source timestamp, freshness and runtime status are absent, so they remain `UNKNOWN`. The M000 inventory last recorded the source worktree as dirty; M030 reads `HEAD` blobs and does not inspect or rely on its working tree. The external `C:/quant/polymarket-quant-data` workspace, protected shadow worktrees, outcomes and credentials were not opened. | Overall `UNKNOWN` because repository/schema evidence does not establish current workflow or research status; source validation `VERIFIED`; documented README state `BOOTSTRAP_ONLY`; freshness/runtime `UNKNOWN`. |
| OV1 Adaptive Volatility Quant | No approved source repository identity or read surface exists in the accepted M000 inventory. | None. No path was selected or probed. | Repository, HEAD, workflow, research, source time, freshness and runtime are all `UNKNOWN`. | `UNKNOWN` with reason `SOURCE_IDENTITY_UNKNOWN`; no source observation or evidence reference. |

## Read and integrity rules

- The Global Monitor returns exactly one record for each project and keeps overall status separate from source validation, documented state, workflow, research, freshness, runtime, source event time and application observation time.
- Evidence paths are project-specific allowlisted relative paths. The UI/API returns repository IDs and full Git HEADs, not local source-root paths or raw source bodies.
- Futures uses the established M020 adapter unchanged. Its Git worktree/index metadata race limitation remains: a concurrent change during Git metadata reads can create a small observation race even though artifact bytes and revision are checked before and after capture.
- Polymarket is bound to the fixed repository root and `main`. It reads only the three committed allowlisted blobs, verifies their Git object IDs and SHA-256 digests, and checks branch/HEAD again at the end. A source branch/HEAD change or malformed/missing artifact fails closed. Uncommitted working-tree content is intentionally not treated as committed evidence.
- Missing/unsupported information stays `UNKNOWN`. `STALE` requires a real source timestamp and an approved freshness rule; an Observatory check time, Git commit time, or UI clock is not source freshness. `BLOCKED` means a provenance/integrity contract failed. `ERROR` means an adapter or monitor request failed, not that an engine is unhealthy.
- No synthetic or real PnL is combined. No governance status is presented as runtime. No market event, order, fill, run, or outcome is invented or imported.

## Safety handoff

- No source engine repository was modified or executed. No credentials, wallet data, protected outcomes, runtime logs, external market data, or restricted datasets were accessed. No order endpoint, collector, repair, campaign promotion, external publish, or QO-M050+ mission was activated.
- The app's global status API is read-only, dynamic, and `no-store`; only `GET` is implemented. The source adapters call Git with fixed arguments and sanitized Git environment settings; they do not write into the source repositories.
- The current project-local `missionctl` runtime is stored under campaign ID `QO-FOUNDATION-001`; its schema is hardcoded to that campaign. Separate M030 and M040 receipts are recorded there without changing the default campaign authorization or relabeling earlier mission history. The active scope is the owner-authorized `QO-ANALYTICS-REPORTING-001 / QO-M040` only.

## QO-M040 analytics, journal, and local reports

QO-M040 adds derived workspaces over the accepted M030 status and a fixed set of Observatory-local documents. It adds no trading-source adapter and does not change the source evidence snapshot above.

| Project | Analytics and journal eligibility | Interpretation |
|---|---|---|
| Futures | Metrics `UNKNOWN`; journal `EMPTY`. | The approved workflow document is not a metric-bearing run or trade-event instance. |
| Polymarket | Metrics `UNKNOWN`; journal `EMPTY`. | README/schema evidence is not a run or event instance. |
| OV1 Options | Metrics `UNKNOWN`; journal `EMPTY`. | No approved source identity or research read surface is known. |

- `qo.analytics-workspace.v1` requires empty metrics, series and comparisons until eligible run records exist. No zero PnL, return, drawdown, win rate, or synthetic chart is supplied.
- `qo.journal-workspace.v1` has no event rows. `EMPTY` describes the Observatory's connected journal only and does not establish that an engine had no trades.
- The report registry reads only `missions/QO-M000/MISSION_REPORT.md` through `missions/QO-M030/MISSION_REPORT.md`, `docs/PROJECT_STATUS.md`, and `docs/INTEGRATION_MATRIX.md` inside this Observatory checkout. It returns file SHA-256 and report-declared mission status separately; its source timestamps remain `null`.
- `GET /api/reporting-workspace` is dynamic and `no-store`. Downloads require a fixed report ID plus the digest shown in the index; if local bytes change, the endpoint returns `409 REPORT_CHANGED`. It never accepts a path or a source-repository selector.
- `public/m040/report-archive-cover.png` is decorative UI artwork explicitly captioned `UI ART · NOT EVIDENCE`; it is not a source artifact.
- No external trading repository was opened directly for M040. The browser's existing M030 status fetch remained read-only against its already approved sources. No engine was executed and no market collection, orders, outcomes, credentials, or protected datasets were accessed.
- The M020 Futures Git metadata/index race remains. The M040 local report adapter rechecks path and file metadata around reads, but a hostile concurrent replacement of a path ancestor cannot be atomically excluded by these local filesystem checks.
- The M040 owner receipt and lifecycle are recorded by the metadata-only `missionctl` under its existing hardcoded `QO-FOUNDATION-001` runtime. The separate authorized task is `QO-ANALYTICS-REPORTING-001 / QO-M040` only; QO-M050+ is not authorized.
