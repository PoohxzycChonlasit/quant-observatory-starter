# Multi-day market contract — QO-MD002

The versioned artifact `qo.public-market-multiday.v1` extends the historical Market Data Explorer while preserving `qo.public-market-candles.v1` unchanged. It is a static public-market archive bundle and is separate from engine evidence, `qo.market-analytics.v1`, and Strategy Replay V1.

## Identity and coverage

- Venue: Binance USD-M Futures; symbol `BTCUSDT`; interval `5m` / 300,000 ms.
- Inclusive source period: open timestamps from 2026-09-30 00:00 UTC through 2026-10-02 23:55 UTC.
- Normalized period endpoint: half-open `[2026-09-30T00:00:00.000Z, 2026-10-03T00:00:00.000Z)`.
- Exactly three per-day manifests and at most 2,000 normalized rows; this fixed bundle contains 864 rows, 288 each day.
- All days and the combined artifact carry independent observed/expected counts, missing interval lists, duplicate counts, ordered and complete flags.

## Provenance and validation

Every day records the exact fixed archive and companion checksum URLs, host, filename, archive SHA-256, checksum-file SHA-256, publisher checksum result, extracted member name and CSV SHA-256, byte lengths, source `Last-Modified`, ETags, HTTP response status, effective URL, redirect observation, local raw path, acquisition time when actually recorded, and that day's normalized row digest. The combined document has its own normalized row digest. Browser read state verifies the fixed source pins, exact schema and keys, source/time identity, timestamps, OHLCV, counts, coverage, and asynchronous SHA-256 digests before exposing rows.

The 2026-10-01 day reuses the accepted QO-PD001 artifact. Its original acquisition/capture time is `UNKNOWN`; the v2 manifest preserves that unknown instead of substituting its original ingestion time or the MD002 transform time. Ingestion time describes transformation only. Source `Last-Modified` is retained separately and is not called a capture or live-market time.

Unavailable local input resolves to `UNKNOWN`/missing. Invalid or changed content resolves to an explicit validation `ERROR` and candle rows are withheld. The accepted fixed bundle currently validates `AVAILABLE`, with complete coverage and no gaps. No status is inferred for dates outside these fixed artifacts.

## Time and candle semantics

Each normalized row preserves the source Unix-millisecond open and source close timestamp, where the close is the inclusive last millisecond (`open + 299,999`). `end_utc_exclusive` is normalized to `open + 300,000`. Rows are ordered by source open time. Missing intervals remain absent; no candle is synthesized or interpolated.

The details of the fixed three-day source pins, hashes, row counts and capture-time limitations are in [MULTIDAY_SOURCE_VERIFICATION.md](MULTIDAY_SOURCE_VERIFICATION.md). The accepted formulas remain in [CROSS_DAY_CALCULATION_VERIFICATION.md](CROSS_DAY_CALCULATION_VERIFICATION.md).
