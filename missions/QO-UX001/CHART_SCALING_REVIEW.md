# QO-UX001 — Chart scaling review

## Explore viewport

Explore selects one admitted UTC date and defaults to all 288 five-minute source-time slots. The zoom controls select 288, 144, or 72 slots. The pan slider moves the smaller viewport within the same 288-slot day. The first and last source-time boundaries stay fixed to their slots; missing timestamps remain empty and do not shift later candles.

## Replay viewport

Replay receives the source prefix through the cursor. `selectMarketChartWindow` shows at most 288 five-minute slots ending at the cursor. A prefix shorter than 288 slots uses its actual elapsed time span, so one candle fills the available horizontal plot area without future whitespace. Longer prefixes scroll through the most recent 288 source-time slots. Missing intervals preserve blank horizontal positions. Cross-midnight windows use UTC date and time labels.

## Price domain and clipping

The visible candle lows/highs and enabled overlay values define the source domain. Plot padding is:

```text
max(8% of (high − low), 0.05% of max(|low|, |high|, 1))
```

The padded finite range is checked before mapping to SVG coordinates. Flat and zero-price ranges receive a finite nonzero domain. An invalid or numerically overflowing range raises a chart-model error rather than returning invalid coordinates. Wick endpoints use the original source high and low; OHLC values are not altered.

## Axes and volume

- Five price grid levels use the padded price domain and fixed-point USDT labels.
- UTC time ticks are derived only from visible source-time slots and never extend past the Replay cursor.
- The candlestick and volume SVGs share the same 76px desktop / 62px narrow-screen axis column, plot margins, source-time window, and slot-center calculations.
- Base volume is shown in BTC. The visual denominator falls back internally to 1 only when all displayed volumes are zero; the axis continues to report the actual maximum of `0`, so no positive observation is fabricated.
- The chart is capped at 288 source-time slots, limiting candle SVG elements in either mode.

## Edge-case evidence

`tests/market-chart-model.test.mjs` covers wide and flat price ranges, zero volume, visible highs/lows, 1/2/4× Explore windows, pan bounds, gaps, first and final Replay prefixes, midnight tick labels, and Replay's rolling 288-slot bound. Existing contract and analytics tests cover malformed source rows, changed digest, source gaps, day boundaries, and causal calculations. Browser layout and actual visual clipping remain unverified.
