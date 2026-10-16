# QO-FW001 Full Web Feature Matrix

## Audit basis and status meanings

Audit date: 2026-10-16. The initial inventory below records evidence at pre-work HEAD `4800af1e8e6070a93139b888a4a8f583c1e1c346`; its “initial status” column is the audit baseline, not the final disposition. The final reconciliation below supersedes the initial implementation/status fields. Source-engine facts reuse the accepted snapshot in `docs/INTEGRATION_MATRIX.md` and were not refreshed during this mission. QO-M070 reports checks and browser observations for its scope. QO-UX001's browser review remains pending; the current campaign owner instruction accepts the Market Data visual direction, not every new interaction or page.

- `COMPLETE_VERIFIED`: the bounded, currently authorized behavior is implemented with recorded test or direct evidence. This can include a truthful empty/source-blocked state; it does not imply source availability.
- `IMPLEMENTED_UNVERIFIED`: code is present but material verification or owner visual observation is pending.
- `INCOMPLETE`: one or more requested behaviors are missing or misleading.
- `BLOCKED_SOURCE`: requested engine-derived behavior has no eligible authorized source.
- `OUT_OF_SCOPE`: requires an authority expressly denied by QO-FW001.

Acceptance weights are tied to the criterion's effect: `3` = truth/security/safety boundary, `2` = core functional workflow, `1` = usability/release support. Weights are fixed before implementation; completion is reported by satisfied criterion weight over total weight only, never by visual estimate. A `BLOCKED_SOURCE` criterion is reported separately and is not credited as completed functionality.

## Feature inventory

| Feature / workspace | Required behavior | Current implementation and data source | Source authorization | Functional test status at audit | Browser / owner acceptance | Blockers | Required work | Priority | Status |
|---|---|---|---|---|---|---|---|---|---|
| Application shell & navigation | Every workspace opens; active workspace clear; consistent project selection/search/theme; keyboard and URL/history support; responsive shell and correct identity. | Single `/` page with 10 native navigation buttons; workspace/project/search URL state uses fixed query parameters. Navigation adds history entries; browser back/forward restores validated state. | Local app state only; existing fixed read-only APIs. | Navigation URL model tests pass 5/5; component/browser navigation is not verified. Prior QO-M070 suites passed; QO-UX001 tests cover its market changes. | QO-M070 desktop/mobile acceptance recorded; QO-UX001 browser checks pending; new header/search interaction unobserved. | Runtime verification of popstate/deep-link interaction is pending under browser denial. | Keep scope description explicit; continue responsive and cross-workspace review; exercise owner checklist when authorized/available. | P0 | IMPLEMENTED_UNVERIFIED |
| Overview | Exactly three engines; source verification, workflow/research/runtime/freshness distinctions, blockers, evidence references, observation time, incidents and links to diagnostics/reports. | Global Monitor reads the fixed Futures workflow artifact and three committed Polymarket Git blobs; OV1 remains UNKNOWN. Overview has source cards, evidence inspector, source ledger and monitor observation. | Existing source allowlists only; no new source permission. | Global monitor contract tests and M070 integration evidence recorded. | M070 Light/Dark desktop/mobile acceptance recorded. | No direct Overview links to relevant reports; app check time is separate and is not source time. | Add direct evidence/report/diagnostic navigation and verify state consistency. | P0 | INCOMPLETE |
| Trading / Research Terminal | Read-only historical inspection, market statistics and navigation; visible “historical / no live feed / no order execution”; never a live-price or order claim. | Terminal currently reuses a completely empty research canvas and evidence ledger. It does not use the accepted public candles. | Existing Observatory-local Binance artifact may be reused; no live/external feed or engine write authorized. | No Terminal-specific workflow test recorded. | Only M070 baseline shell observations; Terminal's new historical interaction is unobserved. | No historical chart or statistics in this workspace. | Reuse the existing Market Data component and analytics with unmistakable historical/no-live/no-order labels; link to source evidence. | P0 | INCOMPLETE |
| Replay & Backtest | Preserve Replay V1; explain blocked source state; link to market-only replay where useful; no invented returns/fills. | Fixed empty production allowlists, UNKNOWN eligibility, disabled controls, empty runs and QO-M060 evidence report links. | No replay dataset or source adapter is authorized; public market candles remain a separate Market Data surface. | Replay contract tests and source-blocked behavior recorded in M060/M070/UX001 suites. | M070 baseline accepted; any new cross-workspace link unobserved. | No navigation to public Market Data Replay. Engine replay remains source-blocked by design. | Add explicit link to market-only replay with a clear semantic boundary; retain disabled strategy controls. | P0 | INCOMPLETE; engine replay `BLOCKED_SOURCE` |
| Analytics | Preserve verified market analytics, causal cursor/date selection, and separate engine-performance analytics. | Engine workspace reports return/drawdown/win rate UNKNOWN with no series. Market-derived indicators/returns are in Market Data, not linked from Analytics. | Existing verified local public candles only for market metrics; no engine run metrics source is eligible. | Market analytics and chart model tests recorded; engine analytics empty-state tests present. | M070 acceptance for existing Analytics; market-data visuals remain pending owner checklist except accepted direction. | No Analytics-to-Market Data path; engine metric results are source-blocked. | Link to verified market analytics; test project filters and explicit engine/market distinction. | P0 | INCOMPLETE; engine results `BLOCKED_SOURCE` |
| Trade Journal | Truthful connected empty state; notes only if explicitly labeled USER_ENTERED and separate from verified trade records. | Shows no eligible journal rows and explains this does not mean no trades occurred. No manual notes are implemented. | No approved trade-event instance/feed. Manual notes are optional and not needed to satisfy truthful empty-state behavior. | Journal contract and workspace tests recorded. | M070 acceptance recorded. | No event rows by source design; no manual notes. | Keep empty state and source explanation; add navigation to Reports/mission evidence if useful. | P1 | COMPLETE_VERIFIED for authorized empty-state behavior; records `BLOCKED_SOURCE` |
| Incident Center | Severity/state, project/source filters; evidence and reason codes; local acknowledgement; recovery/errors; relevant source/report links. | Derived incident/alert list with severity and acknowledgement filters, global project filter, detail inspector, local-only acknowledgement and retry/export. | Fixed validated monitor/report/mission reads only. | Diagnostics and acknowledgement contract tests recorded. | M070 desktop/mobile checks recorded for prior behavior. | No source selector; user cannot filter Global Monitor vs Reports vs Mission metadata distinctly. | Add source filter and test filter interactions, recovery and evidence links. | P0 | INCOMPLETE |
| AI Missions | Real committed identity/lifecycle/dependencies/reports/verification/blockers/next action; no fake live agent/token/resource telemetry or UI launch. | Fixed M000–M070 metadata, manifests and local mission tracker; report links; execution and telemetry explicitly UNKNOWN. | Observatory-local fixed manifests/mission metadata only; UI does not launch. | Mission adapter, fixed-path, campaign-scope and history-preservation tests recorded. | M070 acceptance recorded for baseline; QO-FW001 is not yet represented. | New authorized campaign is not yet represented in the fixed registry; current contract docs lag M070 support. | Register QO-FW001 as a separate fixed campaign/mission while preserving historic verdicts and receipt semantics; show verification/blockers/next action truthfully. | P0 | INCOMPLETE |
| Reports | Fixed registry; search/filters; readable preview; integrity; digest-bound download; safe missing/changed errors; mission links. | 17 fixed local documents; index shows hashes/status; downloads require fixed ID plus digest. Inspector shows metadata only; selected Markdown is not previewed. Project filter is shown but does not filter documents. | Fixed Observatory-local file paths only; no request-selected filesystem path. | Reporting adapter and digest/change checks recorded; no route-level HTTP tests identified in audit. | M070 baseline acceptance recorded. | No inline preview; project filter semantics misleading; current report contract lists an older registry than code. | Implement escaped text preview using a fixed-ID digest-bound read; make project/category/status filters functional; update contract and API tests. | P0 | INCOMPLETE |
| Market Data | Preserve three verified BTCUSDT USD-M Futures 5m days, Explore/Replay, date navigation, full-day chart, zoom/pan, OHLCV, indicators, playback, UTC and provenance. | 864 imported, digest-validated candles for 2026-09-30 through 2026-10-02; market-only analytics and causal chart/replay. | Existing accepted artifact only; no new collection. | QO-UX001 recorded `npm test` 105/105 and both Python suites 31/31 plus lint/typecheck/build. | QO-UX001 browser review pending. QO-FW001 owner instruction accepts current visual direction after owner review on localhost:3002; new interactions remain unobserved. | No browser checks or persistent screenshots under explicit denial. | Preserve implementation; reuse it in Terminal; keep source integrity/provenance tests. | P0 | IMPLEMENTED_UNVERIFIED for full visual/interaction acceptance |
| Settings | Light/Dark; density; local display preferences; explicit timezone display; reset defaults; app/build version; source summary. | Browser-local theme and chart colors with palette reset; source safety summary. | Local browser preferences only; no credentials or source config. | Preference-store tests recorded; no density/timezone/build identity yet. | M070 baseline theme review recorded; new settings are unobserved. | No density, timezone, reset-all, app version, or running-build identity. | Add validated persistent preferences; add build identity endpoint and truthful UNKNOWN fallback; retain canonical UTC in source data. | P0 | INCOMPLETE |
| Local launch & runtime identity | Safe owner-operated start/stop; build identity distinct from current HEAD; port/process ownership; no silent process killing or build collision. | `dev`, `build`, `start` npm scripts; no dedicated isolated launcher or runtime identity surface. `.next` exists beside ignored `.next-ux001`. A Node listener was observed on `127.0.0.1:3002`. | Local-only loopback use; no deployment. | Existing M070 launch/API checks recorded, but current process/build identity has not been verified. | Owner observed current Market Data at localhost:3002; screenshots are unavailable. | Existing listener identity unknown; ordinary scripts do not bind a build manifest to a running process. | Add isolated output dir and bounded foreground launcher with port-conflict refusal, build/source identity, and explicit Ctrl+C stop; never terminate unrelated processes. | P0 | INCOMPLETE |

## Weighted acceptance criteria

| ID | Feature | Acceptance criterion | Weight | Status at audit baseline |
|---|---|---|---:|---|
| AUDIT-01 | Product audit | All ten workspaces, navigation, APIs, controls, contracts and test inventory are enumerated with evidence. | 2 | SATISFIED |
| AUDIT-02 | Source audit | Existing source scopes, truth states and source-dependent blockers are recorded without opening engine repositories. | 3 | SATISFIED |
| AUDIT-03 | Current state | Git branch/HEAD/dirty state, existing local listener, and accepted mission evidence are reconciled. | 2 | SATISFIED |
| AUDIT-04 | Backlog | Missing functionality is prioritized with dependencies and no arbitrary progress percentages. | 2 | SATISFIED |
| SHELL-01 | Navigation | All 10 destinations are reachable by pointer and keyboard, with active state and browser back/forward/deep-link consistency. | 2 | IMPLEMENTED_UNVERIFIED (URL model 5/5; browser path pending) |
| SHELL-02 | Search/filter | Project selection and search filter only the current searchable records and expose their scope. | 2 | OPEN |
| SHELL-03 | Responsive shell | Existing locked Light/Dark visual direction remains readable at desktop and 375px; unobserved visuals remain pending. | 2 | OPEN |
| OVERVIEW-01 | Source truth | Exactly three projects show independent source, workflow, research, freshness, runtime, observation and blocker fields. | 3 | OPEN |
| OVERVIEW-02 | Evidence path | A user can move from project status to evidence, diagnostics and a related fixed report. | 2 | OPEN |
| TERMINAL-01 | Historical terminal | Terminal reuses verified candles/analytics and visibly states historical market data, no live feed, no order execution. | 3 | OPEN |
| TERMINAL-02 | Safety | No order submission, live quote, fabricated candle, or engine activity is introduced. | 3 | OPEN |
| REPLAY-01 | Source-blocked replay | Strategy Replay stays UNKNOWN/empty/disabled with current reason and evidence. | 3 | OPEN |
| REPLAY-02 | Market replay link | Public Market Data Replay is reachable while remaining explicitly separate from strategy replay/backtest. | 2 | OPEN |
| ANALYTICS-01 | Market analytics | Verified market returns/indicators remain causal and date-selectable from the Market Data source. | 3 | OPEN |
| ANALYTICS-02 | Engine analytics | No engine performance metric is shown without eligible metric-bearing source records. | 3 | OPEN |
| JOURNAL-01 | Empty journal | Empty connected journal remains explicit and is not interpreted as no engine trades. | 3 | OPEN |
| INCIDENT-01 | Incident filters | Severity/state/project/source filters work together and preserve UNKNOWN semantics. | 2 | OPEN |
| INCIDENT-02 | Evidence workflow | Incident detail links to safe evidence/report; acknowledgment remains local and does not resolve source state. | 3 | OPEN |
| MISSIONS-01 | Mission truth | Mission metadata, campaign scope, authorization record, reports, blockers and next action remain separate from live agent/runtime status. | 3 | OPEN |
| MISSIONS-02 | History preservation | QO-FW001 is registered without changing historical mission verdicts/campaign identity or inventing a receipt. | 3 | OPEN |
| REPORTS-01 | Report safety | Preview/read and download accept fixed report IDs and indexed digest only; malformed, missing and changed bytes fail closed. | 3 | OPEN |
| REPORTS-02 | Report controls | Search and category/project/status filters visibly affect the report list. | 2 | OPEN |
| MARKET-01 | Market integrity | All 864 accepted candles, source digests and canonical UTC semantics remain unchanged and tested. | 3 | OPEN |
| MARKET-02 | Market interaction | Explore/Replay, date selection, chart inspection and playback remain bounded and causal. | 3 | OPEN |
| SETTINGS-01 | Preferences | Theme, density, timezone display, and reset defaults persist locally and validate malformed storage safely. | 2 | OPEN |
| SETTINGS-02 | Build identity | App version/build identity shows the build actually serving; unproven identity is UNKNOWN. | 3 | OPEN |
| RELIABILITY-01 | Safe build | App build uses an isolated Next dist directory and bounded exclusive launch lock. | 3 | OPEN |
| RELIABILITY-02 | Safe process | Start refuses occupied ports and reports exact build/process evidence; it does not kill unrelated processes. | 3 | OPEN |
| WORKFLOW-01 | Cross-page flow | Overview → project evidence → report/diagnostic completes with back navigation and no source write. | 2 | OPEN |
| WORKFLOW-02 | Market flow | Market Data → Explore → selected date/candle → analytics → Market Data Replay completes with causal values. | 2 | OPEN |
| WORKFLOW-03 | Replay boundary | Strategy Replay → explanation → market-only Replay is navigable without implying engine Replay. | 3 | OPEN |
| WORKFLOW-04 | Report flow | Report search/filter → preview → digest-bound download handles changed/missing file errors. | 3 | OPEN |
| WORKFLOW-05 | Mission/incident flow | Current mission or incident → dependency/source evidence → fixed report and permitted next action is traceable. | 2 | OPEN |
| WORKFLOW-06 | Settings flow | Change a display preference → reload → verify persistence and reset behavior. | 2 | OPEN |
| REGRESSION-01 | Required suites | Requested JS, Python, lint, typecheck, production build and diff checks pass after changes. | 3 | OPEN |
| REGRESSION-02 | Browser boundary | No denied automation is used; unobserved page/interaction visuals and 125% zoom stay UNVERIFIED until owner checks. | 3 | SATISFIED (policy) |
| RELEASE-01 | Release evidence | Reports, progress, matrix, test plan/results, security limits, owner checklist and user guide identify the exact candidate and residual risk. | 2 | OPEN |

## Prioritized backlog and dependencies

1. **P0 / Phase 1:** implement validated workspace/project/search URL state and browser history; depends on the installed Next native-history behavior reviewed in local docs. Add pure route-state tests.
2. **P0 / Phase 2:** reuse `MarketDataExplorer` in Terminal and add explicit historical/no-live/no-order copy. Add clear links from Strategy Replay and Analytics to Market Data. Depends on Phase 1 navigation helpers.
3. **P0 / Phase 2:** make Reports preview safely digest-bound; implement functional report category/project/status filters. Update report API tests and `REPORTING_WORKSPACE_V1.md` to match the fixed code registry.
4. **P0 / Phase 2:** add Incident Center source filtering and preserve current severity/project/acknowledgment behavior.
5. **P0 / Phase 2:** add local density/timezone preferences, reset-all, app version and truthful running build identity. Build identity depends on Phase 4 launcher manifest design.
6. **P0 / Phase 2:** register QO-FW001 under a separate fixed campaign/mission record and in the read-only Mission Center. This must preserve QO-M060 `PARTIAL`, legacy foundation history, and `owner_authorized: false` manifest semantics; only the actual pasted instruction may be recorded as the authorization receipt.
7. **P1 / Phase 3:** add fixed cross-workspace workflows and automated tests for navigation, reports, mission/incident evidence, and preferences. Depends on implemented Phase 1/2 destinations.
8. **P0 / Phase 4:** provide an isolated, loopback-only, foreground production launch path with a fixed dedicated Next dist directory, source/build identity, port conflict refusal, process evidence and Ctrl+C shutdown. Never replace or stop another process.
9. **P0 / Phase 5:** run required test matrix, API/security checks, release checklist and owner visual handoff. Browser automation is explicitly denied; do not substitute another automation channel.

## Phase-zero evidence and limitations

- Source and UI inventory: `src/components/observatory-shell.tsx`, `research-workspaces.tsx`, `incident-center.tsx`, `mission-center.tsx`, `market-data-explorer.tsx`, API routes and fixed adapters.
- Accepted source evidence: `docs/INTEGRATION_MATRIX.md`; this audit did not reread Futures or Polymarket source repositories or refresh source identities.
- Accepted UX/test evidence: `missions/QO-M070/MISSION_REPORT.md`, `missions/QO-UX001/TEST_VERIFICATION.md`, `missions/QO-UX001/OWNER_VISUAL_CHECKLIST.md`.
- Independent read-only audits: workspace audit and source/safety audit returned to the primary integrator. Both were confined to this repository and made no changes.
- `docs/contracts/REPORTING_WORKSPACE_V1.md` and `docs/contracts/MISSION_CENTER_V1.md` were found stale relative to the current code registry. Their drift will be corrected when the corresponding implementation is updated.
- Residual races remain as previously accepted: Futures Git metadata/index race and non-atomic local parent-path replacement races for mission/report files. No stress or mutation test is authorized or planned.

## Final implementation and verification reconciliation — 2026-10-16

The feature rows above remain the pre-work audit. This reconciliation is the current state after implementation and closeout. `COMPLETE_VERIFIED` applies only to the stated local behavior and evidence; it does not imply a live engine feed or Full Web acceptance.

| Feature / workspace | Final disposition | Current evidence and remaining limit |
|---|---|---|
| Application shell and navigation | IMPLEMENTED_UNVERIFIED | Fixed URL state and navigation model tests pass. Browser/back-forward interaction and new shell rendering remain unobserved. |
| Overview | COMPLETE_VERIFIED on accepted baseline | Three configured projects and separate evidence fields remain covered by accepted M070 evidence; QO-FW001 adds evidence/report paths. No QO-FW001 source refresh or production Global Monitor call was made. |
| Trading / Research Terminal | IMPLEMENTED_UNVERIFIED | Reuses historical Market Data with explicit no-live/no-order labels; no visual interaction check. |
| Replay & Backtest | COMPLETE_VERIFIED for truthful source-blocked state; strategy data BLOCKED_SOURCE | Production allowlists remain empty; source eligibility is UNKNOWN and controls remain disabled. Market-only link is implemented, but navigation is unobserved. |
| Analytics | COMPLETE_VERIFIED for market calculations and UNKNOWN engine state; engine results BLOCKED_SOURCE | Existing causal market analytics and contract tests remain unchanged. No eligible engine performance records exist. |
| Trade Journal | COMPLETE_VERIFIED for honest empty state; trade events BLOCKED_SOURCE | Empty Observatory records do not mean no engine trades. No eligible event source exists. |
| Incident Center | IMPLEMENTED_UNVERIFIED | Severity/project/state/source filtering and local acknowledgment are implemented; combined rendered behavior is not browser-verified. |
| AI Missions | IMPLEMENTED_UNVERIFIED | QO-FW001 has fixed metadata and report-declared status; final API smoke validates it. No live agent execution is asserted. Existing historical receipt controls which campaign banner is selected. |
| Reports | IMPLEMENTED_UNVERIFIED | Fixed-ID SHA-bound preview/download and local filters are implemented; API paths are smoked, but report selection/preview UI is unobserved. Project ownership remains not applicable where records lack verified engine ownership. |
| Market Data | COMPLETE_VERIFIED for source/data contracts and causal model; visual interaction UNVERIFIED | Accepted 864 source candles and digests are preserved and tested. QO-FW001 did not change the canonical dataset. |
| Settings | IMPLEMENTED_UNVERIFIED | Local theme/palette/density/timezone preferences, reset, and timestamp formatter have automated coverage. Visual persistence-through-reload is not browser-verified. |
| Local launch and runtime identity | COMPLETE_VERIFIED for local candidate startup | Isolated production output, exclusive runner lock, loopback listener, occupied-port refusal, and runtime/manifest/Next `BUILD_ID` binding are verified on the local candidate. Existing port 3002 remains untouched. |

### Final weighted criterion disposition

The 37 enumerated acceptance criteria retain their preassigned weights (total **95**). Only `SATISFIED` rows count toward the verified weight; `UNVERIFIED` and source-blocked capabilities are not credited as complete.

| Final status | Criterion IDs | Weight |
|---|---|---:|
| SATISFIED | AUDIT-01, AUDIT-02, AUDIT-03, AUDIT-04, OVERVIEW-01, TERMINAL-02, REPLAY-01, ANALYTICS-01, ANALYTICS-02, JOURNAL-01, MISSIONS-01, MISSIONS-02, REPORTS-01, MARKET-01, SETTINGS-01, SETTINGS-02, RELIABILITY-01, RELIABILITY-02, REGRESSION-01, REGRESSION-02, RELEASE-01 | 58 |
| UNVERIFIED | SHELL-01, SHELL-02, SHELL-03, OVERVIEW-02, TERMINAL-01, REPLAY-02, INCIDENT-01, INCIDENT-02, REPORTS-02, MARKET-02, WORKFLOW-01, WORKFLOW-02, WORKFLOW-03, WORKFLOW-04, WORKFLOW-05, WORKFLOW-06 | 37 |
| **Total** | **37 criteria** | **95** |

Verified weighted acceptance is **58/95 (61.1%)**. This is a weighted criterion calculation, not a visual-progress estimate; all eight browser E2E workflows and the remaining unobserved interactions stay uncredited. Source-blocked engine functions are separately identified above and are not presented as available.

### Release and stop boundary

- Eight requested cross-workspace workflows are inventoried in `E2E_WORKFLOW_MATRIX.md`; **0/8 have a browser-observed end-to-end PASS** under the explicit browser-denial rule.
- Exact commands, local API smoke, commits, and source/build identity are recorded in `AUTOMATED_TEST_REPORT.md` and `MISSION_REPORT.md` after final verification.
- `OWNER_FINAL_ACCEPTANCE.md` is the single visual handoff. No screenshot is claimed or attached.
- QO-M060 remains `PARTIAL`; no source adapter, trading repository access, collector, order, protected data, deployment, publication, or later mission is authorized by QO-FW001.
