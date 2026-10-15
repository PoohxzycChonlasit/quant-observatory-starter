# Replay and Backtest Data Contract v1

## Current admission state

The contract implementation is `qo.replay-dataset.v1`. The Observatory currently has no eligible replay/backtest source instance, so no read adapter or source API is connected. `APPROVED_REPLAY_SOURCE_PATHS` is an exact, fixed, empty path list for each project. An otherwise valid file is not eligible until a new owner-approved contract names its repository identity, immutable revision, relative path, and expected digest.

The no-data application model is `qo.replay-workspace.v1`: availability `UNKNOWN`, all three project data states `UNKNOWN`, empty `datasets`, null selected dataset/time, and disabled controls. No source timestamp, candle, event, decision, run, metric, fill, or PnL is inferred.

## Dataset fields

An eligible dataset must use exactly these fields; unknown fields and unsupported versions are rejected:

| Field | Meaning and validation |
|---|---|
| `schema_version` | Exact value `qo.replay-dataset.v1`. |
| `project_id`, `engine_id` | One fixed project/engine pair: Futures, Polymarket, or OV1. |
| `run_id`, `strategy_id`, `strategy_version`, `dataset_id` | Non-empty bounded identifiers from the source. |
| `source_mode` | Source-declared `BACKTEST`, `REPLAY`, `SYNTHETIC`, `PAPER`, or `LIVE`; labels do not enable those activities. Unknown mode cannot be promoted to eligible. |
| `evaluation_window` | Exact `{start_utc,end_utc}` canonical UTC timestamps with start before end. |
| `source_timezone` | Valid IANA timezone identifier. Record timestamps are normalized UTC while the source timezone remains inspectable. |
| `source_timestamp_utc` | Canonical UTC or `null`. Null remains unknown; ingestion/check time is not substituted. |
| `ingested_at_utc` | Canonical UTC supplied by an approved read adapter at actual capture time. |
| `resolution` | One of `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, or `1d`. |
| `source_artifact` | Exact repository id, full Git revision SHA, safe relative path, and SHA-256 of captured artifact bytes. Path must also be in the fixed project allowlist, and the captured digest must match. |
| `simulation` | Nullable configuration id/hash and nullable source-declared fill assumptions. Missing assumptions stay null; the contract does not invent them. |
| `candles` | Ordered records with `time_utc` as the **candle close timestamp**, finite positive OHLC prices, and nullable/nonnegative finite volume. High/low relationships and evaluation-window bounds are checked. Duplicate and descending timestamps are rejected. |
| `events` | Source-referenced decision/order/fill/trade/note records with unique event id, canonical UTC event time, nonnegative sequence, and optional exact candle-close association. Event ordering and candle-interval alignment are validated. |

The implementation does not accept arbitrary local paths or URLs. Path syntax checks reject absolute paths, Windows separators/drives, control characters, empty segments, `.` and `..`; path safety does not grant allowlist eligibility.

## Bounds and failure behavior

- Captured source file: at most 5 MiB; captured byte length and SHA-256 are mandatory validator inputs.
- Candles: at most 10,000. Events: at most 20,000. Combined records: at most 25,000.
- Empty datasets, malformed/missing fields, invalid prices/numbers/timestamps, unsupported schema/modes, changed content hashes, mismatched event/candle associations, duplicate or out-of-order records, unsafe paths, and paths outside the fixed allowlist fail closed with typed `ReplayContractError` codes.
- The source-blocked workspace remains `UNKNOWN`. A missing source is not `EMPTY`, `BLOCKED`, or proof of no underlying engine activity. `BLOCKED` is reserved for a source/surface disallowed by an explicit gate or a rejected source contract; `ERROR` is reserved for unexpected adapter/runtime errors once an adapter exists.

## Playback time semantics

`time_utc` identifies a candle's close. Its interval is `[close - resolution, close)`, with resolution converted to an exact UTC duration (`1m` through `1d`). An event association must point to a candle whose interval contains the event timestamp; the close is excluded, so an event exactly at a close belongs to the next interval. This rule does not stretch across missing candle rows or leave the final candle unbounded. `selectVisibleReplayFrame(validatedDataset, asOfUtc)` returns only candles whose close timestamp is at or before the canonical cursor and events whose source timestamps are at or before the cursor. A frame defers the associated candle close timestamp for an event until that candle itself closes, so the view does not expose a future association timestamp. Consequently, no candle's OHLC or associated candle close is exposed early. It does not include future event counts or contents. The UI must not display an event, decision, or derived value before its source timestamp. Event associations are explicit source references, not inferred by nearest-time matching.

No PnL or performance metric is in this contract. Backtest metrics require a separate validated source/accounting contract and comparable run provenance. Historical backtest, replay, synthetic, paper, and live modes must remain distinct.
