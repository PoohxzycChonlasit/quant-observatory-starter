import assert from "node:assert/strict";
import test from "node:test";
import candleDocument from "../src/data/public-market/btcusdt-5m-2026-10-01.json" with { type: "json" };
import { createPublicMarketFrame, validatePublicMarketDataset } from "../src/lib/public-market-contract.js";
import { calculateMarketAnalytics, MARKET_ANALYTICS_PERIODS, MARKET_ANALYTICS_VERSION, MarketAnalyticsError } from "../src/lib/market-analytics.js";

const intervalMs = MARKET_ANALYTICS_PERIODS.intervalMs;
const baseTime = Date.UTC(2026, 0, 1);

function candlesFromCloses(closes, { volumes = closes.map((_, index) => index + 1), gapAfterIndex = -1 } = {}) {
  return closes.map((close, index) => {
    const high = close + 1;
    const low = close - 1;
    const gapOffset = index > gapAfterIndex && gapAfterIndex >= 0 ? intervalMs : 0;
    return {
      source_open_time_ms: baseTime + (index * intervalMs) + gapOffset,
      open: close,
      high,
      low,
      close,
      volume: volumes[index],
    };
  });
}

function assertMarketAnalyticsError(action, code) {
  assert.throws(action, (error) => error instanceof MarketAnalyticsError && error.code === code);
}

test("version and configured windows are explicit and bounded", () => {
  assert.equal(MARKET_ANALYTICS_VERSION, "qo.market-analytics.v1");
  assert.deepEqual(MARKET_ANALYTICS_PERIODS, {
    sma10: 10,
    sma20: 20,
    ema10: 10,
    ema20: 20,
    realizedVolatilityReturns: 20,
    averageVolume: 20,
    intervalMs,
    maxRows: 2_000,
  });
});

test("close-to-close change, simple return, range, range percentage, and base volume are exact", () => {
  const candles = candlesFromCloses([100, 101], { volumes: [0, 2.5] });
  const result = calculateMarketAnalytics(candles);

  assert.equal(result[0].close_to_close_change, null);
  assert.equal(result[0].simple_return, null);
  assert.equal(result[1].close_to_close_change, 1);
  assert.equal(result[1].simple_return, (101 / 100) - 1);
  assert.equal(result[1].candle_range, 2);
  assert.equal(result[1].candle_range_percent, (2 / 101) * 100);
  assert.equal(result[0].base_volume, 0);
  assert.equal(result[1].base_volume, 2.5);
});

test("SMA and SMA-seeded EMA first become available at their documented periods", () => {
  const result = calculateMarketAnalytics(candlesFromCloses(Array.from({ length: 21 }, (_, index) => index + 10)));

  assert.equal(result[8].sma_10, null);
  assert.equal(result[9].sma_10, 14.5);
  assert.equal(result[8].ema_10, null);
  assert.equal(result[9].ema_10, 14.5);
  assert.ok(Math.abs(result[10].ema_10 - ((2 / 11) * 20 + (9 / 11) * 14.5)) < 1e-12);
  assert.equal(result[18].sma_20, null);
  assert.equal(result[19].sma_20, 19.5);
  assert.equal(result[19].ema_20, 19.5);
  assert.ok(Math.abs(result[20].ema_20 - ((2 / 21) * 30 + (19 / 21) * 19.5)) < 1e-12);
});

test("20-return realized volatility uses close-to-close log returns without annualization", () => {
  const step = 1.01;
  const closes = Array.from({ length: 21 }, (_, index) => 100 * (step ** index));
  const result = calculateMarketAnalytics(candlesFromCloses(closes));
  const expected = Math.sqrt(20) * Math.log(step);

  assert.equal(result[19].realized_volatility_20, null);
  assert.ok(Math.abs(result[20].realized_volatility_20 - expected) < 1e-12);
  assert.ok(Math.abs(result[20].realized_volatility_20 * 100 - (expected * 100)) < 1e-12);
});

test("20-candle average volume includes the current candle and zero volume remains valid", () => {
  const volumes = Array.from({ length: 21 }, (_, index) => index);
  const result = calculateMarketAnalytics(candlesFromCloses(Array.from({ length: 21 }, () => 100), { volumes }));

  assert.equal(result[0].average_base_volume_20, null);
  assert.ok(Math.abs(result[19].average_base_volume_20 - 9.5) < 1e-12);
  assert.ok(Math.abs(result[20].average_base_volume_20 - 10.5) < 1e-12);
  assert.equal(result[20].simple_return, 0);
  assert.equal(result[20].realized_volatility_20, 0);
});

test("missing intervals reset returns and rolling windows without creating candles", () => {
  const input = candlesFromCloses(Array.from({ length: 33 }, (_, index) => index + 50), { gapAfterIndex: 9 });
  const result = calculateMarketAnalytics(input);

  assert.equal(result.length, input.length);
  assert.equal(result[10].gap_before, true);
  assert.equal(result[10].contiguous_candle_count, 1);
  assert.equal(result[10].simple_return, null);
  assert.equal(result[10].sma_10, null);
  assert.equal(result[10].ema_10, null);
  assert.equal(result[10].average_base_volume_20, null);
  assert.equal(result[29].sma_20, 69.5);
  assert.equal(result[29].ema_20, 69.5);
  assert.equal(result[29].realized_volatility_20, null);
  assert.equal(result[29].average_base_volume_20, 20.5);
  assert.equal(result[30].sma_20, 70.5);
  assert.equal(result[30].average_base_volume_20, 21.5);
  assert.ok(result.every((row) => Number.isFinite(row.candle_range)));
});

test("invalid structure, timestamps, gaps in ordering, OHLC, and non-finite values fail closed", () => {
  assertMarketAnalyticsError(() => calculateMarketAnalytics([]), "MARKET_ANALYTICS_INPUT_LIMIT_INVALID");
  assertMarketAnalyticsError(() => calculateMarketAnalytics(null), "MARKET_ANALYTICS_INPUT_LIMIT_INVALID");

  const unaligned = candlesFromCloses([100]);
  unaligned[0].source_open_time_ms += 1;
  assertMarketAnalyticsError(() => calculateMarketAnalytics(unaligned), "MARKET_ANALYTICS_TIMESTAMP_INVALID");

  const ordered = candlesFromCloses([100, 101]);
  ordered[1].source_open_time_ms = ordered[0].source_open_time_ms;
  assertMarketAnalyticsError(() => calculateMarketAnalytics(ordered), "MARKET_ANALYTICS_TIMESTAMP_ORDER_INVALID");

  for (const value of [0, NaN, Infinity, -Infinity]) {
    const invalidClose = candlesFromCloses([100, 101]);
    invalidClose[1].close = value;
    assertMarketAnalyticsError(() => calculateMarketAnalytics(invalidClose), "MARKET_ANALYTICS_CANDLE_VALUE_INVALID");
  }

  const invalidVolume = candlesFromCloses([100]);
  invalidVolume[0].volume = NaN;
  assertMarketAnalyticsError(() => calculateMarketAnalytics(invalidVolume), "MARKET_ANALYTICS_CANDLE_VALUE_INVALID");

  const invalidRange = candlesFromCloses([100]);
  invalidRange[0].low = 101;
  assertMarketAnalyticsError(() => calculateMarketAnalytics(invalidRange), "MARKET_ANALYTICS_CANDLE_VALUE_INVALID");

  const overflowingRangePercent = candlesFromCloses([1e308]);
  overflowingRangePercent[0].open = 1e-308;
  overflowingRangePercent[0].low = 1e-308;
  assertMarketAnalyticsError(() => calculateMarketAnalytics(overflowingRangePercent), "MARKET_ANALYTICS_RESULT_NON_FINITE");
});

test("future candle mutations cannot affect calculations at an earlier cursor", () => {
  validatePublicMarketDataset(candleDocument);
  const cursorIndex = 47;
  const firstFrame = createPublicMarketFrame(candleDocument.candles, cursorIndex);
  const laterMutated = candleDocument.candles.map((candle, index) => index > cursorIndex
    ? { ...candle, close: candle.close * 1.25, high: candle.high * 1.25, volume: candle.volume * 3 }
    : candle);
  const mutatedFrame = createPublicMarketFrame(laterMutated, cursorIndex);
  const before = calculateMarketAnalytics(firstFrame.visible_candles);
  const after = calculateMarketAnalytics(mutatedFrame.visible_candles);

  assert.equal(before.length, cursorIndex + 1);
  assert.deepEqual(after, before);
  assert.equal(before.at(-1).source_open_time_ms, candleDocument.candles[cursorIndex].source_open_time_ms);
  assert.equal(Object.hasOwn(before.at(-1), "future_candles"), false);
});

test("advancing the playback cursor advances the selected analytics row", () => {
  const firstCursor = createPublicMarketFrame(candleDocument.candles, 20);
  const nextCursor = createPublicMarketFrame(candleDocument.candles, 21);
  const first = calculateMarketAnalytics(firstCursor.visible_candles);
  const next = calculateMarketAnalytics(nextCursor.visible_candles);

  assert.equal(first.length, 21);
  assert.equal(next.length, 22);
  assert.equal(first.at(-1).source_open_time_ms, candleDocument.candles[20].source_open_time_ms);
  assert.equal(next.at(-1).source_open_time_ms, candleDocument.candles[21].source_open_time_ms);
  assert.equal(next.at(-1).simple_return, candleDocument.candles[21].close / candleDocument.candles[20].close - 1);
  assert.notEqual(first.at(-1).source_open_time_ms, next.at(-1).source_open_time_ms);
});

test("the source market document is not mutated by analytics derivation", () => {
  const sourceClose = candleDocument.candles[0].close;
  const sourceVolume = candleDocument.candles[0].volume;
  calculateMarketAnalytics(candleDocument.candles.slice(0, 21));
  assert.equal(candleDocument.candles[0].close, sourceClose);
  assert.equal(candleDocument.candles[0].volume, sourceVolume);
  assert.equal(Object.hasOwn(candleDocument.candles[0], "sma_10"), false);
});
