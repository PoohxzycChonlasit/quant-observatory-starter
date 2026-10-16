import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { readPublicMarketCatalogAtRoot } from "../src/lib/public-market-catalog-adapter.js";
import { MarketAnalyticsError } from "../src/lib/market-analytics.js";
import {
  calculateMarketResearchAnalytics,
  MARKET_RESEARCH_ANALYTICS_LIMITS,
  MARKET_RESEARCH_ANALYTICS_VERSION,
  MarketResearchAnalyticsError,
} from "../src/lib/market-research-analytics.js";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const intervalMs = MARKET_RESEARCH_ANALYTICS_LIMITS.intervalMs;
const baseTime = Date.UTC(2026, 0, 1);

function candlesFromCloses(closes, { volumes = closes.map((_, index) => index + 1), start = baseTime } = {}) {
  return closes.map((close, index) => ({
    source_open_time_ms: start + (index * intervalMs),
    open: close,
    high: close + 1,
    low: close - 1,
    close,
    volume: volumes[index],
  }));
}

test("market analytics schema and explicit bounds are fixed", () => {
  assert.equal(MARKET_RESEARCH_ANALYTICS_VERSION, "qo.market-research-analytics.v1");
  assert.deepEqual(MARKET_RESEARCH_ANALYTICS_LIMITS.realizedVolatilityReturnWindows, [20, 60, 288]);
  assert.deepEqual(MARKET_RESEARCH_ANALYTICS_LIMITS.rollingVolumeCandleWindows, [20, 60]);
  assert.equal(MARKET_RESEARCH_ANALYTICS_LIMITS.rollingDrawdownCandleWindow, 288);
  assert.equal(MARKET_RESEARCH_ANALYTICS_LIMITS.maxCandles, 8_640);
  assert.equal(MARKET_RESEARCH_ANALYTICS_LIMITS.timezone, "UTC");
});

test("log returns and descriptive quantiles use exact close-to-close observations", () => {
  const candles = candlesFromCloses([100, 110, 99, 108.9]);
  const result = calculateMarketResearchAnalytics(candles);
  const expected = [Math.log(1.1), Math.log(0.9), Math.log(1.1)];

  assert.equal(result.rows[0].log_return, null);
  assert.ok(Math.abs((result.rows[1].log_return ?? 0) - expected[0]) < 1e-12);
  assert.equal(result.summary.log_return_distribution.count, 3);
  assert.ok(Math.abs((result.summary.log_return_distribution.median ?? 0) - expected[0]) < 1e-12);
  assert.equal(result.summary.price_range.low, 98);
  assert.equal(result.summary.price_range.high, 111);
});

test("rolling volatility and price drawdown wait for their documented initialization windows", () => {
  const closes = Array.from({ length: 300 }, (_, index) => index === 299 ? 90 : 100);
  const result = calculateMarketResearchAnalytics(candlesFromCloses(closes));

  assert.equal(result.rows[19].realized_volatility_20, null);
  assert.equal(result.rows[20].realized_volatility_20, 0);
  assert.equal(result.rows[59].realized_volatility_60, null);
  assert.equal(result.rows[60].realized_volatility_60, 0);
  assert.equal(result.rows[287].realized_volatility_288, null);
  assert.equal(result.rows[288].realized_volatility_288, 0);
  assert.equal(result.rows[286].market_price_max_drawdown_288, null);
  assert.equal(result.rows[287].market_price_max_drawdown_288, 0);
  assert.ok(Math.abs((result.rows[299].market_price_max_drawdown_288 ?? 0) - (-0.1)) < 1e-12);
});

test("rolling volume means and population standard deviation use trailing candles including current", () => {
  const volumes = Array.from({ length: 61 }, (_, index) => index);
  const result = calculateMarketResearchAnalytics(candlesFromCloses(Array.from({ length: 61 }, () => 100), { volumes }));
  const expectedStdDev20 = Math.sqrt((20 ** 2 - 1) / 12);

  assert.equal(result.rows[18].rolling_volume_mean_20, null);
  assert.equal(result.rows[19].rolling_volume_mean_20, 9.5);
  assert.ok(Math.abs((result.rows[19].rolling_volume_standard_deviation_20 ?? 0) - expectedStdDev20) < 1e-12);
  assert.equal(result.rows[58].rolling_volume_mean_60, null);
  assert.equal(result.rows[59].rolling_volume_mean_60, 29.5);
  assert.equal(result.rows[60].rolling_volume_mean_60, 30.5);
});

test("descriptive regime flags use only explicit causal thresholds", () => {
  const closes = Array.from({ length: 600 }, (_, index) => index === 576 ? 110 : 100);
  const result = calculateMarketResearchAnalytics(candlesFromCloses(closes));

  assert.equal(result.rows[19].descriptive_regime.price_location_vs_sma_20, "AT_OR_BELOW_SMA_20");
  assert.equal(result.rows[0].descriptive_regime.price_location_vs_sma_20, "INSUFFICIENT_HISTORY");
  assert.equal(result.rows[575].descriptive_regime.volatility_vs_prior_median_288, "INSUFFICIENT_HISTORY");
  assert.equal(result.rows[576].descriptive_regime.volatility_vs_prior_median_288, "ABOVE_PRIOR_MEDIAN");
  assert.equal(result.rows[576].descriptive_regime.prior_median_realized_volatility_288, 0);
  assert.equal(result.rows[576].descriptive_regime.price_location_vs_sma_20, "ABOVE_SMA_20");
});

test("gaps reset rolling analytics and incomplete days do not claim daily realized volatility", () => {
  const firstDayStart = Date.UTC(2026, 0, 1);
  const firstDay = candlesFromCloses(Array.from({ length: 288 }, () => 100), { start: firstDayStart });
  const secondDay = candlesFromCloses(Array.from({ length: 288 }, (_, index) => 100 + index), {
    start: firstDayStart + 86_400_000,
  }).filter((_, index) => index !== 10);
  const candles = [...firstDay, ...secondDay];
  const result = calculateMarketResearchAnalytics(candles);

  assert.equal(result.missing_interval_count, 1);
  assert.equal(result.timestamp_gap_count, 1);
  assert.equal(result.daily[0].complete, true);
  assert.equal(result.daily[0].within_day_log_return_count, 287);
  assert.notEqual(result.daily[0].realized_volatility_5m, null);
  assert.equal(result.daily[1].complete, false);
  assert.equal(result.daily[1].realized_volatility_5m, null);
  const afterGap = result.rows.findIndex((row) => row.gap_before);
  assert.ok(afterGap > 0);
  assert.equal(result.rows[afterGap].realized_volatility_20, null);
  assert.equal(result.rows[afterGap].rolling_volume_mean_20, null);
});

test("daily OHLCV and UTC hour profile use UTC source-open grouping", () => {
  const start = Date.UTC(2026, 0, 1);
  const candles = candlesFromCloses(Array.from({ length: 24 * 12 }, (_, index) => 100 + (index % 12)), { start });
  const result = calculateMarketResearchAnalytics(candles);

  assert.equal(result.daily.length, 1);
  assert.equal(result.daily[0].date_utc, "2026-01-01");
  assert.equal(result.daily[0].candle_count, 288);
  assert.equal(result.daily[0].complete, true);
  assert.equal(result.daily[0].open, candles[0].open);
  assert.equal(result.daily[0].close, candles.at(-1).close);
  assert.equal(result.utc_hour_profile.length, 24);
  assert.equal(result.utc_hour_profile[0].observation_count, 12);
  assert.equal(result.utc_hour_profile[23].observation_count, 12);
  assert.equal(result.utc_hour_profile[0].return_observation_count, 11);
});

test("15-minute and hourly summaries include only complete UTC-aligned buckets", () => {
  const candles = candlesFromCloses(Array.from({ length: 13 }, (_, index) => 100 + index));
  const result = calculateMarketResearchAnalytics(candles);

  assert.equal(result.timeframes.m15.complete_bar_count, 4);
  assert.equal(result.timeframes.m15.incomplete_bucket_count, 1);
  assert.equal(result.timeframes.h1.complete_bar_count, 1);
  assert.equal(result.timeframes.h1.incomplete_bucket_count, 1);
  assert.equal(result.timeframes.h1.missing_bucket_count, 0);
  assert.equal(result.timeframes.h1.bars[0].source_candle_count, 12);
  assert.equal(result.timeframes.h1.bars[0].base_volume_btc, 78);
});

test("missing full timeframe buckets are counted and never synthesized", () => {
  const candles = candlesFromCloses(Array.from({ length: 36 }, (_, index) => 100 + index))
    .filter((_, index) => index < 12 || index >= 24);
  const result = calculateMarketResearchAnalytics(candles);

  assert.equal(result.timeframes.h1.expected_bucket_count, 3);
  assert.equal(result.timeframes.h1.complete_bar_count, 2);
  assert.equal(result.timeframes.h1.missing_bucket_count, 1);
  assert.equal(result.timeframes.h1.incomplete_bucket_count, 0);
  assert.equal(result.timeframes.m15.missing_bucket_count, 4);
});

test("late row metrics are causal, and a prefix excludes later candles from summaries", () => {
  const candles = candlesFromCloses(Array.from({ length: 350 }, (_, index) => 100 + ((index % 17) * 0.25)));
  const full = calculateMarketResearchAnalytics(candles);
  const cursor = 321;
  const prefix = calculateMarketResearchAnalytics(candles.slice(0, cursor + 1));
  const changedFuture = candles.map((candle, index) => index > cursor
    ? { ...candle, close: candle.close * 1.1, high: candle.high * 1.1, volume: candle.volume * 4 }
    : candle);
  const mutated = calculateMarketResearchAnalytics(changedFuture);

  assert.deepEqual(full.rows.slice(0, cursor + 1), prefix.rows);
  assert.deepEqual(mutated.rows.slice(0, cursor + 1), prefix.rows);
  assert.equal(prefix.source_observation_count, cursor + 1);
  assert.notEqual(prefix.source_end_utc_exclusive, full.source_end_utc_exclusive);
});

test("catalog-wide analytics yields 30 daily bars, complete 15m/1h bars, and UTC hour counts", async () => {
  const workspace = await readPublicMarketCatalogAtRoot(repositoryRoot);
  const result = calculateMarketResearchAnalytics(workspace.candles);

  assert.equal(result.source_observation_count, 8_640);
  assert.equal(result.daily.length, 30);
  assert.ok(result.daily.every((day) => day.complete));
  assert.equal(result.timeframes.m15.complete_bar_count, 2_880);
  assert.equal(result.timeframes.m15.incomplete_bucket_count, 0);
  assert.equal(result.timeframes.m15.missing_bucket_count, 0);
  assert.equal(result.timeframes.h1.complete_bar_count, 720);
  assert.equal(result.timeframes.h1.incomplete_bucket_count, 0);
  assert.equal(result.timeframes.h1.missing_bucket_count, 0);
  assert.ok(result.utc_hour_profile.every((hour) => hour.observation_count === 360));
  assert.equal(result.missing_interval_count, 0);
  assert.ok(result.summary.latest.market_price_max_drawdown_288 !== null);
});

test("non-aligned gaps, non-finite inputs, and over-limit datasets fail closed", () => {
  const unaligned = candlesFromCloses([100, 101]);
  unaligned[1].source_open_time_ms += 60_000;
  assert.throws(() => calculateMarketResearchAnalytics(unaligned), (error) => (
    error instanceof MarketAnalyticsError && error.code === "MARKET_ANALYTICS_TIMESTAMP_INVALID"
  ));

  const oversized = candlesFromCloses(Array.from({ length: 8_641 }, () => 100));
  assert.throws(() => calculateMarketResearchAnalytics(oversized), (error) => (
    error instanceof MarketAnalyticsError && error.code === "MARKET_ANALYTICS_INPUT_LIMIT_INVALID"
  ));

  const excessiveVolume = candlesFromCloses([100, 101], { volumes: [1e308, 1e308] });
  assert.throws(() => calculateMarketResearchAnalytics(excessiveVolume), (error) => (
    error instanceof MarketResearchAnalyticsError && error.code === "MARKET_RESEARCH_ANALYTICS_RESULT_NON_FINITE"
  ));

  const extremeGap = [
    { source_open_time_ms: baseTime, open: 1e-308, high: 1e-308, low: 1e-308, close: 1e-308, volume: 0 },
    { source_open_time_ms: baseTime + (2 * intervalMs), open: 1e308, high: 1e308, low: 1e308, close: 1e308, volume: 0 },
  ];
  assert.throws(() => calculateMarketResearchAnalytics(extremeGap), (error) => (
    error instanceof MarketResearchAnalyticsError && error.code === "MARKET_RESEARCH_ANALYTICS_RESULT_NON_FINITE"
  ));
});
