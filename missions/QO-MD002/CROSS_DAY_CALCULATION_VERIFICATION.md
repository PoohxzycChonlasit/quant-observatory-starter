# Cross-day calculation verification — QO-MD002

The existing `qo.market-analytics.v1` formulas and implementation are unchanged. The UI now supplies that calculator with the full source candle prefix through the selected cursor across all three days. Midnight is an ordinary five-minute transition; only a missing or noncontiguous interval resets the rolling state.

## Verified definitions

- Close-to-close change: current close minus previous contiguous close.
- Simple return: current close / previous contiguous close − 1.
- SMA 10/20: arithmetic mean of the current close and the prior 9/19 contiguous closes.
- EMA 10/20: SMA seed at the configured period, then `alpha = 2/(period + 1)`.
- RV20: square root of the sum of the latest 20 squared contiguous close-to-close log returns. It is not annualized.
- Candle range: high − low; range percent is 100 × range / open.
- Base volume is the source BTC volume. Average volume is the current candle plus the previous 19 contiguous candles.
- Warm-up fields remain unavailable (`null`). A five-minute gap resets returns and rolling calculations; no values are imputed.

## Regression tests

`tests/market-analytics.test.mjs` adds a fixture check on source rows 287 and 288 at 2026-10-01 00:00 UTC. It verifies the 300,000 ms continuity, no `gap_before`, close change and return, SMA10/20, recursive EMA10/20, 20-candle volume mean, and 20-return realized volatility from the actual verified dataset. A separate synthetic case omits the 00:00 candle and verifies that the 00:05 candle starts a new segment with unavailable return and rolling fields. A cursor case alters all later candles and verifies analytics through row 288 are unchanged.

`tests/public-market-multiday-contract.test.mjs` checks cursor positions 287, 288 and 863, the final-data state, invalid cursors, a maximum 288-slot chart, a missing timestamp leaving an empty chart slot, and absence of candles beyond the chart cursor.

The exact final suite totals and exit codes are recorded in [MISSION_REPORT.md](MISSION_REPORT.md) after closeout verification.
