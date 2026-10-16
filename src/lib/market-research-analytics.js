import { calculateMarketAnalytics, MARKET_ANALYTICS_PERIODS } from "./market-analytics.js";

export const MARKET_RESEARCH_ANALYTICS_VERSION = "qo.market-research-analytics.v1";

export const MARKET_RESEARCH_ANALYTICS_LIMITS = Object.freeze({
  intervalMs: MARKET_ANALYTICS_PERIODS.intervalMs,
  maxCandles: MARKET_ANALYTICS_PERIODS.maxRows,
  realizedVolatilityReturnWindows: Object.freeze([20, 60, 288]),
  rollingVolumeCandleWindows: Object.freeze([20, 60]),
  rollingDrawdownCandleWindow: 288,
  timeframeIntervalsMs: Object.freeze([900_000, 3_600_000]),
  timezone: "UTC",
});

const INTERVAL_MS = MARKET_RESEARCH_ANALYTICS_LIMITS.intervalMs;

/** @typedef {{source_open_time_ms:number,open:number,high:number,low:number,close:number,volume:number}} ResearchCandle */

export class MarketResearchAnalyticsError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "MarketResearchAnalyticsError";
    this.code = code;
  }
}

/** @param {number[]} values */
function moments(values) {
  if (values.length === 0) return { count: 0, mean: null, standard_deviation: null };
  let count = 0;
  let mean = 0;
  let squaredDeltaTotal = 0;
  for (const value of values) {
    count += 1;
    const delta = value - mean;
    mean += delta / count;
    squaredDeltaTotal += delta * (value - mean);
  }
  const variance = Math.max(0, squaredDeltaTotal / count);
  const standardDeviation = Math.sqrt(variance);
  if (![mean, variance, standardDeviation].every(Number.isFinite)) {
    throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_NUMERIC_RANGE_INVALID");
  }
  return { count, mean, standard_deviation: standardDeviation };
}

/** @param {number[]} values @param {number} probability */
function quantile(values, probability) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const index = (sorted.length - 1) * probability;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const low = sorted[lower];
  const high = sorted[upper];
  if (low === undefined || high === undefined) return null;
  return low + ((high - low) * (index - lower));
}

/** @param {number[]} values */
function distribution(values) {
  if (values.length === 0) {
    return { count: 0, mean: null, standard_deviation: null, minimum: null, p05: null, median: null, p95: null, maximum: null };
  }
  if (values.some((value) => !Number.isFinite(value))) {
    throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_NON_FINITE_INPUT");
  }
  const summary = moments(values);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const result = {
    ...summary,
    minimum,
    p05: quantile(values, 0.05),
    median: quantile(values, 0.5),
    p95: quantile(values, 0.95),
    maximum,
  };
  if (Object.values(result).some((value) => typeof value === "number" && !Number.isFinite(value))) {
    throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_RESULT_NON_FINITE");
  }
  return result;
}

/** @param {number[]} values */
function rootSumSquares(values) {
  let sum = 0;
  let compensation = 0;
  for (const value of values) {
    const term = value * value;
    const corrected = term - compensation;
    const next = sum + corrected;
    compensation = (next - sum) - corrected;
    sum = next;
  }
  const result = Math.sqrt(sum);
  if (!Number.isFinite(result)) throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_RESULT_NON_FINITE");
  return result;
}

/** @param {unknown} value */
function assertFiniteNumbers(value) {
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_RESULT_NON_FINITE");
  }
  if (Array.isArray(value)) {
    for (const entry of value) assertFiniteNumbers(entry);
  } else if (value !== null && typeof value === "object") {
    for (const entry of Object.values(value)) assertFiniteNumbers(entry);
  }
}

/** @param {number[]} closes */
function maximumPriceDrawdown(closes) {
  if (closes.length < MARKET_RESEARCH_ANALYTICS_LIMITS.rollingDrawdownCandleWindow) return null;
  let peak = closes[0];
  if (peak === undefined) return null;
  let maximumDrawdown = 0;
  for (const close of closes) {
    if (close > peak) peak = close;
    const drawdown = (close / peak) - 1;
    if (drawdown < maximumDrawdown) maximumDrawdown = drawdown;
  }
  if (!Number.isFinite(maximumDrawdown)) throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_RESULT_NON_FINITE");
  return maximumDrawdown;
}

/** @param {number[]} values @param {number} window */
function trailingMoments(values, window) {
  if (values.length < window) return { mean: null, standard_deviation: null };
  const summary = moments(values.slice(-window));
  return { mean: summary.mean, standard_deviation: summary.standard_deviation };
}

/** @param {ResearchCandle[]} candles @param {number} intervalMs */
function aggregateTimeframe(candles, intervalMs) {
  const candlesPerBucket = intervalMs / INTERVAL_MS;
  /** @type {Map<number, ResearchCandle[]>} */
  const buckets = new Map();
  for (const candle of candles) {
    const bucketStart = Math.floor(candle.source_open_time_ms / intervalMs) * intervalMs;
    const bucket = buckets.get(bucketStart) ?? [];
    bucket.push(candle);
    buckets.set(bucketStart, bucket);
  }

  const bars = [];
  let incompleteBucketCount = 0;
  for (const [bucketStart, bucket] of buckets) {
    const complete = bucket.length === candlesPerBucket
      && bucket.every((candle, index) => candle.source_open_time_ms === bucketStart + index * INTERVAL_MS);
    if (!complete) {
      incompleteBucketCount += 1;
      continue;
    }
    const first = bucket[0];
    const last = bucket.at(-1);
    if (!first || !last) continue;
    const baseVolume = bucket.reduce((total, candle) => total + candle.volume, 0);
    if (!Number.isFinite(baseVolume)) throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_RESULT_NON_FINITE");
    bars.push({
      source_open_time_ms: bucketStart,
      start_utc: new Date(bucketStart).toISOString(),
      open: first.open,
      high: Math.max(...bucket.map((candle) => candle.high)),
      low: Math.min(...bucket.map((candle) => candle.low)),
      close: last.close,
      base_volume_btc: baseVolume,
      source_candle_count: bucket.length,
    });
  }
  const first = candles[0];
  const last = candles.at(-1);
  const expectedBucketCount = first && last
    ? Math.floor(last.source_open_time_ms / intervalMs) - Math.floor(first.source_open_time_ms / intervalMs) + 1
    : 0;
  const missingBucketCount = Math.max(0, expectedBucketCount - bars.length - incompleteBucketCount);
  return {
    interval_ms: intervalMs,
    expected_candles_per_bucket: candlesPerBucket,
    expected_bucket_count: expectedBucketCount,
    complete_bar_count: bars.length,
    incomplete_bucket_count: incompleteBucketCount,
    missing_bucket_count: missingBucketCount,
    bars,
  };
}

/** @param {ResearchCandle[]} candles @param {ReturnType<typeof calculateMarketAnalytics>} baseRows */
function aggregateDays(candles, baseRows) {
  /** @type {Map<string, {candles:ResearchCandle[],indices:number[]}>} */
  const groups = new Map();
  candles.forEach((candle, index) => {
    const day = new Date(candle.source_open_time_ms).toISOString().slice(0, 10);
    const group = groups.get(day) ?? { candles: [], indices: [] };
    group.candles.push(candle);
    group.indices.push(index);
    groups.set(day, group);
  });

  const days = [];
  for (const [dateUtc, group] of groups) {
    const first = group.candles[0];
    const last = group.candles.at(-1);
    if (!first || !last) continue;
    const expectedFirst = Date.parse(`${dateUtc}T00:00:00.000Z`);
    const complete = group.candles.length === 288
      && group.candles.every((candle, index) => candle.source_open_time_ms === expectedFirst + (index * INTERVAL_MS));
    const ranges = group.candles.map((candle) => candle.high - candle.low);
    const observedVolume = group.candles.reduce((total, candle) => total + candle.volume, 0);
    if (!Number.isFinite(observedVolume)) throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_RESULT_NON_FINITE");

    const previousDayLastIndex = (group.indices[0] ?? 0) - 1;
    const previousDayLast = previousDayLastIndex >= 0 ? candles[previousDayLastIndex] : undefined;
    const crossesMidnightContinuously = previousDayLast !== undefined
      && first.source_open_time_ms - previousDayLast.source_open_time_ms === INTERVAL_MS;
    const dayLogReturns = group.indices.slice(1).map((index) => baseRows[index]?.simple_return)
      .filter((value) => value !== null && value !== undefined);
    const withinDayReturnCount = dayLogReturns.length;
    const intradayVolatility = complete && withinDayReturnCount === 287
      ? rootSumSquares(group.indices.slice(1).map((index) => {
        const previousClose = candles[index - 1]?.close;
        const close = candles[index]?.close;
        if (previousClose === undefined || close === undefined) return 0;
        return Math.log(close) - Math.log(previousClose);
      })) : null;
    const intradayDrawdown = complete ? maximumPriceDrawdown(group.candles.map((candle) => candle.close)) : null;
    const dailyLogReturn = crossesMidnightContinuously && previousDayLast
      ? Math.log(last.close) - Math.log(previousDayLast.close) : null;
    const dailySimpleReturn = crossesMidnightContinuously && previousDayLast
      ? (last.close / previousDayLast.close) - 1 : null;
    const dayHigh = Math.max(...group.candles.map((candle) => candle.high));
    const dayLow = Math.min(...group.candles.map((candle) => candle.low));

    days.push({
      date_utc: dateUtc,
      source_start_utc: new Date(first.source_open_time_ms).toISOString(),
      source_end_utc_exclusive: new Date(last.source_open_time_ms + INTERVAL_MS).toISOString(),
      candle_count: group.candles.length,
      expected_candle_count: 288,
      complete,
      open: first.open,
      high: dayHigh,
      low: dayLow,
      close: last.close,
      price_range: dayHigh - dayLow,
      price_range_percent: ((dayHigh - dayLow) / first.open) * 100,
      base_volume_btc: observedVolume,
      close_to_close_return: dailySimpleReturn,
      close_to_close_log_return: dailyLogReturn,
      within_day_log_return_count: withinDayReturnCount,
      realized_volatility_5m: intradayVolatility,
      market_price_max_drawdown: intradayDrawdown,
      mean_5m_range: moments(ranges).mean,
    });
  }
  return days;
}

/** @param {ResearchCandle[]} candles @param {ReturnType<typeof calculateMarketAnalytics>} rows */
function aggregateUtcHours(candles, rows) {
  const hours = Array.from({ length: 24 }, (_, hour) => ({
    utc_hour: hour,
    observation_count: 0,
    returns: /** @type {number[]} */ ([]),
    absoluteReturns: /** @type {number[]} */ ([]),
    rangePercents: /** @type {number[]} */ ([]),
    volumes: /** @type {number[]} */ ([]),
  }));
  candles.forEach((candle, index) => {
    const hour = new Date(candle.source_open_time_ms).getUTCHours();
    const group = hours[hour];
    const row = rows[index];
    if (!group || !row) return;
    group.observation_count += 1;
    group.rangePercents.push(row.candle_range_percent);
    group.volumes.push(candle.volume);
    if (row.simple_return !== null) {
      const logReturn = Math.log(candle.close) - Math.log(candles[index - 1]?.close ?? candle.close);
      if (!Number.isFinite(logReturn)) throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_RESULT_NON_FINITE");
      group.returns.push(logReturn);
      group.absoluteReturns.push(Math.abs(logReturn));
    }
  });
  return hours.map((group) => ({
    utc_hour: group.utc_hour,
    observation_count: group.observation_count,
    return_observation_count: group.returns.length,
    mean_log_return: moments(group.returns).mean,
    mean_absolute_log_return: moments(group.absoluteReturns).mean,
    mean_5m_range_percent: moments(group.rangePercents).mean,
    mean_base_volume_btc: moments(group.volumes).mean,
  }));
}

/**
 * Descriptive, causal summaries over one validated BTCUSDT 5-minute prefix.
 * Rolling volatility is unannualized sqrt(sum(log_return²)); price drawdown
 * is a market-price close drawdown from a trailing close peak, never portfolio drawdown.
 *
 * @param {ResearchCandle[]} candles
 */
export function calculateMarketResearchAnalytics(candles) {
  const baseRows = calculateMarketAnalytics(candles);
  const rows = [];
  /** @type {number[]} */
  let segmentCloses = [];
  /** @type {number[]} */
  let segmentReturns = [];
  /** @type {number[]} */
  let segmentVolumes = [];
  /** @type {number[]} */
  let segmentRollingVolatility288 = [];
  let missingIntervalCount = 0;
  let timestampGapCount = 0;

  for (let index = 0; index < candles.length; index += 1) {
    const candle = candles[index];
    const previous = index > 0 ? candles[index - 1] : undefined;
    const base = baseRows[index];
    if (!candle || !base) throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_INPUT_INVALID");
    const elapsed = previous ? candle.source_open_time_ms - previous.source_open_time_ms : null;
    if (elapsed !== null && elapsed % INTERVAL_MS !== 0) {
      throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_TIMESTAMP_INTERVAL_INVALID");
    }
    const contiguous = elapsed === INTERVAL_MS;
    const gapBefore = previous !== undefined && !contiguous;
    if (gapBefore) {
      timestampGapCount += 1;
      missingIntervalCount += Math.max(0, (elapsed ?? INTERVAL_MS) / INTERVAL_MS - 1);
      segmentCloses = [];
      segmentReturns = [];
      segmentVolumes = [];
      segmentRollingVolatility288 = [];
    }

    segmentCloses.push(candle.close);
    segmentVolumes.push(candle.volume);
    let logReturn = null;
    if (contiguous && previous) {
      logReturn = Math.log(candle.close) - Math.log(previous.close);
      segmentReturns.push(logReturn);
      if (!Number.isFinite(logReturn)) throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_RESULT_NON_FINITE");
    }

    const rollingVolatility = /** @param {number} window */ (window) => (
      segmentReturns.length >= window ? rootSumSquares(segmentReturns.slice(-window)) : null
    );
    const rollingVolume20 = trailingMoments(segmentVolumes, 20);
    const rollingVolume60 = trailingMoments(segmentVolumes, 60);
    const realizedVolatility288 = rollingVolatility(288);
    const priorVolatilityWindow = segmentRollingVolatility288.slice(-288);
    const priorVolatilityMedian = priorVolatilityWindow.length === 288 ? quantile(priorVolatilityWindow, 0.5) : null;
    const volatilityRegime = priorVolatilityMedian === null || realizedVolatility288 === null
      ? "INSUFFICIENT_HISTORY"
      : realizedVolatility288 > priorVolatilityMedian ? "ABOVE_PRIOR_MEDIAN" : "AT_OR_BELOW_PRIOR_MEDIAN";
    const priceLocation = base.sma_20 === null
      ? "INSUFFICIENT_HISTORY"
      : candle.close > base.sma_20 ? "ABOVE_SMA_20" : "AT_OR_BELOW_SMA_20";
    rows.push({
      source_open_time_ms: candle.source_open_time_ms,
      log_return: logReturn,
      simple_return: base.simple_return,
      realized_volatility_20: rollingVolatility(20),
      realized_volatility_60: rollingVolatility(60),
      realized_volatility_288: realizedVolatility288,
      market_price_max_drawdown_288: maximumPriceDrawdown(segmentCloses.slice(-288)),
      rolling_volume_mean_20: rollingVolume20.mean,
      rolling_volume_standard_deviation_20: rollingVolume20.standard_deviation,
      rolling_volume_mean_60: rollingVolume60.mean,
      rolling_volume_standard_deviation_60: rollingVolume60.standard_deviation,
      gap_before: gapBefore,
      contiguous_candle_count: segmentCloses.length,
      descriptive_regime: {
        volatility_vs_prior_median_288: volatilityRegime,
        prior_median_realized_volatility_288: priorVolatilityMedian,
        price_location_vs_sma_20: priceLocation,
      },
    });
    if (Object.values(rows.at(-1) ?? {}).some((value) => typeof value === "number" && !Number.isFinite(value))) {
      throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_RESULT_NON_FINITE");
    }
    if (realizedVolatility288 !== null) segmentRollingVolatility288.push(realizedVolatility288);
  }

  const daily = aggregateDays(candles, baseRows);
  const utcHours = aggregateUtcHours(candles, baseRows);
  const returns = rows.map((row) => row.log_return).filter((value) => value !== null);
  const realizedVolatility20 = rows.map((row) => row.realized_volatility_20).filter((value) => value !== null);
  const volume = candles.map((candle) => candle.volume);
  const priceLow = Math.min(...candles.map((candle) => candle.low));
  const priceHigh = Math.max(...candles.map((candle) => candle.high));
  const first = candles[0];
  const last = candles.at(-1);
  if (!first || !last) throw new MarketResearchAnalyticsError("MARKET_RESEARCH_ANALYTICS_INPUT_INVALID");

  const result = {
    schema_version: MARKET_RESEARCH_ANALYTICS_VERSION,
    timezone: "UTC",
    interval_ms: INTERVAL_MS,
    source_observation_count: candles.length,
    source_start_utc: new Date(first.source_open_time_ms).toISOString(),
    source_end_utc_exclusive: new Date(last.source_open_time_ms + INTERVAL_MS).toISOString(),
    missing_interval_count: missingIntervalCount,
    timestamp_gap_count: timestampGapCount,
    rows,
    summary: {
      price_range: { low: priceLow, high: priceHigh, absolute: priceHigh - priceLow, percent_of_low: ((priceHigh - priceLow) / priceLow) * 100 },
      log_return_distribution: distribution(returns),
      realized_volatility_20_distribution: distribution(realizedVolatility20),
      base_volume_btc_distribution: distribution(volume),
      latest: rows.at(-1),
    },
    daily,
    utc_hour_profile: utcHours,
    timeframes: {
      m15: aggregateTimeframe(candles, 900_000),
      h1: aggregateTimeframe(candles, 3_600_000),
    },
  };
  assertFiniteNumbers(result);
  return result;
}
