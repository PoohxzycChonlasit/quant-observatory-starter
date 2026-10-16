# Current verified project status — 2026-10-17

## Authorization and mission history

- The accepted QO-M000 through QO-M040 reports remain `PASS`.
- The user-pasted receipt `7afac670-34ff-453c-84d7-4b3ecbab34af` authorizes `QO-DIAGNOSTICS-001 / QO-M050` only. QO-M050 is closed as `PASS` in its report and local metadata tracker.
- The current user-pasted receipt `13057fef-546e-4a5d-ae2a-4a2fdab0526b` authorizes `QO-REPLAY-RESEARCH-001 / QO-M060` only. QO-M060 closes `PARTIAL`; QO-M070 and later remain outside its scope.
- A later separate user-pasted receipt `454aae19-de32-4f37-a1d2-ac9c6ad0b5df` authorizes `QO-CORE-ACCEPTANCE-001 / QO-M070` only. QO-M070 closes `PASS` for Monitoring Core acceptance only; this does not change QO-M060 `PARTIAL` or authorize QO-RS002/later work.
- The current user-pasted instruction `b33e234c-37ff-4d59-a69d-50b49b8b678e` authorizes `QO-PUBLIC-MARKET-DATA-001 / QO-PD001` only. QO-PD001 closes `PARTIAL` because official documentation was read from `github.com`, outside its explicit public-network host allowlist. No later mission is started or authorized by this receipt.
- The current user-pasted instruction `dae352ef-249b-4eba-b9c9-357c59e67e45` authorizes `QO-DATA-REGISTRY-001 / QO-DR001` only. QO-DR001 closes `PARTIAL`: the exact Futures registry metadata was integrity-checked, but no source-declared public candidate for historical replay research was established. No dataset was opened or admitted, and no later mission is authorized by this instruction.
- The current user-pasted instruction `d10a97ae-0230-4e97-b245-f3cfb5bd80f1` authorizes `QO-MARKET-ANALYTICS-001 / QO-MA001` only. It permits Observatory-local analytics derived from the already admitted PD001 public sample; it does not authorize source-repository access, new data acquisition, Replay changes, or another mission.
- The current user-pasted instruction `6abede52-f058-4091-bcbb-ee201a2bee86` authorizes `QO-MARKET-UX-001 / QO-UX001` only. QO-UX001 closes `PARTIAL` with the implementation complete and browser visual acceptance pending; it does not authorize a later mission.
- `campaigns/diagnostics.json` is a policy manifest with `owner_authorized: false`; the separate M050 receipt is recorded in local mission metadata. Receipt presence is not identity authentication and does not prove live agent execution.
- `campaigns/replay-research.json` is also policy metadata with `owner_authorized: false` and an exact mission list containing only QO-M060. `missionctl` keeps the shared history identity `QO-FOUNDATION-001`, records the separate asserted receipt, and preserves older unlabelled mission records without assigning them a new campaign identity. The CLI does not authenticate receipt identity or launch agents.
- `campaigns/core-acceptance.json` is policy metadata with `owner_authorized: false` and an exact mission list containing only QO-M070. Its one-heavy/two-read-only/120-minute proposed budget and denied replay/source/order/deployment capabilities are locally validated. `missionctl` stores the separate asserted receipt under the core campaign identity while retaining shared `QO-FOUNDATION-001` history; the CLI does not authenticate receipt identity or launch agents.

## Repository and source monitoring

- QO-M050 began from clean branch `main` at baseline HEAD `04b5e3ca739e1cc2fdb9b49f1537f8dc8dd4e28f`. Its implementation commit is `a2232a2f984ec7c94db6eae62602d60367d8c305`.
- The accepted M020 Futures adapter and M030 three-project monitor remain the only trading-project source layer. The source evidence, project statuses, and limitations are recorded in `docs/INTEGRATION_MATRIX.md`.
- No source trading repository was modified or executed. No source engine, market collector, order path, protected outcome, credential, wallet, or external notification service was accessed or activated.
- Current monitor semantics remain separate: Futures has verified workflow-document evidence while research, freshness, and runtime are `UNKNOWN`; Polymarket has verified README/schema integrity while current workflow, research, freshness, and runtime are `UNKNOWN`; OV1 source identity, workflow, research, freshness, and runtime remain `UNKNOWN`.

## Analytics and trade journal

| Project | Analytics | Journal |
|---|---|---|
| Futures | `UNKNOWN`; no eligible metric-bearing run instance. | `EMPTY`; no approved trade-event instance or journal feed. |
| Polymarket | `UNKNOWN`; README/schema evidence is not a run instance. | `EMPTY`; schemas are not event instances. |
| OV1 Options | `UNKNOWN`; no approved source identity or research read surface. | `EMPTY`; no approved journal source. |

QO-MA001 adds market-derived historical price returns and indicators to the separate Market Data workspace. QO-AC001 Mission 2 adds catalog-backed descriptive comparisons to Analytics as a separately labelled public-market block. The table above remains engine/run analytics; it does not consume the market statistics.

No PnL, strategy or trading return, drawdown, win rate, sample count, or cross-project trading metric is synthesized. `EMPTY` describes the Observatory journal only and does not claim that an engine had no trades.

## Replay and backtest

- Replay availability is `UNKNOWN` for Futures, Polymarket, and OV1. No historical record instance is eligible in the accepted source inventory; the exact basis and candidate classifications are in `missions/QO-M060/SOURCE_ELIGIBILITY_MATRIX.md`.
- The Replay canvas contains no dataset, candle, event marker, run, metric, or selected timestamp. Playback, stepping, timeframe, and speed controls are disabled. The run explorer remains empty.
- `qo.replay-dataset.v1` validates source identity, source-captured digest/size, fixed allowlist membership, timestamp/order rules, OHLC values, event ordering/associations, and bounded record counts. The production allowlist is currently empty for all projects; there is no source adapter or replay data endpoint.
- `qo.replay-workspace.v1` keeps all three project states `UNKNOWN`, datasets empty, and controls disabled. In-memory test fixtures are not stored or presented as market evidence.
- Historical `BACKTEST`, `REPLAY`, `SYNTHETIC`, `PAPER`, and `LIVE` modes remain distinct source labels. No trading action or performance calculation is connected.

## Incidents, diagnostics, and mission monitoring

- The Incident Center derives current records only from validated Global Monitor source `BLOCKED`/`ERROR`, `STALE` with a genuine source timestamp, local report integrity/read `BLOCKED`/`ERROR`, or observed Observatory API failures. `UNKNOWN` and missing timestamps do not become incidents.
- Local alerts have deterministic rules and optional browser-local acknowledgment metadata. Acknowledgment does not change the source condition. No external notifications are configured.
- The diagnostic inspector separates observed fact, supported interpretation, possible cause, recommended investigation, and unverified hypothesis. Unsupported causes remain `UNKNOWN`.
- The Mission Center reads fixed Observatory-local manifests, M000–M070 metadata, and the shared runtime metadata file. Its current fixed campaign selector reflects the separate QO-CORE-ACCEPTANCE-001 / QO-M070 receipt; it preserves QO-M060 `PARTIAL` and reports local mission metadata as distinct from agent execution or engine runtime.
- The mission/report adapters hash the captured local bytes and fail closed for malformed, changed, oversized, or unsafe paths. The reports index now includes M040–M060 and the two M060 evidence reports; source timestamps for local reports remain `null`.
- Mission/agent execution, tokens, costs, CPU, RAM, trading runtime, and incident first/last historical times remain `UNKNOWN` because no approved instrumentation or persisted event history supplies them.

## Verification

QO-M050 verification results:

- `npm test` — PASS, 46/46 JavaScript tests, including M020–M040 regressions and M050 incident, acknowledgement, mission metadata, campaign-scope, malformed-date, and report-index coverage.
- `npm run lint` — PASS, no warnings.
- `npm run typecheck -- --pretty false` — PASS.
- `npm run build` — PASS; `/api/mission-center` and the existing data APIs are dynamic routes.
- `py -3 scripts/validate_starter.py` — PASS.
- `py -3 -m unittest discover -s tests -v` — PASS, 10/10.
- Production API smoke — PASS: Global Monitor returned HTTP 200 with 3 projects; report index returned HTTP 200 with 8 fixed records and M040/M050 declared `PASS`; M050 digest-bound download returned 200 and a stale digest returned 409; Mission Center returned HTTP 200 with M050 tracker state `PASS`, Diagnostics campaign identity, and QO-M060 `OUT_OF_SCOPE`.
- Browser review — PASS for Light and Dark desktop and 375px mobile. Incident and Mission Center content remained readable; document/body width did not exceed the mobile viewport. Repeated navigation to the active Mission Center did not reset loaded metadata. No browser console errors were observed.
- Browser zoom at 125% — `UNVERIFIED`: the browser exposed viewport sizing but no zoom control, and the zoom shortcut did not change browser scale. Live API-fault injection was not performed; API failure/error derivation and malformed local evidence were covered by tests.
- Independent read-only security and UI reviews — PASS after fixes to campaign scope enforcement, strict timestamp validation, repeated navigation state, and small-screen heading/font behavior.

QO-M060 verification results:

- `npm test` — PASS, 60/60 JavaScript tests, including the replay contract suite and M020–M050 regressions. Replay validator fixtures are in memory only, not source data.
- `npm run lint` and `npm run typecheck -- --pretty false` — PASS.
- `npm run build` — PASS on Next.js 16.4.0; `/` is static and the data APIs are dynamic.
- `py -3 scripts/validate_starter.py` — PASS.
- `py -3 -m unittest discover -s tests -v` — PASS, 12/12.
- `git diff --check` — PASS.
- Production browser review — PASS for Light/Dark at 1280×900 and 375×812. Mobile document/body widths were 360px with no unexpected overflow. A controlled local reporting-index failure showed `ERROR` and retry; after restarting the M060-owned server, retry restored the SHA-bound links. The canvas stayed empty and controls disabled because no source is admitted. The final browser review confirmed M060 `PARTIAL`, M070 `OUT OF SCOPE`, and campaign-specific explanatory copy.
- 125% browser zoom — `UNVERIFIED`; the shortcut left inner width 1280 and device pixel ratio 1. Browser screenshots were reviewed in-session but not saved to a persistent artifact.
- Production API smoke — PASS: Global Monitor returned 3 projects; the fixed report index returned 11 records including all three M060 documents as available/verified; Mission Center returned M060 `PARTIAL` and M070 `OUT_OF_SCOPE` with no current-receipt authorization. Exact commit/HEAD is recorded in the final handoff. No source-backed playback is claimed.

QO-M070 Monitoring Core acceptance results:

- `npm test` — PASS, 62/62 JavaScript tests. `npm run lint` — PASS, no warnings. `npm run typecheck -- --pretty false` — PASS. `npm run build` — PASS on Next.js 16.4.0; `/` is static and data APIs are dynamic. `py -3 scripts/validate_starter.py` — PASS. `py -3 -m unittest discover -s tests -v` — PASS, 14/14. `git diff --check` — PASS.
- Production API smoke — PASS: `/api/global-status` returned all three projects in Futures/Polymarket/OV1 order with independent source, workflow, research, freshness, and runtime values; `/api/mission-center` selected the core campaign while preserving QO-M060 `PARTIAL`; `/api/reporting-workspace` and SHA-bound report download checks returned the expected success and changed-digest rejection. Exact post-closeout responses and limitations are in `missions/QO-M070/MISSION_REPORT.md`.
- Production browser acceptance — PASS for 1280×900 and 375×812 in Light and Dark. All nine workspace navigation buttons, project filters, evidence detail and Overview return worked. Replay remained empty/disabled; Analytics and journal preserved unknown/empty semantics; Incidents did not synthesize records; Mission Center distinguished local metadata from runtime. Document widths were 1265px at desktop and 360px on mobile, with no horizontal overflow beyond the browser's 15px scroll gutter.
- Base text-token contrast pairs measured 5.29:1–14.92:1. The global search has visible focus styling; the source inventory is a labeled keyboard-focusable scroll region; reduced-motion styling remains present. Full keyboard-only flows and actual 125% zoom remain `UNVERIFIED`. Browser inline captures were available during review, but CUA offered no local screenshot export path.
- Five post-change `/api/global-status` samples measured 702–795ms (median 754.56ms), versus a prior five-sample median of 1,472.31ms. Parallel independent adapter reads reduced the observed local median by about 48.7%; this is an environment-specific request measurement, not a performance service-level target. Browser navigation click-to-heading round trips ranged 304–571ms, median 383ms, including automation overhead.
- Independent read-only UI review led to visible search focus, meaningful Overview return navigation, and accessible table scrolling. Independent read-only security review found no proven critical security defect. The Futures Git metadata/index race and local parent-path replacement race remain documented; neither was stress-tested or eliminated.

## Remaining risks and stop boundary

- The pre-existing Futures adapter retains its small Git metadata/index race during concurrent source changes.
- Local report and mission adapters detect ordinary path/file changes, but local filesystem checks cannot atomically exclude a hostile concurrent replacement of a parent path.
- Incident IDs are deterministic UI deduplication identifiers, not cryptographic integrity proofs; evidence integrity uses the referenced SHA-256 digests.
- No eligible run metrics, trade-event instances, runtime feeds, market state, orders, fills, outcomes, or restricted datasets are connected.
- No eligible replay/backtest source is connected. Full replay integration remains unverified until the owner approves one exact historical artifact and its repository identity, immutable revision, relative path/hash, source mode, time semantics/schema, and fill assumptions where applicable.
- QO-M060 remains `PARTIAL` after its source-blocked closeout. QO-M070 has a separate receipt and closes `PASS` only for the Monitoring Core acceptance scope. No QO-RS002 or later mission is authorized by the M070 receipt.

## QO-FE001 Futures historical export capability review

- QO-FE001 rechecked the accepted `adaptive-futures` identity at `main`, HEAD `594f0486e52a74676a0e1b8b7f8a6475697c999b`, and reviewed exact committed source documentation/code blobs only. The detailed findings are in `missions/QO-FE001/`.
- The reviewed `ScannerReplayPoint`, `ScannerReplayResult`, and metrics types represent scanner evaluation output, not a historical candle/event dataset. Reviewed universe snapshots represent eligibility decisions. No exact historical export path or immutable dataset artifact was verified.
- A source architecture document mentions a public-data recorder and bounded raw-to-canonical conversion, but the implementation and connection to Futures historical research remain unverified. Historical replay fields remain `UNKNOWN` and QO-M060 remains `PARTIAL`.
- QO-FE001 closes `PARTIAL`: the exact artifact route is unresolved. It did not capture data, execute source code, modify the Futures repository, or alter the empty Replay V1 production allowlist. A recursive path-metadata enumeration deviation by a read-only helper is disclosed in the mission report; that enumeration opened no blob content, and the subsequent exact-path review opened no dataset content.
- The next action requires an owner-selected exact immutable artifact and one-time capture authorization, or a new bounded static-review authorization naming exact safe recorder/storage/schema paths. QO-FE001 does not authorize QO-RS002 or trading activity.

## QO-FE002 Futures recorder, storage, and export handoff

- QO-FE002 statically verified public WebSocket capture smoke entry points and generic dataset metadata/capsule/registry helpers at the accepted Futures revision. The reviewed data-operations CLI supports listing, inspection, bounded sample/query, verification, doctor, and capsule-build; it has no export command. The capture commands create new collection sessions and are not an approved offline historical export interface.
- The source architecture document describes bounded local raw-to-canonical conversion and Parquet/manifests/DuckDB, but the exact converter implementation and its applicability to historical Futures replay remain UNKNOWN.
- The registry default is under an excluded research tree; no registry content or dataset instance was read. No exact artifact path, artifact byte digest, run/strategy identity, source mode/timezone, candle/event schema, or fill assumption is established.
- The current source mapping is adaptive-futures, root C:/w/mainlean, branch main, HEAD 594f0486e52a74676a0e1b8b7f8a6475697c999b. The remote repository slug observed during preflight differs from the stable logical ID; the fixed Observatory mapping was used and this distinction is disclosed in the FE002 report.
- QO-FE002 closes PARTIAL. No data capture, source execution/write, Replay admission, source adapter, or production allowlist change occurred. The allowlist remains empty. The owner must supply one exact eligible artifact with a separate bounded read authorization, or name exact safe recorder/storage/schema paths for a future static review.

## QO-PD001 first verified historical Futures market chart

- QO-PD001 implements a separate `Market Data` workspace for one public Binance USD-M Futures BTCUSDT 5m archive dated `2026-10-01 UTC`. The archive is 13,773 bytes, contains 288 complete candles, and matches the publisher's companion SHA-256 `10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e`; the normalized candle rows have a second pinned digest verified in the browser before display. Raw archive, checksum, normalized contract, and evidence are in `missions/QO-PD001/` and `src/data/public-market/`.
- The chart uses actual source candles and exposes a cursor, play/pause, backward/forward stepping, 0.5×–4× speed, timeline selection, and current-candle OHLCV. The cursor-gated frame displays no candle after the selected position. The view is labeled public historical market only; it creates no strategy, bot event, order, fill, PnL, or runtime claim.
- `qo.public-market-candles.v1` preserves source millisecond open and inclusive close fields and computes its half-open exclusive endpoint as `open_time + 300000 ms`. This contract is not Replay V1. The Replay V1 allowlists remain empty, and QO-M060 remains `PARTIAL`.
- Engine statuses do not change: Futures has verified workflow-document evidence while research, current market state, freshness, and runtime remain `UNKNOWN`; Polymarket workflow/research/freshness/runtime remain `UNKNOWN`; OV1 source identity and downstream states remain `UNKNOWN`. A static 2026-10-01 market archive does not establish present market conditions or engine activity.
- No trading-source repository, collector, WebSocket, credential, wallet, order endpoint, protected outcome, or restricted dataset was accessed or changed. No live collection, deployment, or publication occurred.
- **Closeout: `PARTIAL`.** The data acquisition and implementation are source-verified, but the official README and terms page were read from `github.com`, outside the mission's strict `data.binance.vision` public-network allowlist. This preflight documentation scope deviation is disclosed in `missions/QO-PD001/SECURITY_REVIEW.md`. Browser screenshots were reviewed in-session but not saved because the browser tool exposed no local screenshot export path.
- Detailed source evidence, contract, chart/browser verification, and residual risks are in `missions/QO-PD001/SOURCE_VERIFICATION.md`, `MARKET_DATA_CONTRACT.md`, `CHART_PLAYBACK_VERIFICATION.md`, `SECURITY_REVIEW.md`, and `MISSION_REPORT.md`. No later campaign is authorized by QO-PD001.

## QO-DR001 Futures dataset registry metadata review

- QO-DR001 inspected only the exact accepted Futures Git blob `docs/research/dataset_registry/DATASET_REGISTRY_V1.json` at `main`, HEAD `594f0486e52a74676a0e1b8b7f8a6475697c999b`. The captured 13,098 bytes matched the expected Git blob and had SHA-256 `89acac73f3ee329c4cde5d839024e439346bb3aeb7d51ebf4af66d17d8ab0f54`.
- No `PUBLIC_CANDIDATE` was established. Registry metadata alone does not establish a data instance, exact artifact bytes, or Replay V1 compatibility. Restricted/unknown entry details and counts were not published because the source did not establish permission for aggregate disclosure.
- No dataset reference was followed or opened; no source files were written or executed. The source-side remote-slug mismatch recorded by QO-FE002 remains unresolved. The empty Replay V1 allowlists and QO-M060 `PARTIAL` status are unchanged; the PD001 public-market sample remains separate from strategy replay.
- **Closeout: `PARTIAL`.** Full evidence, classification limits, and the next owner decision are in `missions/QO-DR001/`.

## QO-MA001 source-backed historical market analytics

- QO-MA001 adds contract `qo.market-analytics.v1` to the existing Market Data workspace. It derives close-to-close price change and simple return, SMA/EMA 10/20, 20-return realized volatility, candle range/range percent, source BTC volume, and trailing 20-candle average volume from the existing PD001 sample only.
- The analytics calculator receives only the cursor-visible candle prefix. Missing five-minute intervals reset rolling history; insufficient lookbacks stay unavailable; invalid/non-finite OHLCV is rejected. The explorer adds SMA/EMA visibility controls, price overlays, a separate base-volume chart and average line, cursor-selected statistics, and an expandable calculation method/limitations view.
- Source evidence is unchanged from PD001: one static day of 288 Binance USD-M Futures BTCUSDT five-minute candles dated 2026-10-01 UTC; the raw ZIP matches its publisher checksum and the normalized rows remain digest-gated. The source terms remain CC BY-NC-SA 4.0 for attributed noncommercial use.
- This is not engine analytics, Replay/backtest output, strategy performance, trading return, signal, or live market status. Engine analytics stay `UNKNOWN`; QO-M060 stays `PARTIAL`; production Replay V1 allowlists stay empty. No trading source repository or new data source was accessed.
- **Closeout: `PARTIAL`.** Required automated checks and desktop Light/Dark production interactions pass, but exact 375×812 layout, 125% zoom, and production rendering of missing/error source panels remain unverified. The browser viewport control was unavailable and its fixed-width `data:` harness was blocked by browser policy; contract-level source error cases pass. See `missions/QO-MA001/UI_VERIFICATION.md`.
- Contract and completion evidence are in `missions/QO-MA001/MARKET_ANALYTICS_CONTRACT.md`, `CALCULATION_VERIFICATION.md`, `UI_VERIFICATION.md`, and `MISSION_REPORT.md`.

## QO-MD002 — multi-day historical market analytics

- QO-MD002 adds a separate `qo.public-market-multiday.v1` artifact for Binance USD-M Futures BTCUSDT 5m candles from 2026-09-30 through 2026-10-02 UTC. It contains 864 observed candles, exactly 288 per day, in strict five-minute order, with zero duplicates or missing intervals. Per-day archive/checksum/CSV/normalized digests and source-time distinctions are preserved in `missions/QO-MD002/MULTIDAY_SOURCE_VERIFICATION.md` and the normalized data file.
- Only the Sep 30 and Oct 2 archives and companion checksums were newly acquired from fixed `data.binance.vision` URLs, with no redirects; the accepted Oct 1 archive and normalized JSON were reused without modification. Publisher checksum matching confirms companion-file consistency, not market-data correctness or publisher warranty.
- The existing `qo.public-market-candles.v1` contract remains intact. The Market Data Explorer adds three-day date navigation and continuous playback. It computes statistics only through the selected candle, keeps the chart bounded to 288 five-minute slots, and preserves empty intervals. The existing analytics definitions continue across midnight and reset after a missing interval.
- The browser acceptance of the new MD002 interface remains `UNVERIFIED`; screenshots and independent viewport/zoom observations were not available under the mission browser policy. The prior owner-reported 375×812, Edge 125% zoom, and error-panel passes are retained as `OWNER_ATTESTATION_ONLY` in `missions/QO-MD002/OWNER_QA_ACCEPTANCE_ADDENDUM.md`; earlier QO-MA001, QO-VA001 and QO-QA002 reports were not rewritten.
- The accepted terms evidence remains CC BY-NC-SA 4.0 under the prior noncommercial, attribution interpretation. Commercial redistribution, public hosting, and sale are not authorized. No engine repository, registry, strategy outcome, credential, WebSocket, live collection, order path, or Replay V1 allowlist was accessed or changed.
- Engine workflow/research/runtime statuses remain as previously recorded; QO-M060 remains `PARTIAL`, and production Strategy Replay V1 allowlists remain empty. The known Futures Git metadata/index race remains unchanged and was not exercised by this local market-data mission.
- QO-MD002 closes `PARTIAL` because required browser acceptance is unverified despite source, contract, calculation, automated regression, and production-build checks. Exact commands, results, commit, and residual limitations are in `missions/QO-MD002/MISSION_REPORT.md`.

## QO-UX001 — historical market chart usability

- The Market Data workspace now separates retrospective **Explore** from causal historical **Replay**. Explore defaults to the complete selected UTC date and includes date navigation, 2×/4× zoom, bounded panning, candle selection, overlays, volume, and OHLCV inspection. Replay recalculates only against the cursor prefix, fits short prefixes without future whitespace, bounds longer windows to 288 source-time slots, and retains play/pause/step/restart/speed controls.
- Price domains include actual visible highs/lows with finite padding; axes show padded USDT prices and UTC source times. The synchronized volume view labels BTC units. Source evidence remains accessible in collapsed details, and help text distinguishes market return from strategy return and realized PnL.
- Source data and digest are unchanged: the fixed `qo.public-market-multiday.v1` bundle has 864 candles, 288 each for 2026-09-30 through 2026-10-02 UTC; normalized-row SHA-256 remains `8996cf1c50c31dba4a1e06e818b340322d957a0969134f39bef687a79c49a8ab`. Strategy Replay V1 allowlists remain empty; QO-M060 remains `PARTIAL`; engine runtime and research statuses remain `UNKNOWN`.
- Version diagnosis found a `next start` process on 127.0.0.1:3001 started before the current source commit and `.next` build metadata. `STALE_RUNNING_APP` is the best-supported explanation for the reported 168/288 screen; the screenshot-to-process link remains unverified. The owner checklist uses port 3002 and leaves the running process untouched.
- Automated verification and implementation evidence are in `missions/QO-UX001/`. Browser visual acceptance for Light/Dark, desktop, 375px mobile, 125% zoom, and rendered error states remains `UNVERIFIED` under the existing browser access restriction.
- QO-UX001 closes `PARTIAL` (`ENGINEERING_COMPLETE`; `VISUAL_ACCEPTANCE_PENDING`). The previously recorded Futures Git metadata/index race remains unchanged and was not exercised by this market-only mission.

## QO-FW001 — Full Web V1 functional completion

- QO-FW001 adds URL-backed workspace/project/search state; a historical-only Terminal reusing the admitted Market Data explorer; explicit Market Data links from Analytics and Strategy Replay; fixed-ID digest-bound report preview and functional category/availability filters; Incident source filtering; local density/timezone preferences; and a separate fixed Mission Center record for this campaign.
- Local release reliability now uses isolated `.next-qo-dev` and `.next-qo-full-web` output directories, an exclusive runner lock, loopback-only foreground serve, occupied-port refusal, and build identity bound to Next `BUILD_ID`, runtime identity, and the fixed build manifest. Identity is `UNKNOWN` if those sources do not agree. This local identity is consistency evidence, not privileged-host attestation.
- No source trading repository or Global Monitor route was accessed in QO-FW001. Existing accepted source facts are carried forward unchanged: Futures workflow-document evidence only, Polymarket README/schema integrity only, and OV1 identity `UNKNOWN`; research, freshness, runtime, engine analytics, trades, orders, fills, and outcomes remain `UNKNOWN`/`EMPTY` as contractually appropriate. Strategy Replay production allowlists remain empty and QO-M060 remains `PARTIAL`.
- QO-FW001 closes `PARTIAL`: automated checks and fixed local API smoke pass, but automated browser access was expressly denied. All eight cross-workspace workflows remain browser-unverified; desktop/mobile Light/Dark, 375px layout, and 125% zoom have no QO-FW001 observation or screenshots. The exact owner handoff is `missions/QO-FW001/OWNER_FINAL_ACCEPTANCE.md`.
- The fixed local Mission Center report declaration is not a tracker receipt or proof of execution. The separate full-web campaign remains `owner_authorized: false` in its policy manifest; authorization is represented as an attached instruction reference with no fabricated runtime timestamp.
- Exact code and final evidence commits, build ID/source revision, test commands, local API assertions, and remaining limitations are in `missions/QO-FW001/MISSION_REPORT.md` and companion mission artifacts. No later mission is started or authorized by QO-FW001.

## QO-FW002 — formal owner acceptance and release closure

- QO-FW002 closes `PASS` for acceptance-closure only. The bounded local release verdict is `LOCAL_FULL_WEB_V1_ACCEPTED_WITH_LIMITATIONS` for `LOCAL_RESEARCH_READ_ONLY`; this is not a live-readiness or engine-integration claim.
- The owner reported all eight QO-FW001 workflows `PASS` and “No additional defects reported.” The evidence level is `OWNER_ATTESTATION_ONLY`; QO-FW001 remains historically `PARTIAL`, and its report was not rewritten.
- The weighted matrix remains 37 criteria / 95 total weight: 58 previously verified, 14 owner-attested workflow weight, and 23 still unverified. Independent browser E2E remains 0/8. `OWNER_TESTED_BUILD_ID = UNKNOWN`.
- The prior QO-FW001 compiled source revision and Next build ID remain historical evidence only. A listener on `127.0.0.1:3003` (PID 17300) had unknown identity during QO-FW002 and was left untouched; no production build or browser automation was performed.
- QO-FW002 reran the required non-invasive suites successfully and rechecked the public-market normalized digest and empty Replay V1 allowlists. The verification detail, release exclusions, and safe local startup procedure are recorded in `missions/QO-FW002/`.
- Engine research/runtime, trade records, orders, fills, outcomes, and strategy Replay eligibility remain `UNKNOWN` or source-blocked as already recorded. QO-M060 remains `PARTIAL`; no engine source or status was changed. This campaign is finished and no later mission was started.

## QO-AC001 — autonomous local research workstation completion

The owner-authorized campaign `QO-AUTONOMOUS-COMPLETION-001` is active in `missions/QO-AC001/`; completing a current bounded workstream does not authorize live trading, source-repository access, publication, or source scope beyond this campaign.

- Mission 0 product audit is complete and committed. Mission 1 adds a separate fixed catalog for Binance USD-M Futures BTCUSDT 5-minute public history from 2026-09-15 through 2026-10-14 UTC. Current catalog evidence is 30/30 complete dates and 8,640 normalized rows with zero missing intervals; catalog SHA-256 is `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28`.
- The Market Data workspace reads only the Observatory-local pinned catalog and daily partitions. Its no-store API has no caller-selected path/source, verifies catalog and partition integrity, and withholds rows on changed or malformed bytes. The accepted 864-row three-day artifact and `qo.public-market-multiday.v1` contract remain intact.
- Source terms remain CC BY-NC-SA 4.0 for attributed local noncommercial research. This market history does not establish engine activity, strategy performance, live market conditions, orders, fills, PnL, or Replay V1 eligibility.
- The three engine source integrations, project revisions, research/workflow/freshness/runtime states, and empty Strategy Replay V1 source allowlists are unchanged. QO-M060 remains `PARTIAL`; engine analytics remain `UNKNOWN` where no eligible run evidence exists.
- Mission 2 adds `qo.market-research-analytics.v1` over verified catalog rows: causal close returns, unannualized 20/60/288-return realized volatility, 288-close market-price drawdown, rolling volume, daily and UTC-hour comparisons, and complete 15m/1h aggregates. It is descriptive market history only; it does not change engine analytics or strategy Replay status. Formulas and limits are in `docs/contracts/MARKET_RESEARCH_ANALYTICS_V1.md`.
- The focused market-research analytics suite passes 12/12, including the 8,640-row catalog, gap and no-lookahead cases. `npm run typecheck` and `npm run lint` pass. The chart and layout were not visually inspected under the browser-access restriction; screenshots, 375px rendering, and 125% zoom remain unverified.
- Focused catalog/acquisition tests, typecheck, and lint pass. Campaign browser visual acceptance, screenshots, keyboard-only verification, 375px layout, and 125% zoom remain unverified under the existing browser access restriction. Mission 2 is closed for bounded engineering acceptance; Mission 3 is now complete for engineering, with visual acceptance carried to Mission 7.
- Exact data provenance, tests, and limits are in `missions/QO-AC001/DATA_CATALOG_REPORT.md`; the data contract is `docs/contracts/PUBLIC_MARKET_CATALOG_V1.md`.
- Mission 3 adds the separate offline Research Lab under `docs/contracts/RESEARCH_LAB_V1.md`. It reads only the fixed, fully verified local market catalog and stores bounded hypothetical runs under `.qo-runtime/research-lab/runs/`; deterministic run/output digests and strict nested validation are covered by `missions/QO-AC001/RESEARCH_LAB_VERIFICATION.md`. A default sample is labeled `HYPOTHETICAL_OFFLINE_SIMULATION`; it is not realized PnL, engine backtest evidence, or live performance. Its forward segment is unsealed. The run-store hashes are unkeyed and do not provide tamper-proof authenticity.
- The focused Lab/catalog/analytics regression passes 53 tests with one Windows symlink-permission skip; lint and typecheck pass. Browser visuals, screenshots, keyboard interaction, 375px layout, and 125% zoom remain unverified. The existing `qo-local.mjs serve --port 3003` process (PID 32948, listener child PID 17300) remains active and untouched; no build was run, so output ownership was not disturbed. Mission 4 engine-evidence contract readiness is complete; engine source states remain unchanged and Strategy Replay V1 allowlists remain empty.
- Mission 4 adds the source-neutral `qo.engine-evidence-bundle.v1` contract and strict validator. Its synthetic tests cover provenance, record bounds/order/cross-references, freshness semantics, runtime/incident/receipt/telemetry shapes, and the empty approval manifest. The manifest is not an access switch; production engine-evidence path lists and Strategy Replay V1 allowlists remain empty. Futures workflow evidence, Polymarket README/schema evidence, and OV1 unknown identity are unchanged. No engine repository or new source path was accessed. See `docs/contracts/ENGINE_EVIDENCE_V1.md`, `missions/QO-AC001/ENGINE_EVIDENCE_INTEGRATION_REQUEST.md`, and `missions/QO-AC001/MISSION_REPORT.md`.
- Mission 5 connects the existing workspaces with fixed-source retry controls, exposes local QO-AC001 report evidence in AI Missions and Reports, and adds a bounded user-authored browser-local notes/export contract that is separate from source-backed Trade Journal events. It does not change engine source status, Strategy Replay allowlists, or runtime claims. `npm test` passes 168 with one Windows symlink-permission skip; lint and typecheck pass. Browser visual, zoom, and keyboard-only checks remain unverified under the active policy. Details and the localStorage race limitation are in `missions/QO-AC001/WORKSPACE_INTEGRATION_REPORT.md` and `docs/contracts/LOCAL_JOURNAL_NOTES_V1.md`.
- Mission 6 is `PARTIAL`: a safe Windows foreground launcher, process-bound readiness/build identity, status and guarded stale-lock recovery, bounded lifecycle logs, local Research Lab backup/restore, and merge-only local-note restore are committed. Focused tests, lint, typecheck, and an isolated production startup/identity/restore/shutdown check pass. The root port 3003 is still occupied by legacy launcher PID 32948 and its verified loopback Next child PID 17300; the legacy lock lacks the new port field. Neither process nor its build output was changed. Root launch/build must wait for that instance to close in its original foreground console. See `missions/QO-AC001/LOCAL_STORAGE_OPERATIONS_REPORT.md`.
- Mission 7 is `PARTIAL`: the local launcher now rejects redirected runtime and Next output directories, project filter buttons expose their pressed state, and horizontal Research Lab tables are named scroll regions. The fixed report index includes the M7 report. Focused tests, lint, and typecheck pass; browser/visual checks remain unverified. The root runner status reports legacy PID 32948 as present-unverified and port 3003 occupied; no process or build output changed. See `missions/QO-AC001/RELIABILITY_SECURITY_UX_REPORT.md`.
- The campaign continues with Mission 8. Engine research/runtime, trade records, orders, fills, outcomes, and Strategy Replay eligibility remain `UNKNOWN` or source-blocked; no engine source status changed during Mission 7.
