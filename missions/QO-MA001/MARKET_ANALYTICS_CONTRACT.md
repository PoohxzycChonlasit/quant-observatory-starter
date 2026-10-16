# QO-MA001 — historical market analytics contract

## Scope and source gate

Contract version: `qo.market-analytics.v1`.

This contract derives market statistics only from the already admitted Observatory-local `qo.public-market-candles.v1` sample. It does not read a trading-engine repository, fetch data, access a registry or protected outcome, start a collector, or populate Replay V1. The source candle objects remain unchanged; analytics are returned in separate records.

The accepted source is Binance USD-M Futures `BTCUSDT`, five-minute candles for `2026-10-01 UTC`, with 288 complete rows. The retained raw ZIP SHA-256 is `10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e` and matches the retained publisher `.CHECKSUM`; the normalized candle digest pinned by PD001 is `e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb`. The exact source contract, archive/CSV evidence, source timestamp semantics, terms, and PD001 limitations remain in `missions/QO-PD001/`.

Analytics are calculated only after `resolvePublicMarketReadState` verifies the existing fixed source contract and normalized-row digest. Missing or malformed source data keeps the existing `UNKNOWN` or `ERROR` read state and withholds the workspace metrics. Source availability describes this fixed historical artifact only; it is not source freshness or engine runtime.

## Metric definitions

Let `O[t], H[t], L[t], C[t], V[t]` be one verified source candle's open, high, low, close, and base-asset volume. The source interval is five minutes. All values use JavaScript binary64 arithmetic; calculations retain full available precision and round only in the UI.

| Metric | Definition | Units and first available point |
|---|---|---|
| Close-to-close change | `C[t] - C[t-1]` for adjacent contiguous five-minute candles | USDT; requires the current and preceding contiguous candle |
| One-bar price return | `C[t] / C[t-1] - 1` for adjacent contiguous five-minute candles | Fraction internally, displayed as percent; requires two contiguous candles |
| SMA 10 / SMA 20 | Arithmetic mean of the current close and preceding 9 / 19 contiguous closes | USDT; first value at the 10th / 20th candle of a contiguous segment |
| EMA 10 / EMA 20 | Seed with the matching period SMA. Thereafter `EMA[t] = alpha*C[t] + (1-alpha)*EMA[t-1]`, where `alpha = 2/(period+1)` | USDT; first value at the period-length seed candle |
| Rolling realized volatility 20 | `sqrt(sum(r[i]^2))` over the latest 20 contiguous close-to-close log returns, `r[i] = ln(C[i]) - ln(C[i-1])` | Fraction internally, displayed as percent; requires 20 returns across 21 contiguous candles; not annualized |
| Candle range | `H[t] - L[t]` | USDT; available for each valid source candle |
| Candle range percent | `100 * (H[t] - L[t]) / O[t]` | Percent of source open; available for each valid source candle |
| Base volume | `V[t]`, unchanged from the source `volume` field | BTC; available for each valid source candle, including a true zero |
| Rolling average volume 20 | Arithmetic mean of current and preceding 19 contiguous source volumes | BTC; first value at the 20th candle of a contiguous segment |

No annualization factor is defined or applied. The log-return difference-of-logs form avoids overflowing an intermediate close-price ratio. Realized volatility is the square root of summed squared log returns, not a sample standard deviation and not a de-meaned statistic.

## Warm-up, gaps, and invalid inputs

- A metric without enough required history is `null`; it is never replaced with zero. The UI displays `INSUFFICIENT HISTORY` and the available contiguous-bar count.
- A missing five-minute interval starts a new contiguous segment. The close-to-close return at the first candle after the gap is `null`; SMA, EMA, volatility, and average-volume history reset and warm up again. No missing candles are synthesized or interpolated.
- A valid source zero volume remains zero. Prices and denominators must be finite and positive under the PD001 candle contract. Non-finite OHLCV, non-positive prices, negative volume, invalid OHLC relationships, unaligned timestamps, duplicate timestamps, and out-of-order timestamps fail closed.
- Inputs are bounded to 2,000 rows, matching the public market contract limit. The analytics function does not claim to verify source provenance; the caller must first pass the PD001 read-state gate.

## Cursor causality and product separation

The explorer calls `createPublicMarketFrame` first and passes only `visible_candles` (the prefix ending at the selected cursor) into the calculator. The chart overlays, volume bars, selected metric values, and selected-candle inspector all use that same prefix. No calculation reads a candle after the cursor. Derived records do not modify the source candle JSON or its pinned digest.

These metrics describe historical market prices and base volume. They are not bot strategy outputs, backtest or Replay results, realized trading returns, paper performance, live signals, research gate evidence, orders, fills, or PnL. Engine analytics in `docs/PROJECT_STATUS.md` remain `UNKNOWN`; QO-M060 remains `PARTIAL` and the production Replay V1 allowlists remain empty.

## Sample and license limits

The one-day sample is suitable for deterministic UI and calculation inspection only. It cannot support claims about long-term performance, profitability, statistical robustness, or market regimes. The source's published CC BY-NC-SA 4.0 terms require attribution and noncommercial use for this local research use; public redistribution or commercial release is outside this mission.

Changing a formula, seed, return convention, window, gap rule, unit, or source gate requires a new contract version and corresponding verification evidence.
