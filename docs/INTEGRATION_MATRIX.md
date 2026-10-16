# Integration matrix — engine snapshot accepted at M030, registry metadata through QO-DR001, market UX through QO-UX001

The three-engine source snapshot was checked at `2026-10-15T22:09:14.705Z` (2026-10-16 05:09:14.705 +07) and reused by M040–M070; M070 did not refresh external repository revisions. QO-PD001 and QO-MD002 add separate public historical-market artifacts; QO-MA001 and QO-UX001 add local calculations and viewing behavior only. These market missions do not update engine source identities or workflow/research/freshness/runtime statuses. Unsupported engine information remains `UNKNOWN`.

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

- No source engine repository was modified or executed through M070. No credentials, wallet data, protected outcomes, runtime logs, external market data, or restricted datasets were accessed. No order endpoint, collector, repair, campaign promotion, or external publish was activated.
- The app's global status API is read-only, dynamic, and `no-store`; only `GET` is implemented. The source adapters call Git with fixed arguments and sanitized Git environment settings; they do not write into the source repositories.
- At M030/M040 closeout, the default project-local `missionctl` runtime was stored under campaign ID `QO-FOUNDATION-001`; the active receipt at each point was recorded without relabeling earlier mission history. QO-M050 later adds an explicit fixed Diagnostics selector while preserving that shared history (details below).

## QO-M040 analytics, journal, and local reports

QO-M040 adds derived workspaces over the accepted M030 status and a fixed set of Observatory-local documents. It adds no trading-source adapter and does not change the source evidence snapshot above.

| Project | Analytics and journal eligibility | Interpretation |
|---|---|---|
| Futures | Metrics `UNKNOWN`; journal `EMPTY`. | The approved workflow document is not a metric-bearing run or trade-event instance. |
| Polymarket | Metrics `UNKNOWN`; journal `EMPTY`. | README/schema evidence is not a run or event instance. |
| OV1 Options | Metrics `UNKNOWN`; journal `EMPTY`. | No approved source identity or research read surface is known. |

- `qo.analytics-workspace.v1` requires empty metrics, series and comparisons until eligible run records exist. No zero PnL, return, drawdown, win rate, or synthetic chart is supplied.
- `qo.journal-workspace.v1` has no event rows. `EMPTY` describes the Observatory's connected journal only and does not establish that an engine had no trades.
- At M040 acceptance, the report registry covered M000 through M030 plus the two project documents. QO-M050 explicitly adds the M040 and M050 reports to the allowlist; the current registry reads M000 through M050 plus `docs/PROJECT_STATUS.md` and `docs/INTEGRATION_MATRIX.md`. It returns file SHA-256 and report-declared mission status separately; source timestamps remain `null`.
- `GET /api/reporting-workspace` is dynamic and `no-store`. Downloads require a fixed report ID plus the digest shown in the index; if local bytes change, the endpoint returns `409 REPORT_CHANGED`. It never accepts a path or a source-repository selector.
- `public/m040/report-archive-cover.png` is decorative UI artwork explicitly captioned `UI ART · NOT EVIDENCE`; it is not a source artifact.
- No external trading repository was opened directly for M040. The browser's existing M030 status fetch remained read-only against its already approved sources. No engine was executed and no market collection, orders, outcomes, credentials, or protected datasets were accessed.
- The M020 Futures Git metadata/index race remains. The M040 local report adapter rechecks path and file metadata around reads, but a hostile concurrent replacement of a path ancestor cannot be atomically excluded by these local filesystem checks.
- At M040 closeout, the M040 owner receipt and lifecycle were recorded by the metadata-only `missionctl` under the existing `QO-FOUNDATION-001` runtime. The separate M050 authorization is recorded below; QO-M060+ remains outside the current scope.

## QO-M050 incidents, diagnostics, and mission monitoring

- The source-engine evidence matrix above is unchanged. M050 adds no trading-source adapter. It derives current incidents from the already approved Global Monitor, the fixed local report registry, and observed failures of those Observatory read APIs.
- Project incidents require validated source `BLOCKED`/`ERROR`, or a `STALE` observation with a real source timestamp. Local report incidents are limited to file integrity/read `BLOCKED`/`ERROR`; report-declared mission statuses do not create engine incidents. Missing status or timestamp remains `UNKNOWN`.
- The Incident Center has deterministic local rules, source/project/reason/severity filters, evidence inspection, and browser-local acknowledgments. Acknowledgment does not alter the condition; no external notifications, collectors, or trading actions are connected. Historical first/last observation times remain `UNKNOWN` because no incident event stream is persisted.
- The Mission Center reads only the fixed Diagnostics/Foundation manifests, the shared local mission metadata file, and six fixed mission metadata files M000–M050. It preserves foundation history, exposes an M050 receipt record separately from the manifest's `owner_authorized: false`, and does not expose receipt contents. Missing per-record campaign labels remain `UNKNOWN`. QO-M060 is explicitly `OUT_OF_SCOPE` for this receipt.
- `GET /api/mission-center` is a fixed-path, read-only, dynamic, `no-store` endpoint. The explicit `missionctl --campaign-id QO-DIAGNOSTICS-001` scope accepts only M050 and keeps prohibited capabilities false. These are Observatory management metadata, not evidence of active agents, engine runtime, tokens, cost, CPU, or RAM.
- Mission reports and diagnostic exports are derived documents. Their declared statuses do not become independent completion proof. M050 report integrity is indexed by SHA-256; source timestamps for local reports remain `null`.
- M050 did not modify or execute any source trading repository and did not activate a collector, order path, market data source, protected outcome, or external notification. The existing Futures Git metadata/index race remains; the local report and mission file adapters also cannot atomically exclude a hostile concurrent replacement of a path ancestor.
- The local authorization receipt authorizes `QO-DIAGNOSTICS-001 / QO-M050` only. No QO-M060 or later work is started by this mission.

## QO-M060 verified replay and backtest research

- The accepted source snapshot at the top of this matrix is reused as-is; QO-M060 did not re-read source repositories or refresh their revisions. The detailed per-candidate classifications and exact accepted bases are in `missions/QO-M060/SOURCE_ELIGIBILITY_MATRIX.md`.
- No historical candle series, timestamped strategy decision, run/metric, order/fill/event instance, simulation configuration, or replay dataset provenance is `ELIGIBLE` for any of the three projects. Missing instances remain `UNKNOWN`; explicitly protected/unapproved surfaces remain `BLOCKED`; approved workflow/schema documents are `NOT_APPLICABLE` as replay records.
- `docs/contracts/REPLAY_V1.md` defines `qo.replay-dataset.v1` and `qo.replay-workspace.v1`. `src/lib/replay-contract.js` has an empty fixed production source-path allowlist for all three projects. No replay source adapter, read endpoint, or source repository path was added.
- Replay and Backtest UI uses the existing locked shell and report index. It displays the three-engine eligibility table, explicit `UNKNOWN` data classes, a no-data chart/timeline, disabled controls, and an empty backtest run table. It does not calculate PnL or surface fixture values.
- The replay contract validator enforces source/project identity, fixed allowlist membership, exact SHA-256 input equality, 5 MiB and record-count limits, canonical UTC times, event/candle association, and ordered finite OHLC records. Candle times are close times; each event association must fall in the exact half-open `[close - resolution, close)` interval, even across gaps or at the final row. Cursor selection reveals a candle's OHLC only once its close is at or before the cursor, reveals events only at their source time, and defers a future associated close timestamp. The validator's positive fixtures are in-memory test values, not an admitted dataset.
- The local report index now covers QO-M060 plus its source eligibility and replay validation reports, all through fixed Observatory-local paths and digest-bound reads. These local document hashes are not source-data provenance.
- `missionctl --campaign-id QO-REPLAY-RESEARCH-001` is restricted to `QO-M060`, uses one heavy-concurrency slot, and keeps source writes, protected datasets, live orders, paper promotion, and public deployment false. Shared mission history remains `QO-FOUNDATION-001`; the asserted receipt is stored separately. The Mission Center shows M060 state and QO-M070 `OUT_OF_SCOPE`.
- No source engine, collector, market feed, trading action, credential, wallet, protected outcome, or restricted dataset was accessed, executed, or modified. No QO-M070+ work began.
- Full Replay Integration is not verified without an eligible source and is not claimed as `PASS`; the M060 bounded source-blocked result is `PARTIAL`.

## QO-RS001 replay-source path metadata update


## QO-M070 Monitoring Core acceptance

- M070 is authorized by the separate `QO-CORE-ACCEPTANCE-001` receipt and is closed `PASS` for Monitoring Core acceptance only. It did not change the accepted source revision snapshot above or reopen the QO-RS001 path investigation.
- The Global Monitor production route returned exactly Futures, Polymarket, and OV1 in stable order. Source validation remains separate from workflow, research, freshness, runtime, and Observatory check time. The Futures workflow document and Polymarket README/schema evidence remain the only verified source claims; OV1 identity remains `UNKNOWN`.
- The independent read-only Futures and Polymarket adapters are now awaited concurrently by the Global Monitor while maintaining fixed output order and per-adapter error isolation. Five local production samples measured a 754.56ms median versus 1,472.31ms before this change. This is a local measurement, not a service-level target and not a new source status.
- The Mission Center reads fixed M070 metadata and selects the separate core-acceptance manifest/receipt while keeping the shared metadata history identity `QO-FOUNDATION-001`. It preserves M060 `PARTIAL`, treats the asserted receipt as metadata rather than authentication, and leaves later missions outside scope.
- `missions/QO-M070/MISSION_REPORT.md` records the browser/API acceptance, exact test commands, unknowns, screenshot export limitation, and reviewer findings. No M070 change added trading PnL, orders, fills, market events, runtime feeds, replay data, or source-project writes.
- No QO-RS002 or later mission is authorized by the M070 receipt. The Futures Git metadata/index race and local parent-path replacement race remain disclosed.

## QO-FE001 Futures historical export capability review

- QO-FE001 revalidated the accepted Futures repository identity at `adaptive-futures`, `main`, HEAD `594f0486e52a74676a0e1b8b7f8a6475697c999b`, and inspected a bounded set of exact committed documentation/code blobs. It did not refresh or replace the existing M030 workflow evidence snapshot.
- The reviewed scanner replay types represent evaluation results and metrics; the universe snapshot types represent instrument eligibility. They do not provide a verified historical market candle/event dataset or export path. The persistence architecture document mentions an existing public-data recorder and bounded conversion, but its implementation and applicability to Futures historical research were not verified.
- No exact historical artifact path, source-data hash, run/dataset identity, source mode, candle/time semantics, event schema, or fill assumption is approved. Futures replay availability therefore remains `UNKNOWN`; QO-M060 remains `PARTIAL`.
- QO-FE001 did not read data instances, run source code, modify a trading repository, change the replay allowlist, or activate data collection. The production replay allowlist remains empty for all projects. The bounded metadata-enumeration deviation and remaining Git metadata race are detailed in `missions/QO-FE001/MISSION_REPORT.md`.
- The next safe step requires owner selection of one exact immutable artifact or a new narrowly scoped authorization naming safe recorder/storage/schema code paths. QO-FE001 does not authorize capture, QO-RS002, or any trading activity.

## QO-FE002 Futures recorder, storage, and export handoff

- At the expected source root, branch, and revision, the fixed Observatory logical ID remains adaptive-futures. The observed Git remote repository slug differs from that logical ID; FE002 used the fixed project mapping and records the unresolved reconciliation in its report.
- Static review verified public WebSocket capture smoke paths in src/adaptive_futures/cli.py. They start a capture runner and create a current-time/UUID session identifier; if run, these paths collect new data. They do not establish an offline historical exporter and were not executed.
- data_operations/contracts.py, capsule.py, and registry.py define generic metadata, capsule, and registry operations. The reviewed data_operations/cli.py exposes list, inspect, sample, verify, query, doctor, and capsule-build, with no export command in that module. Sample/query can read registered data paths; capsule-build writes into the source research registry directory if run. These do not prove an eligible dataset instance, exact source artifact bytes, Replay V1 timestamp/candle/event semantics, or historical export behavior.
- docs/architecture/DATA_PERSISTENCE_ARCHITECTURE.md documents raw-to-canonical conversion and storage. The implementation path remains unverified. The default registry content is under an excluded research path and was not read.
- No source data instance was opened or hashed. No source repository write or execution, network collection, Replay admission, or allowlist update occurred. Futures historical artifact path, provenance, source mode, timezone, resolution, candles/events, and fill assumptions remain UNKNOWN; the production Replay allowlist remains empty.
- See missions/QO-FE002/SOURCE_PRODUCER_CAPABILITIES.md, FUTURES_DATA_HANDOFF.md, and OWNER_ADMISSION_REQUEST.md for exact blob IDs, boundaries, limits, and the next owner action.

## QO-PD001 — public historical market data (separate from engine evidence)

| Artifact | Verified evidence | Status and limits |
|---|---|---|
| Binance USD-M Futures `BTCUSDT`, `5m`, `2026-10-01 UTC` | One exact daily ZIP from `data.binance.vision`; 13,773 raw bytes; publisher checksum and archive SHA-256 both `10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e`; extracted CSV SHA-256 `77f4af057831db20ac57bfc50fee3c73a63d0b474d21c89e08d51ec1f2588243`; normalized candle digest `e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb`; 288 complete, ordered, unique five-minute rows. | Local historical market artifact `AVAILABLE` only after both the raw archive checksum evidence and normalized candle digest verify. Source object `Last-Modified=2026-10-02T09:20:12Z`. It is not a live feed and does not establish current market state. No engine, workflow, research, freshness, runtime, order, fill, or outcome status is inferred. |

- Raw ZIP and official `.CHECKSUM` are retained under `missions/QO-PD001/data/raw/`; normalized `qo.public-market-candles.v1` is in `src/data/public-market/btcusdt-5m-2026-10-01.json`. The contract keeps the original source close timestamp and separately computes the exclusive interval end. It is explicitly separate from `qo.replay-dataset.v1`.
- The Market Data Explorer draws only the source candle prefix through its playback cursor. The production strategy Replay V1 allowlists remain empty and QO-M060 remains `PARTIAL`; no market data was admitted to strategy replay.
- The official README and terms were read on `github.com` during preflight, outside PD001's explicit `data.binance.vision` public-network host allowlist. This deviation is disclosed in `missions/QO-PD001/SECURITY_REVIEW.md`; only the approved Binance data and checksum URLs were used for acquisition.
- QO-PD001 closes `PARTIAL` due that preflight scope deviation. Exact source evidence, contract semantics, test results, browser observations, and remaining risks are in `missions/QO-PD001/`.

## QO-DR001 Futures dataset registry metadata review

- The exact committed registry blob at the accepted Futures revision was checked as mode `100644`, Git blob `0dc0388653122889b7123af591cd08baac1a6ab1`, 13,098 bytes, SHA-256 `89acac73f3ee329c4cde5d839024e439346bb3aeb7d51ebf4af66d17d8ab0f54`. Its bounded JSON parse passed duplicate-key rejection and registry-level consistency checks.
- No entry met the positive-evidence test for `PUBLIC_CANDIDATE`: the review did not establish an explicit public/non-protected data class together with an authorized historical replay research use. Restricted versus unknown details and counts are withheld because source permission to publish those aggregates was not established.
- The registry's dataset IDs, relative references, provenance claims, and fingerprints do not prove an artifact exists or validate its bytes. No referenced path or dataset content was read. Replay V1 field mapping remains unverified for any candidate.
- This metadata review does not change engine workflow/research/runtime status. QO-M060 remains `PARTIAL`, the production Replay V1 allowlists remain empty, and the separate QO-PD001 Binance market sample is not a strategy replay source. The known Futures logical-ID/remote-slug discrepancy from QO-FE002 remains unresolved.
- QO-DR001 closes `PARTIAL`; see `missions/QO-DR001/` for exact evidence, redaction, and the next owner decision.

## QO-MA001 — derived historical market statistics (separate from engine analytics)

| Input | Derived view | Status and limits |
|---|---|---|
| Only the locally retained PD001 `qo.public-market-candles.v1` sample: Binance USD-M Futures BTCUSDT, `5m`, `2026-10-01 UTC`, 288 complete rows; raw ZIP SHA-256 `10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e`; normalized candle digest `e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb`. | Contract `qo.market-analytics.v1`: close-to-close change and simple return, SMA/EMA 10/20, unannualized 20-return realized volatility from squared log returns, candle range and percent of open, source base volume, and trailing 20-candle average volume. | Available only after the existing PD001 source gate passes. These are static market-derived statistics, not engine/run analytics, strategy returns, Replay/backtest results, signals, PnL, or live market state. One UTC day does not support long-term or statistical robustness claims. |

- The price/volume chart, overlays, metric summary, and selected-candle details are calculated from candles through the playback cursor only. Five-minute gaps reset close returns and rolling windows; no values or candles are interpolated. Warm-up values remain `null` and are shown as insufficient history.
- The existing engine analytics statuses remain `UNKNOWN` for Futures, Polymarket, and OV1. QO-M060 remains `PARTIAL`, and Replay V1 production allowlists remain empty. QO-MA001 did not read or modify any engine repository, download data, or activate a feed.
- The source remains under Binance's published CC BY-NC-SA 4.0 terms for attributed noncommercial use. See `missions/QO-MA001/MARKET_ANALYTICS_CONTRACT.md` and `MISSION_REPORT.md` for formulas, verification, browser observations, and remaining limits.
- QO-MA001 closes `PARTIAL`: desktop Light/Dark and cursor/overlay behavior were observed in the production build, while 375×812/mobile layout, 125% zoom, and browser rendering of source-error states remain unverified. Contract tests cover malformed, missing, and changed-digest source cases.

## QO-MD002 — multi-day public historical market data

| Dataset | Verified evidence | Status and limits |
|---|---|---|
| Binance USD-M Futures `BTCUSDT`, `5m`, `2026-09-30` through `2026-10-02 UTC` | Fixed archive/checksum pairs for Sep 30 and Oct 2 acquired from `data.binance.vision` with HTTP 200, no redirects, publisher checksum match, and independently verified archive/CSV hashes; accepted Oct 1 PD001 bytes reused. Each day has 288 ordered unique rows; combined count is 864/864, with zero missing intervals and duplicates. Combined normalized SHA-256: `8996cf1c50c31dba4a1e06e818b340322d957a0969134f39bef687a79c49a8ab`. | Static, local historical market data only. It does not establish live price, engine workflow/research/runtime, strategy performance, Replay eligibility, orders, fills, PnL, or outcomes. Publisher checksum matching is file-integrity evidence, not an accuracy/completeness warranty. Original Oct 1 acquisition time remains `UNKNOWN`. |

- `qo.public-market-multiday.v1` is separate from and leaves `qo.public-market-candles.v1` unchanged. Its fixed day manifests bind exact source URLs, effective URLs, hashes, publisher checksum evidence, extracted CSVs, row coverage and normalized daily digests. Full evidence and exact URLs/hashes are in `missions/QO-MD002/MULTIDAY_SOURCE_VERIFICATION.md`.
- The explorer provides day selection and previous/next navigation, a causal three-day cursor, cursor-prefix analytics, per-day evidence details, and a chart bounded to 288 source-time slots. Continuous adjacent five-minute candles carry SMA/EMA/returns/volume/RV history across midnight. Missing intervals remain blank and reset rolling calculations; no candle is synthesized.
- The multi-day contract resolves missing local data as `UNKNOWN`/missing and invalid or changed provenance/data as `ERROR`, withholding candles. In the accepted fixed bundle all three source days are `AVAILABLE`, complete, and gap-free.
- New UI production browser checks remain `UNVERIFIED`; the new desktop, theme, mobile, and zoom rendering was not observed. The owner's previously reported 3/3 checks are documented only as `OWNER_ATTESTATION_ONLY` and do not change earlier mission reports. See `missions/QO-MD002/UI_ACCEPTANCE_REPORT.md` and `OWNER_QA_ACCEPTANCE_ADDENDUM.md`.
- Source license handling follows the already accepted Binance CC BY-NC-SA 4.0 noncommercial/attribution interpretation. Commercial redistribution, public hosting, and sale are not authorized. No engine repository, registry, restricted result, credential, market collector, or trading path was accessed or changed.
- Engine source statuses remain unchanged. QO-M060 remains `PARTIAL`; Strategy Replay V1 production allowlists remain empty. QO-MD002 closes `PARTIAL` because browser acceptance is unverified. See `missions/QO-MD002/MISSION_REPORT.md`.

## QO-UX001 — market chart behavior (derived UI only)

| View | Verified behavior | Status and limits |
|---|---|---|
| Explore | Full selected UTC date by default; 2×/4× fixed-source-time zoom, bounded pan, selected-candle inspection, overlays, and BTC volume. Statistics are indexed to the selected candle using contiguous prior source rows. | Retrospective display of the verified 864-row MD002 bundle. It does not claim that later candles were available to a historical agent at an earlier time. |
| Replay | Only the prefix through the cursor supplies candles, overlays, and metrics. Short prefixes fit their visible elapsed time; longer views use at most 288 source-time slots. | Market-history replay only; it is not strategy Replay V1, backtest, order, or PnL evidence. |

- Both modes retain the existing pinned `qo.public-market-multiday.v1` provenance and the unchanged combined normalized-row SHA-256 `8996cf1c50c31dba4a1e06e818b340322d957a0969134f39bef687a79c49a8ab`. Explore and Replay use separate analytics inputs; source JSON, schemas, source allowlists, and engine repositories were not modified.
- A local `next start` process on 127.0.0.1:3001 began before current HEAD and the `.next` build metadata. That is the best-supported stale-app explanation for the reported one-day `168/288` display, but the screenshot was not attached and its process association is unverified. Owner-operated review uses `npm run dev -- --port 3002`.
- QO-UX001 automated checks are recorded in `missions/QO-UX001/TEST_VERIFICATION.md`. Browser verification remains `UNVERIFIED`; QO-UX001 closes `PARTIAL` with engineering complete and visual acceptance pending. The Futures Git metadata/index race remains recorded; this mission did not exercise it.
- Engine workflow/research/runtime remain unchanged, QO-M060 remains `PARTIAL`, Strategy Replay V1 production allowlists remain empty, and source terms remain CC BY-NC-SA 4.0 under the accepted attributed noncommercial local-use interpretation.

## QO-FW001 scope note

QO-FW001 makes no change to the three source-project integrations represented above and did not refresh their source revisions or invoke the Global Monitor endpoint. It adds Observatory-local navigation, reporting preview, mission metadata, local display preferences, and a historical Market Data reuse path. Futures and Polymarket statuses remain exactly as supported by the accepted source evidence in this matrix; OV1 source identity remains `UNKNOWN`. These local UI capabilities do not supply engine research/runtime, Replay datasets, orders, fills, or PnL. The fixed policy manifest for QO-FW001 retains `owner_authorized: false` and its authorization reference is only the attached instruction metadata. See `missions/QO-FW001/SECURITY_AND_SOURCE_BOUNDARIES.md` and `missions/QO-FW001/MISSION_REPORT.md`.

## QO-FW002 — Full Web V1 owner acceptance closure

- The owner attested that all eight QO-FW001 workflows passed and reported “No additional defects reported.” This is `OWNER_ATTESTATION_ONLY`, with no screenshots, browser version, observation timestamp, measured viewport/zoom, or browser-session build binding. The owner-tested build ID remains `UNKNOWN`.
- The local release verdict is `LOCAL_FULL_WEB_V1_ACCEPTED_WITH_LIMITATIONS` for local read-only research scope only. This does not alter the source snapshot or claim engine integration, runtime, current market state, trading metrics, or strategy Replay availability.
- QO-FW002 preserves the 58/95 previously verified weight, records 14/95 as owner-attested workflow criteria, and leaves 23/95 unverified. Independent browser E2E remains 0/8. Full mapping is in `missions/QO-FW002/ACCEPTANCE_MATRIX_RECONCILIATION.md`.
- The normalized public-market artifact digest and empty production Replay V1 allowlists were rechecked using Observatory-local files and tests. No trading-source repository, protected dataset, collector, live feed, order path, or new source was accessed or modified.
- QO-M060 remains `PARTIAL`; Futures/Polymarket/OV1 engine research and runtime remain `UNKNOWN` under the accepted evidence. The known Futures Git metadata/index race remains. QO-FW002 is a documentation-only acceptance closeout and does not authorize a later mission.

## QO-AC001 public historical market catalog

| Dataset | Verified evidence | Status and limits |
|---|---|---|
| Binance USD-M Futures `BTCUSDT`, `5m`, 2026-09-15 through 2026-10-14 UTC | `missions/QO-AC001/data/catalog.json`, SHA-256 `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28`; 30 per-day normalized files; combined canonical rows SHA-256 `ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0`. 27 missing dates were acquired via 54 exact-host HTTP 200 responses without redirects; 3 accepted dates were reused. | All 30 daily partitions have 288/288 ordered rows and zero gaps or duplicates. Static public market history only; no live market, engine activity, strategy result, order, fill, PnL, or Replay V1 admission is implied. Terms remain CC BY-NC-SA 4.0 for attributed local noncommercial research. See `missions/QO-AC001/DATA_CATALOG_REPORT.md` and `docs/contracts/PUBLIC_MARKET_CATALOG_V1.md`. |

- The new `qo.public-market-catalog.v1` is separate from the accepted fixed three-day `qo.public-market-multiday.v1`; the earlier schema, source digest, row bound, and artifact remain unchanged. A fixed-path no-store API reads only the pinned local catalog and its allowlisted normalized partitions. Missing catalog bytes resolve to `UNKNOWN`; changed/malformed bytes resolve to `ERROR` and candle rows are withheld.
- The Market Data workspace consumes the 30-day catalog. The existing public-market Explore/Replay controls remain market-only and causal through the selected cursor. This catalog does not update engine source identities or workflow/research/freshness/runtime statuses. Futures/Polymarket/OV1 engine analytics remain `UNKNOWN`, QO-M060 remains `PARTIAL`, and production Strategy Replay V1 allowlists remain empty.

## QO-AC001 Mission 2 — descriptive market research analytics

| Input | Derived view | Status and limits |
|---|---|---|
| The exact pinned 30-day Binance USD-M Futures BTCUSDT 5m catalog above: 8,640 rows, combined normalized candle SHA-256 `ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0`. | Contract `qo.market-research-analytics.v1`: close log/simple returns, unannualized 20/60/288-return realized volatility, 288-close market-price drawdown, rolling BTC volume, 30 UTC daily comparisons, UTC hour profiles, and complete UTC-aligned 15m/1h bars. | Descriptive market history only. Input is capped at 8,640 rows; gaps reset rolling windows and are counted; incomplete aggregate buckets are withheld. No strategy/portfolio performance, PnL, signal, predictive, live-market, or Replay eligibility claim is made. Analytics and formulas are separate from the engine metrics, which remain `UNKNOWN`. UI/browser rendering at mobile/zoom is not yet visually verified. |

- The calculation implementation is `src/lib/market-research-analytics.js`; the separately labelled Analytics block is `src/components/market-analytics-summary.tsx`. The report displays the pinned catalog digest and links to Market Data source details. Full formulas, warm-up behavior, units, numerical checks, and source boundaries are specified in `docs/contracts/MARKET_RESEARCH_ANALYTICS_V1.md`.
- Focused tests exercise percentiles and formulas, boundary windows, gaps, UTC grouping, no-lookahead prefixes, catalog-wide counts, invalid data, and the row limit. Exact results are in `missions/QO-AC001/MARKET_ANALYTICS_REPORT.md`. This work did not access or modify an engine repository or activate a feed; production Strategy Replay V1 allowlists remain empty.

## QO-AC001 Mission 3 — offline hypothetical Research Lab

| Input | Derived view | Status and limits |
|---|---|---|
| The exact pinned 30-day Binance USD-M Futures BTCUSDT 5m catalog above. Run provenance embeds the catalog/candle digests and all 30 daily source/archive/checksum/normalized-partition references. | `qo.research-lab-run.v1`: one bounded long-only SMA crossover simulator, completed-close signal and next-observed-open fill semantics, hypothetical fees/slippage, cash sizing, close-marked drawdown trigger, explicit split/sensitivity, and deterministic run/output hashes. | `HYPOTHETICAL_OFFLINE_SIMULATION` only. This is not realized PnL, an engine backtest, live result, current market state, or Strategy Replay V1 evidence. Stored runs are local self-consistency artifacts, not signed/tamper-proof records. Engine source identities and metrics are unchanged; production Replay V1 allowlists remain empty. Visual/browser acceptance remains unverified. |

- The Lab reads only the fixed catalog adapter and writes only to the Observatory-local bounded `.qo-runtime/research-lab/runs/` store. Requests cannot supply a source, path, candle set, engine strategy, or network endpoint. Contract, tests, example hashes, and limits are in `docs/contracts/RESEARCH_LAB_V1.md` and `missions/QO-AC001/RESEARCH_LAB_VERIFICATION.md`.
- Tests cover deterministic calculation, timing/no-lookahead, risk and accounting semantics, schema drift, changed/missing/malformed data, and bounded persistence. No source engine repository, protected outcome, credential, collector, order path, or additional market host was accessed or changed.

## QO-AC001 Mission 4 — source-neutral engine evidence readiness

- `qo.engine-evidence-bundle.v1` is implemented as a strict Observatory-side contract for source identity/revision, dataset and research-run identity, strategy/configuration identity, typed decision/risk/incident/heartbeat/agent-receipt/resource records, separate source/observation/ingestion times, freshness rules, ordering, deduplication, exact artifact provenance and bounded evidence pointers. The validator is not a source adapter and does not authenticate a source or establish runtime readiness.
- The approval manifest at `missions/QO-AC001/source-approval-manifest.json` contains zero entries. `APPROVED_ENGINE_EVIDENCE_SOURCE_PATHS` remains empty for Futures, Polymarket and OV1. A manifest assertion cannot activate an adapter or change the independent empty Strategy Replay V1 allowlists.
- Current sources remain exactly as previously verified: Futures workflow document only; Polymarket README and schema integrity only; OV1 repository identity and source path `UNKNOWN`. No engine repository was accessed during Mission 4. The source-specific field gaps and proposed future static export boundary are documented in `missions/QO-AC001/ENGINE_EVIDENCE_INTEGRATION_REQUEST.md`.
- In-memory synthetic contract tests cover valid typed records, malformed/extra fields, changed source digest/length, path traversal, distinct `UNKNOWN`/`BLOCKED`/`ERROR`/`EMPTY`, source freshness, record/time ordering, duplicate identities, cross-reference failures, telemetry limits, approval scope binding and proof that a manifest does not populate a production allowlist. Exact command and results are in `missions/QO-AC001/MISSION_REPORT.md`.

## QO-AC001 Mission 5 — workspace integration

- Overview, Terminal, Replay & Backtest, Analytics, Trade Journal, Incidents, AI Missions, Reports, Market Data, and Settings retain their existing fixed-source and status contracts. Research Lab remains a separately labeled additional workspace. Workspace behavior, controls, and missing evidence are catalogued in `missions/QO-AC001/WORKSPACE_INTEGRATION_REPORT.md`.
- Recovery controls retry the already fixed Overview monitor, market analytics/catalog, report preview, or report index reads. The 29-document Reports allowlist includes QO-AC001 progress and evidence artifacts and binds previews/downloads to indexed local bytes; it does not accept caller-selected filesystem paths.
- The source-backed Trade Journal remains empty until eligible engine event evidence exists. `qo.local-journal-notes.v1` is a separate user-authored browser-local record with bounded fields and JSON export; it has no project, source, event-time, trade, or outcome fields. Stale saved state is rejected before write, while near-simultaneous cross-tab updates retain a documented localStorage race.
- No engine source status, source path, performance metric, runtime status, or Replay V1 admission changed. Futures remains workflow-document-only, Polymarket remains README/schema-integrity-only, and OV1 identity remains `UNKNOWN`. Engine research/results and Strategy Replay stay source-blocked; production Replay V1 allowlists remain empty.
- `npm test`: 168 passed, 0 failed, 1 skipped (Windows symlink permission); `npm run lint` and `npm run typecheck`: pass. The active loopback runner on port 3003 prevented a safe Mission 5 production build; browser checks remain unverified under policy. Exact limits are in the Mission 5 workspace report.

## QO-AC001 Mission 6 — local operations and research-data backup

- The fixed `qo:serve` launcher now creates a versioned local lock, reserves supported loopback ports, records a build manifest bound to Next `BUILD_ID` and source revision, and waits for a response from its exact child PID before printing `READY`. The launcher is foreground-only and serves on `127.0.0.1`; it does not use trading engines or collectors.
- `qo:status` reports lock and port state without treating PID presence as process identity. `qo:recover-lock` only removes an unchanged new-schema lock after absent-PID, fixed-CLI process-scan, and free-port checks. Legacy and malformed locks fail closed. The 256 KiB operation log records non-secret codes only.
- The Research Lab backup endpoint exports/restores bounded manifests at the fixed local path. All imported runs are validated before writes; exact duplicates are idempotent, conflicts reject, capacity is preflighted, and partial disk failures identify persisted IDs. Restore is restricted to a same-origin loopback Host and uses a bounded body. User notes merge separately in browser-local storage.
- A temporary checkout on port 3101 successfully built and served build `35d7bdce-a5de-41e5-8dde-857214774f45` from source HEAD `8fa51f627113ab15c97c85e31459b30023c8e325`, returned a matching runtime PID/port/version, returned HTTP 200 for backup read and empty restore, rejected a mismatched origin with HTTP 403, and shut down with the lock absent and port free.
- Mission 6 closes `PARTIAL` because the root workspace remains occupied by its pre-existing legacy runner. The verified root child PID 17300 serves build `adde6cf0-938e-4736-a0e9-f117fc0468d8` on `127.0.0.1:3003`; its lock PID 32948 uses the legacy schema and has no port field. The process and `.next-qo-full-web` output were preserved. The next root launch/build requires owner shutdown from the original foreground console.
- Independent read-only reviews led to fixes for development readiness false positives, lock retention on failed shutdown signaling, mismatched UI/API restore limits, and a runtime same-origin restore rejection. Focused test and operation details, exact commands, recovery risks, and non-claims are in `missions/QO-AC001/LOCAL_STORAGE_OPERATIONS_REPORT.md`.

## QO-AC001 Mission 7 — reliability, security and UX

- `ensureFixedDirectory` requires the Observatory root and each launcher runtime/output directory to resolve to the exact canonical root and fixed direct-child path. Lock/log create/read/recovery/release and production/development Next output paths use the guard. Junction redirection is rejected in the focused unit test. No adversarial replacement was attempted against the live root runner.
- The fixed digest-bound Reports allowlist now contains 32 documents and includes `QO-AC001-M07` at `missions/QO-AC001/RELIABILITY_SECURITY_UX_REPORT.md`; its declared status is `PARTIAL`.
- Project filter buttons expose selected state with `aria-pressed`; the five focusable horizontal Research Lab table scrollers are named regions. Lint and typecheck pass, but no browser, screen-reader, Light/Dark visual, 375px, 125% zoom, or keyboard-only result is claimed.
- Focused runner and storage/report tests pass with one Windows symlink-permission skip. The root runner status remains `LEGACY_PRESENT`, PID 32948 `PRESENT_UNVERIFIED`, port 3003 `OCCUPIED`; no process or build output was changed. Details and residual directory-swap/process races are in `missions/QO-AC001/RELIABILITY_SECURITY_UX_REPORT.md`.

## QO-AC001 Mission 8 — end-to-end workflow coverage

- `missions/QO-AC001/E2E_ACCEPTANCE_MATRIX.md` maps all twelve required research workflows to their deterministic test evidence and separates automated contract coverage from unobserved browser interaction. The cited acceptance groups pass: 35/35, 53/53, and 60/61 (one Windows symlink-fixture skip); the launcher junction test passes.
- Saved Research Lab runs now have a validated Markdown report serializer and a fixed query-only `GET /api/research-lab/report?run_id=...` download route. Reports include the run/output digests, pinned catalog and candle digests, all per-day provenance fields, assumptions, results and known limits. The route reads only a stored validated run, caps output at 8 MiB, uses no-store response headers, and does not add source data or an invented timestamp. The serializer rejects a changed/invalid run.
- The generated Markdown is a per-run download, not an entry in the fixed static Reports registry. Mission 8's matrix itself is registered by fixed path and exact-byte digest; the registry now has 33 fixed documents.
- Mission 8 closes `PARTIAL`: browser E2E is denied by the active policy, settings/theme and rendered flows remain unobserved, and the new report-download and restore routes are queued for isolated production smoke in Mission 9. Source-backed engine incidents, runtime, research and trading outcomes remain `SOURCE_BLOCKED`/`UNKNOWN`; no source status or Strategy Replay V1 allowlist changed.
