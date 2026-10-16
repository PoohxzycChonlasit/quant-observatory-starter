# Public Market Catalog V1

Status: accepted for the fixed local BTCUSDT historical catalog in QO-AC001. This contract is independent from `qo.public-market-candles.v1`, `qo.public-market-multiday.v1`, and Strategy Replay V1.

## Admitted dataset

- Dataset: `binance-usdm-btcusdt-5m-2026-09-15--2026-10-14`.
- Instrument: Binance USD-M Futures `BTCUSDT`, five-minute klines.
- Source period: `[2026-09-15T00:00:00.000Z, 2026-10-15T00:00:00.000Z)`.
- Fixed source: `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/`.
- Exactly 30 daily records are expected. The catalog does not widen its symbol, interval, host, path, or date range.
- Source terms are CC BY-NC-SA 4.0. Retained data is for attributed local noncommercial research; publication and commercial redistribution are outside this authorization.

## Canonical files and identities

- `missions/QO-AC001/data/catalog.json` SHA-256: `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28`.
- Each available day points to its exact normalized partition `missions/QO-AC001/data/normalized/YYYY-MM-DD.json`; the catalog stores both the partition byte digest and canonical candle digest.
- The combined canonical candle digest is `ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0`.
- The local reader uses a fixed Observatory root and fixed catalog/partition paths. Request input cannot select a path. It rejects symlinks, changed file metadata, invalid UTF-8, oversized files, malformed schemas, mismatched digests, and rows that do not match the catalog period.
- The raw catalog digest is pinned in code. Daily partition byte digests are anchored by the pinned catalog. The browser then validates the source policy, catalog structure, row order and time semantics, daily missing intervals, and both daily and combined canonical candle digests before rendering rows.

## Provenance and time semantics

Each day preserves its exact archive/checksum URL, effective URL, HTTP status, redirect fact, source `Last-Modified`, ETag and HTTP `Date` when observed; publisher checksum; raw archive, checksum file and CSV sizes/digests; source-relative raw paths; normalized-data digest; and missing-interval list.

`archive_captured_at_utc` and `checksum_captured_at_utc` are local request capture times, not market event times. `metadata_observed_at_utc` records when source metadata was observed. `ingested_at_utc` and `cataloged_at_utc` describe local transformation/catalog work. The accepted 2026-10-01 source capture time remains `UNKNOWN`; no value is backfilled from source modification or later observation timestamps.

Source open/close timestamps are Unix milliseconds in UTC. Source close is inclusive; normalized candle end is half-open (`open + 300000 ms`). Missing intervals remain explicit and no candles are interpolated.

## Status semantics

Day status may be `AVAILABLE`, `PARTIAL`, `MISSING`, `UNKNOWN`, `BLOCKED`, or `ERROR`.

- `AVAILABLE` requires exactly 288 validated rows and no missing intervals.
- `PARTIAL` contains verified rows but has one or more missing intervals.
- `MISSING`, `UNKNOWN`, `BLOCKED`, and `ERROR` carry a reason and cannot claim unverified bytes as admitted rows.
- Catalog status is `AVAILABLE` only if every one of the 30 days is complete; otherwise it is `PARTIAL` with day and interval gaps recorded.
- `STALE` is not a valid status for immutable historical archives because this contract defines no source-freshness window. Source age alone does not make retained historical observations stale.
- The current UI admits only the exact complete catalog SHA-256 listed above. The builder can represent a `PARTIAL` catalog when a day or interval is unavailable, but a changed/partial catalog remains `ERROR` in the UI until its exact revision is reviewed and pinned in code. This prevents locally modified catalog metadata from self-authenticating its own data hashes.
- An absent catalog is shown as `UNKNOWN`; a catalog that exists but has a missing or changed normalized partition is shown as `ERROR`, with candle rows withheld. A reviewed, pinned catalog containing zero rows displays its verified day-level evidence and does not render an empty chart.

## Acquisition bounds

The authorized downloader accepts only the fixed HTTPS host/path/date allowlist, refuses redirects, handles one request at a time, and permits at most two retries after each URL's initial request. It durably fsyncs an attempt reservation before contacting the host so an interrupted request still consumes its budget. A successful catalog build reconciles response hash, capture time, headers, status, effective URL, redirect fact, and attempt number with the durable request ledger and receipt.

Each archive and extracted CSV is capped at 5 MiB; each checksum file is capped at 4 KiB; each daily CSV is limited to 2,000 rows. The 30-day catalog is a separate dataset and does not widen the accepted three-day transformer or its 2,000 combined-row limit.

## Use boundary

These candles support public historical market inspection and market-derived analytics only. They do not establish current prices, engine runtime, a strategy signal, strategy return, trading return, orders, fills, PnL, engine backtest eligibility, or Replay V1 admission. Replay V1 production allowlists remain empty.
