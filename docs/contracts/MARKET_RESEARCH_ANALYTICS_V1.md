# Market Research Analytics V1

Status: QO-AC001 Mission 2 contract for descriptive BTCUSDT market statistics. This contract is separate from engine analytics, strategy Replay, the 5-minute chart indicators, and hypothetical simulation.

## Input and eligibility

- Input is the verified local `qo.public-market-catalog.v1` BTCUSDT USD-M Futures five-minute catalog admitted by `PUBLIC_MARKET_CATALOG_V1.md`.
- The catalog reader verifies its pinned catalog digest, daily partition digests, row order, source timestamps, candle values, and normalized candle digests before calculations are shown. The browser receives rows only from the fixed no-store Observatory endpoint; neither the analytics UI nor caller chooses a filesystem path or market source.
- A calculation contains 1–8,640 non-empty observations. Source timestamps must be unique, ordered, aligned to 5-minute UTC intervals, and candle values finite and valid. Missing source intervals are allowed and counted; no row is synthesized.
- The UI offers all 30 days (8,640 rows), latest 7 days (2,016 rows), or latest UTC day (288 rows). These windows are row counts over the currently admitted complete catalog, which contains every expected interval. They are not arbitrary date or source selectors.
- Missing catalog data remains `UNKNOWN`; malformed, changed, or integrity-failing catalog data remains `ERROR` with analytics withheld; a verified catalog with zero available rows is `EMPTY`. This immutable archive contract has no freshness threshold, so it does not label historical data `STALE`.

## Schema and boundaries

- Output schema: `qo.market-research-analytics.v1`.
- All dates and time grouping use UTC. Source candle time is the candle's open time; an interval ends half-open at open time plus 300,000 ms.
- The work reports public market prices and BTC base volume only. It does not calculate engine/runtime status, strategy/portfolio returns, PnL, fills, orders, signals, recommendations, backtest eligibility, or current/live market conditions.
- Full-window distributions and daily/hour/timeframe aggregates are retrospective. Per-row metrics and descriptive tags are computed from the current candle prefix only; a future candle cannot change an earlier row.

## Formulas and units

| Measure | Definition | Unit and initialization |
|---|---|---|
| Close log return | `ln(close_t) - ln(close_(t-1))` for an exactly contiguous five-minute pair | Dimensionless; displayed as percent. First row and first row after any gap are unavailable. |
| Close simple return | `close_t / close_(t-1) - 1` for a contiguous pair | Fraction in the row output; daily close-to-close return uses the UTC day's final close against the prior UTC day's final candle close (the immediately preceding five-minute observation at midnight). A missing cross-midnight interval leaves the daily return unavailable. |
| Realized volatility | `sqrt(sum(r_i²))` over the trailing 20, 60, or 288 contiguous five-minute log returns | Unannualized fraction; displayed as percent. Requires all window returns; no scaling to a year is applied. |
| Trailing market-price drawdown | Minimum of `close / peak_close - 1` over the trailing 288-close window, where the peak includes closes in that same window through the current row | Fraction, normally zero or negative. Requires 288 contiguous closes. This is market-price drawdown, never portfolio or strategy drawdown. |
| Rolling volume | Mean and population standard deviation of source base-asset volume over trailing 20 or 60 contiguous candles, including the current candle | BTC. Requires the full candle window. |
| Candle range | `high - low`; range percent is `(high - low) / open * 100` | USDT and percent of that candle's open. |
| Price range summary | Minimum observed low, maximum observed high, their difference, and difference divided by the minimum low | USDT and percent of low across the selected window. |
| Daily aggregation | UTC date grouping; first open, maximum high, minimum low, final close, sum of volume, and high-low range as percent of first open | UTC, USDT, BTC, percent. A complete date has exactly 288 expected aligned five-minute rows. Only a complete day with all 287 within-day returns has daily realized volatility and daily close drawdown. |
| UTC hour profile | Each candle is grouped by its source-open hour; return values attach to the current candle's hour and exclude first/post-gap rows | Observation counts, mean absolute log return, mean candle range percent, and mean base volume in BTC. |
| Complete 15m / 1h bars | UTC-aligned buckets with all 3 / 12 expected contiguous source candles | OHLC and summed BTC volume. Partial buckets and wholly missing buckets are counted separately and never filled. |
| Descriptive tags | Current close versus current trailing SMA20; current 288-return realized volatility versus the median of the preceding 288 available 288-return volatility windows | Explicit causal labels; `INSUFFICIENT_HISTORY` until full warm-up. Tags are not trading signals or predictive regimes. |

Return and volatility distributions include count, arithmetic mean, population standard deviation, minimum, maximum, and linear-interpolated 5th, 50th, and 95th percentiles. They use valid contiguous return/window observations only. Missing values remain null in the calculation result and render as `INSUFFICIENT HISTORY` instead of zero.

## Gaps, initialization, and numerical behavior

- A timestamp gap resets all rolling close, return, volatility, volume, and prior-volatility comparison windows. Missing interval count measures absent five-minute slots between observed rows; the gap count measures separated observed segments. No forward-fill, interpolation, or synthetic candle is applied.
- Rolling windows include the row at which their result is displayed. Regime comparison baseline uses only prior available volatility windows and excludes the current value.
- Online population moments use Welford's update. Realized volatility uses compensated summation of squared returns. Quantiles use a sorted copy with linear interpolation. Output and intermediate aggregates are checked for finite numeric results; invalid numeric ranges fail closed.
- The maximum of 8,640 input rows bounds work and memory. If schema, timestamps, values, limits, or derived numeric results are invalid, the calculation throws a stable `MarketResearchAnalyticsError` code and UI analytics are withheld.

## Verification

`tests/market-research-analytics.test.mjs` covers formulas and percentiles, warm-up boundaries, gaps, UTC daily/hourly grouping, complete versus missing aggregate buckets, causal prefixes, the admitted 8,640-row catalog, invalid timestamps and values, and the row bound. The mission report records command results and remaining browser-verification limits.
