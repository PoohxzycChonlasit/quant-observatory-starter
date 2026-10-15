# QO-M060 Replay Validation Report

## Result

The source-blocked path is implemented. No approved historical source instance exists in the accepted inventory, so no source adapter, replay run, candle series, event marker, or backtest metric was loaded or claimed. Full Replay Integration is therefore **not verified**; the mission closes `PARTIAL` after completing the reusable contract and truthful empty workspace.

## Contract and admission boundary

- Dataset schema: `qo.replay-dataset.v1`.
- Workspace schema: `qo.replay-workspace.v1`; all three project availabilities remain `UNKNOWN`, `datasets` stays empty, selected dataset/time are `null`, and playback controls are disabled.
- `APPROVED_REPLAY_SOURCE_PATHS` is an exact fixed allowlist with no entries for Futures, Polymarket, or OV1. A caller-selected or merely path-safe file is still rejected as `REPLAY_SOURCE_PATH_NOT_ALLOWLISTED`.
- The validator requires project/engine/run/strategy/dataset identity, source mode, evaluation window, source timezone and nullable source timestamp, ingestion time, resolution, repository revision/path/hash, optional simulation configuration and fill assumptions, candles, and source-referenced events.
- Source modes remain distinct: `BACKTEST`, `REPLAY`, `SYNTHETIC`, `PAPER`, and `LIVE`. A mode is accepted only as a source-declared label; the contract performs no trading or performance calculation.
- Candle timestamps (`time_utc`) are canonical UTC candle-close times, unique, strictly ordered, inside the evaluation window, and contain finite positive OHLC values consistent with high/low bounds. Volume is nullable or finite and nonnegative.
- Events require unique source IDs, canonical UTC time, stable sequence ordering, an allowlisted event kind and source reference. Optional candle associations must identify an existing candle whose explicit `[close - resolution, close)` interval contains the event. Missing candles never stretch an interval, and the final candle has the same finite interval rule.
- The captured byte digest must match the artifact digest; captured size is bounded to 5 MiB. Record limits are 10,000 candles, 20,000 events, and 25,000 combined records.
- Playback frame selection exposes only closed candles whose close timestamp and events whose source time are at or before the chosen cursor. It does not expose future OHLC, future counts, or future event contents.
- Extra/unsupported schema fields, unsafe paths, unsupported versions, missing/malformed values, changed content digests, invalid associations, duplicate/out-of-order data, and oversized inputs are rejected with stable contract errors.

The repository currently has no approved adapter that captures source bytes and passes their exact digest/length into this validator. The digest comparison and file-size behavior are tested as contract inputs, not represented as a verified source read. Contract tests cover resolution-based interval boundaries, gaps, the last candle, event-at-close assignment, playback before/exactly at/after candle close, source and record bounds, provenance failures, and malformed or changed data.

## Test fixture handling

`tests/replay-contract.test.mjs` builds small in-memory values solely to exercise the validator and future-data boundary. They are not stored as a dataset, served by the app, or presented as market/research evidence. The production allowlist remains empty. No replacement market data was downloaded and no candles, decisions, fills, or metrics were manufactured for the UI.

## Workspace behavior

- Replay canvas and source time are visibly `UNKNOWN`; dataset selection, playback, stepping, timeframe, and speed controls are disabled.
- The evidence map shows all three projects and keeps candles, decisions, runs, events/fills, simulation configuration, dataset provenance, and event time `UNKNOWN`.
- Backtest run selection remains empty. No PnL, fill results, performance metrics, or forward-performance claims are generated.
- Local source eligibility and validation reports are available through the fixed SHA-bound Observatory report index. Their local file hashes do not establish source-data eligibility.
- Light/Dark and responsive behavior follow the existing locked shell. Browser results and the exact verification commands are recorded in `MISSION_REPORT.md`.
- The final JavaScript suite passed 60/60, including 13 tests from `tests/replay-contract.test.mjs`; the Python harness suite passed 12/12. Lint, typecheck, production build, starter validation, and `git diff --check` also passed.
- Browser error-path check stopped only the local M060-owned production server: Replay displayed readable evidence-index `ERROR` states and a retry button; after restarting the server, retry restored the SHA-bound evidence links. Desktop Light/Dark and 375×812 Light/Dark were reviewed. 125% zoom was unavailable, and browser screenshots were not persisted as files.

## Limits and next admission action

No source-backed chart, replay controls, run selector, or event inspector can be verified until one historical artifact is approved. The owner should select one project and approve its repository identity, immutable revision, exact relative path and SHA-256, source mode, timezone/time ordering, schema, and any fill assumptions. Do not infer a path from project names or schema documents.
