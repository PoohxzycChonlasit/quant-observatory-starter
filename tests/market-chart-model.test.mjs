import assert from "node:assert/strict";
import test from "node:test";
import dataset from "../src/data/public-market/btcusdt-5m-2026-09-30--2026-10-02.json" with { type: "json" };
import {
  MARKET_CANDLE_INTERVAL_MS,
  MarketChartModelError,
  advanceMarketReplayCursor,
  calculateMarketPriceDomain,
  createMarketTimeTicks,
  marketDateNavigationIndex,
  marketChartVolumeScaleMax,
  selectMarketAnalyticsInput,
  selectMarketExploreWindow,
  toggleMarketOverlayVisibility,
} from "../src/lib/market-chart-model.js";
import { calculateMarketAnalytics } from "../src/lib/market-analytics.js";
import { createPublicMarketMultidayFrame } from "../src/lib/public-market-multiday-contract.js";
import { marketChartCenterX, selectMarketChartWindow } from "../src/lib/market-chart-window.js";

function assertModelError(run, code) {
  assert.throws(run, (error) => error instanceof MarketChartModelError && error.code === code);
}

test("Explore defaults to a complete selected UTC day and keeps the entire day in source time", () => {
  const dayStart = Date.parse("2026-10-01T00:00:00.000Z");
  const dayCandles = dataset.candles.filter((candle) => candle.start_utc.startsWith("2026-10-01"));
  const window = selectMarketExploreWindow(dayCandles, dayStart);

  assert.equal(window.candles.length, 288);
  assert.equal(window.slot_count, 288);
  assert.equal(window.start_time_ms, dayStart);
  assert.equal(window.end_time_ms, dayStart + (287 * MARKET_CANDLE_INTERVAL_MS));
  assert.equal(window.max_offset_slots, 0);
  assert.equal(window.candles.at(-1).start_utc, "2026-10-01T23:55:00.000Z");
});

test("Explore zoom levels fit the selected date and pan within its UTC boundaries", () => {
  const dayStart = Date.parse("2026-10-01T00:00:00.000Z");
  const dayCandles = dataset.candles.filter((candle) => candle.start_utc.startsWith("2026-10-01"));
  const zoom2 = selectMarketExploreWindow(dayCandles, dayStart, 2, 100);
  const zoom4 = selectMarketExploreWindow(dayCandles, dayStart, 4, 216);

  assert.equal(zoom2.slot_count, 144);
  assert.equal(zoom2.start_slot, 100);
  assert.equal(zoom2.candles[0].source_open_time_ms, dayStart + (100 * MARKET_CANDLE_INTERVAL_MS));
  assert.equal(zoom2.max_offset_slots, 144);
  assert.equal(zoom4.slot_count, 72);
  assert.equal(zoom4.candles.at(-1).start_utc, "2026-10-01T23:55:00.000Z");
  assertModelError(() => selectMarketExploreWindow(dayCandles, dayStart, 2, 145), "MARKET_CHART_EXPLORE_OFFSET_INVALID");
  assertModelError(() => selectMarketExploreWindow(dayCandles, dayStart, 3, 0), "MARKET_CHART_EXPLORE_VIEW_INVALID");
});

test("Explore preserves missing source intervals as blank slots without synthesizing candles", () => {
  const dayStart = Date.parse("2026-10-01T00:00:00.000Z");
  const completeDay = dataset.candles.filter((candle) => candle.start_utc.startsWith("2026-10-01"));
  const missingIndex = 80;
  const incompleteDay = completeDay.filter((_, index) => index !== missingIndex);
  const window = selectMarketExploreWindow(incompleteDay, dayStart);
  const before = marketChartCenterX(incompleteDay[missingIndex - 1].source_open_time_ms, window, 946);
  const after = marketChartCenterX(incompleteDay[missingIndex].source_open_time_ms, window, 946);

  assert.equal(window.slot_count, 288);
  assert.equal(window.candles.length, 287);
  assert.ok(Math.abs((after - before) - ((2 * 946) / 288)) < 1e-12);
  assert.equal(window.candles.some((candle) => candle.source_open_time_ms === dayStart + (missingIndex * MARKET_CANDLE_INTERVAL_MS)), false);
});

test("Explore rejects invalid date windows, timestamps, and empty visible ranges", () => {
  const dayStart = Date.parse("2026-10-01T00:00:00.000Z");
  const dayCandles = dataset.candles.filter((candle) => candle.start_utc.startsWith("2026-10-01"));
  assertModelError(() => selectMarketExploreWindow([], dayStart), "MARKET_CHART_DAY_INPUT_INVALID");
  assertModelError(() => selectMarketExploreWindow(dayCandles, dayStart + 1), "MARKET_CHART_DAY_INPUT_INVALID");
  assertModelError(() => selectMarketExploreWindow([{ ...dayCandles[0], source_open_time_ms: dayStart + 1 }], dayStart), "MARKET_CHART_DAY_CANDLES_INVALID");
  assertModelError(() => selectMarketExploreWindow([dayCandles[0]], dayStart, 4, 216), "MARKET_CHART_EXPLORE_WINDOW_EMPTY");
});

test("date navigation clamps at the first and last admitted UTC dates", () => {
  assert.equal(marketDateNavigationIndex(0, -1, 3), 0);
  assert.equal(marketDateNavigationIndex(0, 1, 3), 1);
  assert.equal(marketDateNavigationIndex(2, 1, 3), 2);
  assert.equal(marketDateNavigationIndex(2, -1, 3), 1);
  assertModelError(() => marketDateNavigationIndex(3, 1, 3), "MARKET_DATE_NAVIGATION_INVALID");
});

test("indicator toggles change only the selected visibility and keep other overlays stable", () => {
  const initial = { sma10: false, sma20: true, ema10: false, ema20: true };
  const toggled = toggleMarketOverlayVisibility(initial, "sma10");
  assert.deepEqual(toggled, { sma10: true, sma20: true, ema10: false, ema20: true });
  assert.deepEqual(initial, { sma10: false, sma20: true, ema10: false, ema20: true });
  assertModelError(() => toggleMarketOverlayVisibility(initial, "futureMetric"), "MARKET_CHART_OVERLAY_KEY_INVALID");
});

test("Explore selected-candle analytics stay causal, and Replay receives only its cursor prefix", () => {
  const selectedIndex = 200;
  const exploreInput = selectMarketAnalyticsInput(dataset.candles, "explore", 0, 288);
  const replayInput = selectMarketAnalyticsInput(dataset.candles, "replay", selectedIndex, 288);
  const futureMutated = dataset.candles.map((candle, index) => index > selectedIndex
    ? { ...candle, close: candle.close * 2, high: candle.high * 2, volume: candle.volume * 5 }
    : candle);
  const exploreAnalytics = calculateMarketAnalytics(exploreInput);
  const baselineSelected = calculateMarketAnalytics(dataset.candles.slice(0, selectedIndex + 1)).at(-1);
  const changedSelected = calculateMarketAnalytics(futureMutated.slice(0, selectedIndex + 1)).at(-1);

  assert.equal(exploreInput.length, 288);
  assert.deepEqual(exploreAnalytics[selectedIndex], baselineSelected);
  assert.equal(replayInput.length, selectedIndex + 1);
  assert.equal(replayInput.at(-1).source_open_time_ms, dataset.candles[selectedIndex].source_open_time_ms);
  assert.deepEqual(changedSelected, baselineSelected);
  assert.throws(() => selectMarketAnalyticsInput(dataset.candles, "replay", 864, 288), /MARKET_CHART_ANALYTICS_CURSOR_INVALID/);
});

test("price domain retains visible extremes and includes enabled overlays with padding", () => {
  const domain = calculateMarketPriceDomain([
    { low: 0.00001, high: 2 },
    { low: 1, high: 1_000_000_000 },
  ], [500_000_000]);

  assert.equal(domain.data_min, 0.00001);
  assert.equal(domain.data_max, 1_000_000_000);
  assert.ok(domain.min < domain.data_min);
  assert.ok(domain.max > domain.data_max);
  assert.ok(domain.min < 500_000_000 && domain.max > 500_000_000);
});

test("flat and zero-price ranges receive a finite nonzero plotting domain", () => {
  for (const value of [0, 100]) {
    const domain = calculateMarketPriceDomain([{ low: value, high: value }]);
    assert.ok(Number.isFinite(domain.min));
    assert.ok(Number.isFinite(domain.max));
    assert.ok(domain.min < value);
    assert.ok(domain.max > value);
  }
});

test("invalid prices and numerically overflowing price ranges fail closed", () => {
  assertModelError(() => calculateMarketPriceDomain([]), "MARKET_CHART_PRICE_INPUT_INVALID");
  assertModelError(() => calculateMarketPriceDomain([{ low: 3, high: 2 }]), "MARKET_CHART_PRICE_INPUT_INVALID");
  assertModelError(() => calculateMarketPriceDomain([{ low: 1, high: 2 }], [Infinity]), "MARKET_CHART_PRICE_INPUT_INVALID");
  assertModelError(() => calculateMarketPriceDomain([{ low: -Number.MAX_VALUE, high: Number.MAX_VALUE }]), "MARKET_CHART_PRICE_RANGE_INVALID");
});

test("time ticks stay inside the visible prefix, including midnight transitions and one-candle views", () => {
  const midnightWindow = { start_time_ms: Date.parse("2026-10-01T23:50:00.000Z"), slot_count: 4 };
  const ticks = createMarketTimeTicks(midnightWindow);
  assert.equal(ticks.length, 4);
  assert.deepEqual(ticks.map((tick) => new Date(tick.timestamp_ms).toISOString()), [
    "2026-10-01T23:50:00.000Z",
    "2026-10-01T23:55:00.000Z",
    "2026-10-02T00:00:00.000Z",
    "2026-10-02T00:05:00.000Z",
  ]);
  assert.deepEqual(createMarketTimeTicks({ start_time_ms: midnightWindow.start_time_ms, slot_count: 1 }), [
    { slot_index: 0, timestamp_ms: midnightWindow.start_time_ms },
  ]);
  assert.throws(() => createMarketTimeTicks({ start_time_ms: 0, slot_count: 289 }), /MARKET_CHART_TIME_TICKS_INVALID/);
});

test("volume chart scaling handles zero volume without inventing a nonzero observation", () => {
  assert.equal(marketChartVolumeScaleMax([0, 0, 0]), 0);
  assert.equal(marketChartVolumeScaleMax([0, 2.5, 1]), 2.5);
  assert.throws(() => marketChartVolumeScaleMax([1, -1]), /MARKET_CHART_VOLUME_INPUT_INVALID/);
});

test("Replay chart windows fit short prefixes and bound long prefixes without future timestamps", () => {
  const shortFrame = createPublicMarketMultidayFrame(dataset.candles, 20);
  const shortWindow = selectMarketChartWindow(shortFrame.visible_candles, shortFrame.current_candle.source_open_time_ms, Date.parse(dataset.period.start_utc));
  assert.equal(shortWindow.slot_count, 21);
  assert.equal(shortWindow.candles.length, 21);
  assert.equal(shortWindow.end_time_ms, dataset.candles[20].source_open_time_ms);

  const midnightFrame = createPublicMarketMultidayFrame(dataset.candles, 288);
  const midnightWindow = selectMarketChartWindow(midnightFrame.visible_candles, midnightFrame.current_candle.source_open_time_ms, Date.parse(dataset.period.start_utc));
  assert.equal(midnightWindow.slot_count, 288);
  assert.equal(midnightWindow.candles.at(-1).start_utc, "2026-10-01T00:00:00.000Z");
  assert.ok(midnightWindow.candles.every((candle) => candle.source_open_time_ms <= midnightFrame.current_candle.source_open_time_ms));

  const lastFrame = createPublicMarketMultidayFrame(dataset.candles, 863);
  const lastWindow = selectMarketChartWindow(lastFrame.visible_candles, lastFrame.current_candle.source_open_time_ms, Date.parse(dataset.period.start_utc));
  assert.equal(lastWindow.slot_count, 288);
  assert.equal(lastWindow.candles.length, 288);
  assert.equal(lastWindow.candles.at(-1).source_open_time_ms, dataset.candles[863].source_open_time_ms);
  assert.ok(lastWindow.candles.every((candle) => candle.source_open_time_ms <= dataset.candles[863].source_open_time_ms));
});

test("Replay cursor advancement stops at the final candle and supports bounded step sizes", () => {
  assert.deepEqual(advanceMarketReplayCursor(0, 864), { cursor_index: 1, at_end: false });
  assert.deepEqual(advanceMarketReplayCursor(286, 864, 2), { cursor_index: 288, at_end: false });
  assert.deepEqual(advanceMarketReplayCursor(863, 864), { cursor_index: 863, at_end: true });
  assert.deepEqual(advanceMarketReplayCursor(0, 864, 1_000), { cursor_index: 863, at_end: true });
  assertModelError(() => advanceMarketReplayCursor(864, 864), "MARKET_REPLAY_CURSOR_INVALID");
});
