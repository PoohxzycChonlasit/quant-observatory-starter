# QO-PD001 — Public market data contract

## Contract boundary

The public-candle artifact implements `qo.public-market-candles.v1`. It is separate from `qo.replay-dataset.v1` and cannot be submitted to the strategy Replay validator. It contains public historical venue observations only. There are no project, run, strategy, decision, order, fill, event, PnL, or simulation fields.

The implementation is in `src/lib/public-market-contract.js`; the one-time bounded offline transformer and ZIP checks are in `scripts/ingest_public_market_zip.py`. The verified document is `src/data/public-market/btcusdt-5m-2026-10-01.json`; the compressed source and publisher checksum are retained in `missions/QO-PD001/data/raw/` for local reproducibility.

## Identity and provenance

The document carries:

- `dataset_kind: PUBLIC_HISTORICAL_MARKET` and `source_status: AVAILABLE`.
- Venue `BINANCE`, market family `USD-M FUTURES`, contract family `USD-M`, and symbol `BTCUSDT`.
- Resolution `5m` / `300000` milliseconds and the UTC day window.
- Exact allowlisted archive and checksum URLs, source host, exact member name, local relative retention path, archive and CSV SHA-256, normalized candle SHA-256, byte lengths, observed HTTP `Last-Modified`, and a true/false publisher-checksum verification result.
- The publisher's expected digest must equal the captured archive digest. The host, URLs, filenames, digest, no-redirect fact, and source timestamp are fixed to this one mission capture in the validator.
- `ingestion.ingested_at_utc` is generated at transformation time; it is not substituted for a source timestamp. `transform_version` is `qo-public-market-ingest/1.0.0`.

The client validates contract metadata and every normalized candle, then uses Web Crypto SHA-256 to verify the canonical candle-row digest before exposing the data as `AVAILABLE`. The browser does not re-download or re-hash the ZIP; publisher checksum verification is performed by the local ingester and captured in the contract. The archive digest proves the retained ZIP matches Binance's companion checksum; the separate pinned row digest binds the actual rendered candle values to this contract.

The normalized digest encodes rows in source order with fields `source_open_time_ms`, `source_close_time_ms`, `start_utc`, `source_close_utc`, `end_utc_exclusive`, `open`, `high`, `low`, `close`, and `volume`. Fields are joined by `|`, rows by LF, and each numeric OHLCV value is encoded as its IEEE-754 binary64 big-endian bytes in lowercase hex. The SHA-256 is computed over the resulting UTF-8 bytes without a final newline. Python ingestion and browser verification use the same canonical encoding; the expected digest is also pinned in the client validator.

## Time and candle rules

Every candle preserves the original `source_open_time_ms` and `source_close_time_ms`, plus `start_utc` and `source_close_utc` representations. Source time unit is `UNIX_MILLISECONDS`, interpreted as UTC. For each five-minute interval:

```text
source_close_time_ms = source_open_time_ms + 299999
start_utc            = source_open_time_ms
end_utc_exclusive    = source_open_time_ms + 300000
normalized interval  = [start_utc, end_utc_exclusive)
```

`source_close_utc` retains Binance's inclusive last millisecond. `end_utc_exclusive` is independently derived from the open time and verified duration. This semantic conversion is not Replay V1 admission and the empty Replay V1 source allowlist remains unchanged.

Prices are finite and positive; volume is finite and nonnegative; high/low must contain open and close. Candle timestamps must be unique, strictly increasing, in the date window, aligned to the five-minute interval, and consistent with their source time fields.

## Completeness and bounds

- Downloaded archive: at most 5 MiB.
- Extracted CSV: at most 5 MiB.
- Rows: at most 2,000.
- Expected rows for this daily interval: 288.
- Duplicate or out-of-order rows fail closed. Missing intervals are listed as their true UTC starts, reduce `complete` to false, and are never filled or interpolated.
- Unsupported headers, malformed fields, unsafe ZIP entries, bad CRC, expansion-ratio limit violations, digest mismatch, or invalid timestamps fail closed.

`loading`, `missing`, and `error` are read states, not fabricated candle datasets. `UNKNOWN` is shown if no local source document is configured; `ERROR` is shown if the local contract fails. A malformed document is withheld from chart and inspector. The captured source is `AVAILABLE` and complete; that state says the local historical artifact was verified, not that the exchange feed is live or current.

## Playback projection

`createPublicMarketFrame(candles, cursorIndex)` returns only the candle prefix through the selected cursor and the current candle. The chart draws only that visible prefix, and the OHLCV inspector reads only the current candle. Playback stops and pauses at the final candle. The restart action begins again at the first candle; step and timeline movement clamp to valid bounds. Tests confirm the SVG contains exactly `cursorIndex + 1` candles and exposes no future candle data through the frame.

No external chart package or collector is used. This view is a local SVG market chart and is visually labeled `MARKET ONLY · HISTORICAL`, `Not bot replay`, `Not backtest`, and `Not live market monitoring`.
