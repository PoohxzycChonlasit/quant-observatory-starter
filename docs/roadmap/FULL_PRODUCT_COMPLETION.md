# Full Product Completion Audit — 2026-10-16

## Purpose and evidence standard

This is the QO-AC001 Mission 0 inventory of the current Observatory implementation. It describes the local application and accepted evidence; it does not upgrade historical mission results, prove engine runtime, or imply that configured projects grant new source access. Individual feature classifications and evidence pointers are in [`missions/QO-AC001/FEATURE_COMPLETION_MATRIX.md`](../../missions/QO-AC001/FEATURE_COMPLETION_MATRIX.md).

### Classification

- **WORKING_VERIFIED** — behavior is supported by current contract/tests or direct accepted runtime evidence within the stated boundary.
- **WORKING_OWNER_ATTESTED** — a user reported the workflow as passing; the exact build/session was not independently bound.
- **IMPLEMENTED_UNVERIFIED** — code is present, but the relevant behavior has no sufficient verification evidence.
- **INCOMPLETE** — a requested local capability is absent or materially narrower than the product objective.
- **SOURCE_BLOCKED** — the application is correctly limited because an approved source identity, artifact, or record is unavailable.
- **OUT_OF_SCOPE** — the campaign and current authorization do not permit the capability.

These labels apply to individual capabilities, not to the whole application. A workspace can have verified empty-state behavior and still lack its intended data-backed workflow.

## Product map

The application is a Next.js local-first shell with ten navigable workspaces. The Overview and the fixed API adapters expose three projects: Adaptive Multi-Regime Crypto Futures, Polymarket EV Inventory Engine, and OV1 Adaptive Volatility Quant. Existing data contracts distinguish source validation, workflow, research, freshness, and runtime. The monitor’s local check time is not treated as source time.

| Workspace | Available actions and evidence | Current position |
|---|---|---|
| **Overview** | Select project; search the source inventory; inspect source/evidence references; navigate to related workspaces. | Three-project status and source evidence are verified within fixed source adapters. Research, source freshness, engine runtime, trades, fills, and outcomes remain `UNKNOWN`/`EMPTY` where unsupported. |
| **Trading Terminal** | Reuses the historical Market Data explorer; date/candle selection, play/pause/step/speed, overlays, volume and OHLCV inspection are available. | Historical public market view only. No live feed, orders, or engine activity. Existing interaction is owner-attested for the overall full-web workflow; data/contract tests cover the accepted sample. |
| **Replay & Backtest** | Project/source status and evidence review; market-only Explore/Replay link. Strategy playback controls are disabled with no eligible record. | Source-blocked for engine Replay. Production source allowlists are empty; QO-M060 remains `PARTIAL`. Market-only playback is separate and is not a strategy result. |
| **Analytics** | Review engine metric availability by project; open Market Data analytics. | Engine run series are source-blocked; no return, drawdown, win rate, or PnL is fabricated. Market indicators exist in Market Data for only the accepted three-day sample. Cross-run research comparisons are absent. |
| **Trade Journal** | Filter project evidence and inspect whether an eligible event feed exists. | Source-blocked: no event instances are admitted. The Observatory journal is `EMPTY`; no local user-note workflow or separate user-created journal store is implemented. |
| **Incidents** | Filter observed incidents by project/source/severity/state; inspect evidence and diagnostic distinctions; acknowledge locally. | Rule-based derivation, local acknowledgement, error handling, and evidence separation are tested. No incident is synthesized from `UNKNOWN`, missing timestamps, or an empty feed. |
| **AI Missions** | Search/select mission; inspect metadata, dependencies, report declaration/hash and fixed local report link. | Local definitions/tracker metadata only. No agent-running, token, cost, CPU, RAM, or engine-runtime telemetry source exists. A report status is not proof of execution. |
| **Reports** | Search and filter fixed reports; preview or download by fixed ID and displayed SHA-256. | Digest-bound fixed local report handling is implemented and API-tested. The index is a compiled allowlist and does not yet include QO-AC001 campaign reports or a catalog/research run archive. |
| **Market Data** | Inspect the static BTCUSDT 5m sample; navigate dates; inspect candle and formula details; explore or cursor-replay; toggle overlays/volume. | Three source-verified UTC dates (864 candles, 288/day) and existing causal indicators are available. No date catalog, 30-day range, multi-timeframe summary, distribution or source-aware comparison is implemented. QO-MD002 browser acceptance was `UNVERIFIED`; subsequent user acceptance remains owner-attested rather than build-bound. |
| **Settings** | Change theme, display density, timezone, and chart palette; reset browser-local values. | Preference parsing/persistence tests and prior browser checks support this scope. Preferences live in browser storage; no research-result persistence, data-retention control, backup, or restore exists. |

## Source contracts and data capabilities

### Existing source evidence

- **Futures:** the fixed M020 source artifact supports a narrow workflow-document claim. It does not provide an eligible research run, live market state, trades, PnL, runtime heartbeat, or strategy Replay dataset.
- **Polymarket:** fixed committed README/schema evidence has integrity checks. It does not establish current workflow/research status or contain an admitted event/run instance. The separate runtime data workspace was not accessed.
- **OV1:** no approved identity or read surface exists. The adapter remains `UNKNOWN` and does not probe a path.
- **Replay V1:** the schema/validator is strict, but production source allowlists remain empty. QO-M060 remains `PARTIAL`.

### Public market data

The local dataset is a historical public-market artifact, not engine evidence. QO-PD001 admitted one day and QO-MD002 extended it to three complete days. The existing transformer and browser contract pin exactly those dates and hashes; neither is a general catalog or acquisition client. Each accepted row retains source-time semantics and the combined normalized digest. Existing calculations include price change, simple returns, SMA/EMA, unannualized realized volatility, candle range, base volume and trailing average volume. Metrics are cursor-prefix constrained and reset across gaps.

The current campaign separately authorizes a bounded expansion to BTCUSDT 5m data from 2026-09-15 through 2026-10-14 from the exact Binance public host. That acquisition has not occurred as of this audit. Existing rows must be reused; no result may be described as current-market or engine status.

## Persistence, launch, and resource boundaries

- Display preferences persist in browser `localStorage`.
- Market artifacts are fixed repository data; there is no queryable local catalog or retention/backup policy yet.
- Research-result persistence and deterministic export/restore validation are not implemented.
- `scripts/qo-local.mjs` provides a foreground loopback-only local runner, isolated `.next-qo-full-web` output, one exclusive runner lock, occupied-port refusal, build manifest, and Ctrl+C shutdown. A pre-existing lock fails closed; safe stale-lock recovery and owner-friendly shortcut are not implemented.
- The API exposes a local build identity, but a prior independent review found the ID can be fed back from the manifest at start rather than independently bound to the compiled Next artifact. Treat verified running-build identity as an active gap until corrected and tested.
- At campaign preflight, port 3003 had a `next start` listener from this repository. The exact active build/manifest ownership is not known. It remains untouched, and no build may overwrite an output it could be serving.
- Existing risks include the previously recorded Futures Git metadata/index race under concurrent source changes and the local path-parent replacement race in file/report adapters.

## End-to-end gaps and implementation order

1. **Data correctness:** add a source-validated per-day archive catalog covering the authorized dates, preserving missing days and exact provenance. Keep the existing one-/three-day contracts intact.
2. **Research usefulness:** add reproducible market analytics with formulas, units, windows, warm-up, gap rules, timezone and no-lookahead behavior; add interactive comparisons over validated days.
3. **Offline simulation:** add an isolated Research Lab with explicit hypothesis/version, fixed dataset/window, next-observable-price execution, fees/slippage, position/risk assumptions, deterministic run manifests and a separate results store. Label every result `HYPOTHETICAL_OFFLINE_SIMULATION`.
4. **Source-neutral engine readiness:** define versioned evidence/approval contracts without opening new engine paths. Keep missing engine fields `UNKNOWN` and produce an exact source-owner integration request where needed.
5. **Workspace integration:** connect catalog, analytics, Lab, report, incident, mission and settings flows without conflating market, hypothetical, and engine evidence.
6. **Local operations:** bind build identity to the compiled artifact, improve safe startup/readiness/shutdown/lock recovery, and implement bounded local backup/restore with integrity validation.
7. **Acceptance:** deterministically verify all authorized workflows and failure states. Browser denial, missing source evidence, owner attestation, and unverified viewport/zoom behavior remain explicit.

## Scope exclusions

Live market collection, WebSockets, orders, trading or paper promotion, credentials/wallets, source trading-repository inspection or edits, protected outcomes, new engine source paths, Replay V1 admission, external publishing/deployment, commercial use, and any host other than the campaign-approved Binance host are excluded. Public-market data may never be presented as evidence about a particular engine's strategy or performance.

## Audit disposition

The accepted local monitoring core and the historical three-day market explorer are functioning within their verified limits. The broader research workstation is **incomplete**: a full data catalog, advanced comparisons, offline simulation, engine evidence-readiness contracts, user-created research persistence, integrated backup/restore, and reliable current-build verification are missing. QO-FW002’s `PASS` is owner-acceptance closure for Full Web V1 with limitations; it is not full-product acceptance. QO-M060 remains `PARTIAL`.
