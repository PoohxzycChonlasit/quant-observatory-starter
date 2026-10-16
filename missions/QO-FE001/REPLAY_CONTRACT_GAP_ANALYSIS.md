# QO-FE001 — Replay V1 contract gap analysis

## Baseline

The target is [`docs/contracts/REPLAY_V1.md`](../../docs/contracts/REPLAY_V1.md), contract `qo.replay-dataset.v1` (fields at lines 9–27; admission state at lines 3–5; playback semantics at lines 38–40). Its production source path allowlist remains empty for every project. QO-M060's accepted validation report records the same requirements and confirms no source adapter currently captures approved source bytes.

The Futures side of this comparison is limited to the nine exact technical blobs listed in [`SOURCE_CAPABILITY_REVIEW.md`](SOURCE_CAPABILITY_REVIEW.md), all read from `adaptive-futures` at `594f0486e52a74676a0e1b8b7f8a6475697c999b`. In particular, `ScannerReplayPoint`, `ScannerReplayResult`, `ReplaySummaryMetrics`, `EligibleUniverseSnapshot`, and `EligibleUniverseSnapshotDelta` are computation/eligibility objects, not a historical market-data dataset contract.

## Field compatibility

| Replay V1 field group | Reviewed Futures representation | Classification | Required handling |
|---|---|---|---|
| `project_id`, `engine_id` | Repository identity is known as `adaptive-futures`; no reviewed dataset instance declares the Replay V1 pair. | `MISSING` | Use only the fixed Observatory project mapping after an eligible artifact is selected; do not infer it from a generic result object. |
| `run_id`, `strategy_id`, `strategy_version`, `dataset_id` | `ScannerReplayResult` has a `policy`, evaluation times and result records, but no fields with these source identities. A policy object is not evidence of strategy identity/version. | `MISSING` in reviewed types; source-wide existence `UNVERIFIED` | Obtain source-declared identifiers or leave admission blocked/unknown. Do not generate identifiers from filenames or timestamps. |
| `source_mode` | No reviewed type declares `BACKTEST`, `REPLAY`, `SYNTHETIC`, `PAPER`, or `LIVE`. | `MISSING` | Preserve a source-declared mode; do not infer a mode from the presence of a replay class. |
| `evaluation_window` | `ScannerReplayResult.evaluation_times` is a tuple of UTC evaluation instants; it is not a declared `{start_utc,end_utc}` interval. | `TRANSFORMATION_REQUIRED` only if source semantics are later verified; presently `UNVERIFIED` | Do not derive a window from first/last values until source meaning and empty/partial-run behavior are known. |
| `source_timezone`, `source_timestamp_utc`, `ingested_at_utc` | Scanner evaluation times are UTC-validated. No reviewed source timezone, source artifact timestamp or actual capture timestamp exists. | `MISSING` | UTC-normalized evaluation values do not reveal the original source timezone. Record capture time only during a future authorized capture; retain unknown source time as `null`. |
| `resolution`, candle close times, OHLCV | No candle type, resolution, OHLCV values or candle-close semantics occur in the reviewed scanner/universe types. | `MISSING` | A market data artifact/schema must supply these explicitly; never derive OHLCV from scanner metrics. |
| Events, ordering and optional candle association | Scanner replay points contain an evaluation result, not source event IDs, event times, stable source sequence, event references or candle associations. | `MISSING` | Require source event semantics and ordering. When a candle association is supplied, require an explicit source reference and validate its interval; never infer nearest-candle mapping or timestamp order. |
| `source_artifact` repository/revision/path/SHA-256 | The source code blobs themselves have Git object IDs and the repository has a commit, but no reviewed historical data artifact is identified. Code blob provenance is not dataset provenance. | `MISSING` for a historical dataset | A future approved artifact needs exact repository identity, full revision, fixed safe relative path and SHA-256 of captured bytes. No data digest is available or invented here. |
| `simulation` configuration and fill assumptions | No reviewed type declares a simulation configuration identity/hash or source-declared fill assumptions. `SymbolScannerPolicy` is not a fill model. | `MISSING` in reviewed types; source-wide existence `UNVERIFIED` | Keep fields null only when the selected artifact/contract permits that meaning; do not fabricate assumptions. |
| Non-empty `candles` or `events` dataset | No historical data instance was captured or inspected. The reviewed result and snapshot objects are not substitutes. | `MISSING` | No dataset can be constructed from the available evidence. |

## Decision

No field group has a verified direct mapping to a Replay V1 dataset instance. Some timestamp representation exists for scanner evaluation, but its semantics differ from market candle and source-event times. A transformation would be necessary for a future artifact only after its source schema and time contract are established. Until then the integration path and all historical fields stay `UNKNOWN`; no adapter, allowlist entry or playback claim is justified.

Replay V1's fixed path and captured-byte SHA checks, size/count limits, UTC validation, exact candle interval rule `[close - resolution, close)` when an optional event association is supplied, event ordering, and no-future playback behavior remain unchanged. QO-FE001 added no fixture data or production source path.
