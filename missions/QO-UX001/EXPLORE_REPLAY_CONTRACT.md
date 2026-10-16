# QO-UX001 — Explore and Replay behavior contract

## Shared admitted source

Both modes use only the pinned, local `qo.public-market-multiday.v1` document for Binance USD-M Futures BTCUSDT, five-minute candles, 2026-09-30 through 2026-10-02 UTC. The 864 source rows are shown only after the existing contract validates their provenance and normalized digest. This document remains separate from `qo.public-market-candles.v1`, `qo.market-analytics.v1`, and strategy Replay V1. No source bytes, schema, replay allowlist, or engine repository changed in QO-UX001.

## Mode behavior

| | Explore | Replay |
|---|---|---|
| User-facing label | `Explore — View all loaded historical candles` | `Replay — Reveal candles one at a time` |
| Purpose | Retrospective inspection of a complete selected UTC date | Causal inspection of a source history prefix |
| Default | Selected date 2026-09-30, all 288 day slots | Explicitly selected; begins at the first candle of the selected date |
| Visible candles | All observed candles in the selected viewport | Only source candles at or before the cursor |
| Chart window | Full day by default; 2×/4× zoom with bounded pan | Last 288 source-time slots ending at the cursor, or the complete shorter prefix |
| Metrics | Selected candle's calculated row; its formulas use only prior contiguous rows through that candle | Recomputed from the Replay prefix; the cursor row is the final result |
| Controls | Date navigation, zoom, pan, chart click, inspection slider, overlay toggles | Date jump, play/pause, step, restart, speed, three-day cursor timeline, overlay toggles |

Switching modes is an explicit user action. Explore and Replay analytics use different input slices; Explore results are not passed to Replay. Replay has no future price rows, indicator values, associated events, or future time slots in its chart or metrics. Day coverage and total admitted row count remain labeled source metadata.

## Display semantics

- OHLC is USDT price per BTC; volume is source base-asset BTC.
- Moving-average overlays use the verified candle prefix and retain their existing warm-up/gap semantics.
- Market return is source-price movement. Strategy return requires a verified strategy/run baseline; realized PnL requires verified fills, fees, and position state. Both remain `UNKNOWN` in this workspace.
- Historical source data does not establish live market state, engine runtime, orders, fills, strategies, or events.
- Invalid or missing local source data stays in explicit `UNKNOWN` / `ERROR` state and hides candle rows.
