# Current verified project status — 2026-10-16

## Authorization and mission history

- The accepted QO-M000 through QO-M040 reports remain `PASS`.
- The user-pasted receipt `7afac670-34ff-453c-84d7-4b3ecbab34af` authorizes `QO-DIAGNOSTICS-001 / QO-M050` only. QO-M050 is closed as `PASS` in its report and local metadata tracker.
- The current user-pasted receipt `13057fef-546e-4a5d-ae2a-4a2fdab0526b` authorizes `QO-REPLAY-RESEARCH-001 / QO-M060` only. QO-M060 closes `PARTIAL`; QO-M070 and later remain outside its scope.
- `campaigns/diagnostics.json` is a policy manifest with `owner_authorized: false`; the separate M050 receipt is recorded in local mission metadata. Receipt presence is not identity authentication and does not prove live agent execution.
- `campaigns/replay-research.json` is also policy metadata with `owner_authorized: false` and an exact mission list containing only QO-M060. `missionctl` keeps the shared history identity `QO-FOUNDATION-001`, records the separate asserted receipt, and preserves older unlabelled mission records without assigning them a new campaign identity. The CLI does not authenticate receipt identity or launch agents.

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

No PnL, return, drawdown, win rate, sample count, or cross-project trading metric is synthesized. `EMPTY` describes the Observatory journal only and does not claim that an engine had no trades.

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
- The Mission Center reads fixed Observatory-local manifests, M000–M060 metadata, and the shared runtime metadata file. Its current fixed campaign selector is QO-REPLAY-RESEARCH-001 / QO-M060; it keeps the QO-M050 Diagnostics receipt as historical metadata and shows QO-M070 as out of scope.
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

## Remaining risks and stop boundary

- The pre-existing Futures adapter retains its small Git metadata/index race during concurrent source changes.
- Local report and mission adapters detect ordinary path/file changes, but local filesystem checks cannot atomically exclude a hostile concurrent replacement of a parent path.
- Incident IDs are deterministic UI deduplication identifiers, not cryptographic integrity proofs; evidence integrity uses the referenced SHA-256 digests.
- No eligible run metrics, trade-event instances, runtime feeds, market state, orders, fills, outcomes, or restricted datasets are connected.
- No eligible replay/backtest source is connected. Full replay integration remains unverified until the owner approves one exact historical artifact and its repository identity, immutable revision, relative path/hash, source mode, time semantics/schema, and fill assumptions where applicable.
- QO-M060 stops after its PARTIAL closeout. QO-M070 is not started or authorized by this receipt.
