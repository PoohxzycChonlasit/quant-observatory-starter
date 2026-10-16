export const MARKET_ANALYTICS_VERSION = "qo.market-analytics.v1";

export const MARKET_ANALYTICS_PERIODS = Object.freeze({
  sma10: 10,
  sma20: 20,
  ema10: 10,
  ema20: 20,
  realizedVolatilityReturns: 20,
  averageVolume: 20,
  intervalMs: 300_000,
  maxRows: 2_000,
});

const MAX_ROWS = MARKET_ANALYTICS_PERIODS.maxRows;
const INTERVAL_MS = MARKET_ANALYTICS_PERIODS.intervalMs;

/** @typedef {{source_open_time_ms: number, open: number, high: number, low: number, close: number, volume: number}} MarketCandle */
/** @typedef {{source_open_time_ms: number, close_to_close_change: number | null, simple_return: number | null, sma_10: number | null, sma_20: number | null, ema_10: number | null, ema_20: number | null, realized_volatility_20: number | null, candle_range: number, candle_range_percent: number, base_volume: number, average_base_volume_20: number | null, contiguous_candle_count: number, gap_before: boolean}} MarketAnalyticsRow */

export class MarketAnalyticsError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "MarketAnalyticsError";
    this.code = code;
  }
}

/** @param {number[]} values @returns {number} */
function mean(values) {
  return values.reduce((sum, value) => sum + value / values.length, 0);
}

/** @param {MarketCandle} candle @param {MarketCandle | null} previousCandle */
function validateCandle(candle, previousCandle) {
  if (candle === null || typeof candle !== "object" || Array.isArray(candle)) {
    throw new MarketAnalyticsError("MARKET_ANALYTICS_CANDLE_INVALID");
  }
  if (!Number.isSafeInteger(candle.source_open_time_ms)
    || candle.source_open_time_ms % INTERVAL_MS !== 0) {
    throw new MarketAnalyticsError("MARKET_ANALYTICS_TIMESTAMP_INVALID");
  }
  if (previousCandle && candle.source_open_time_ms <= previousCandle.source_open_time_ms) {
    throw new MarketAnalyticsError("MARKET_ANALYTICS_TIMESTAMP_ORDER_INVALID");
  }
  if (![candle.open, candle.high, candle.low, candle.close].every((value) => Number.isFinite(value) && value > 0)
    || !Number.isFinite(candle.volume) || candle.volume < 0
    || candle.high < Math.max(candle.open, candle.close)
    || candle.low > Math.min(candle.open, candle.close)
    || candle.high < candle.low) {
    throw new MarketAnalyticsError("MARKET_ANALYTICS_CANDLE_VALUE_INVALID");
  }
}

/** @param {number[]} closes @param {number | null} previousEma @param {number} period @returns {number | null} */
function emaValue(closes, previousEma, period) {
  if (closes.length < period) return null;
  if (closes.length === period) return mean(closes.slice(-period));
  const latestClose = closes.at(-1);
  if (previousEma === null || latestClose === undefined) {
    throw new MarketAnalyticsError("MARKET_ANALYTICS_EMA_STATE_INVALID");
  }
  const alpha = 2 / (period + 1);
  return alpha * latestClose + (1 - alpha) * previousEma;
}

/**
 * Derive deterministic historical market metrics from a source-candle prefix.
 * Missing five-minute intervals reset rolling history; no candle is synthesized.
 * @param {MarketCandle[]} candles
 * @returns {MarketAnalyticsRow[]}
 */
export function calculateMarketAnalytics(candles) {
  if (!Array.isArray(candles) || candles.length === 0 || candles.length > MAX_ROWS) {
    throw new MarketAnalyticsError("MARKET_ANALYTICS_INPUT_LIMIT_INVALID");
  }

  const results = [];
  let segmentCloses = [];
  let segmentVolumes = [];
  let segmentLogReturns = [];
  let ema10 = null;
  let ema20 = null;

  for (let index = 0; index < candles.length; index += 1) {
    const candle = candles[index];
    const previousCandle = index === 0 ? null : candles[index - 1];
    validateCandle(candle, previousCandle);

    const contiguous = previousCandle !== null
      && candle.source_open_time_ms - previousCandle.source_open_time_ms === INTERVAL_MS;
    const gapBefore = previousCandle !== null && !contiguous;
    if (gapBefore) {
      segmentCloses = [];
      segmentVolumes = [];
      segmentLogReturns = [];
      ema10 = null;
      ema20 = null;
    }

    segmentCloses.push(candle.close);
    segmentVolumes.push(candle.volume);

    const closeToCloseChange = contiguous ? candle.close - previousCandle.close : null;
    const simpleReturn = contiguous ? (candle.close / previousCandle.close) - 1 : null;
    if (contiguous) {
      segmentLogReturns.push(Math.log(candle.close) - Math.log(previousCandle.close));
      if (segmentLogReturns.length > MARKET_ANALYTICS_PERIODS.realizedVolatilityReturns) {
        segmentLogReturns.shift();
      }
    }

    const sma10 = segmentCloses.length >= MARKET_ANALYTICS_PERIODS.sma10
      ? mean(segmentCloses.slice(-MARKET_ANALYTICS_PERIODS.sma10)) : null;
    const sma20 = segmentCloses.length >= MARKET_ANALYTICS_PERIODS.sma20
      ? mean(segmentCloses.slice(-MARKET_ANALYTICS_PERIODS.sma20)) : null;
    ema10 = emaValue(segmentCloses, ema10, MARKET_ANALYTICS_PERIODS.ema10);
    ema20 = emaValue(segmentCloses, ema20, MARKET_ANALYTICS_PERIODS.ema20);

    const realizedVolatility20 = segmentLogReturns.length === MARKET_ANALYTICS_PERIODS.realizedVolatilityReturns
      ? Math.sqrt(segmentLogReturns.reduce((sum, value) => sum + value ** 2, 0)) : null;
    const averageVolume20 = segmentVolumes.length >= MARKET_ANALYTICS_PERIODS.averageVolume
      ? mean(segmentVolumes.slice(-MARKET_ANALYTICS_PERIODS.averageVolume)) : null;

    const result = {
      source_open_time_ms: candle.source_open_time_ms,
      close_to_close_change: closeToCloseChange,
      simple_return: simpleReturn,
      sma_10: sma10,
      sma_20: sma20,
      ema_10: ema10,
      ema_20: ema20,
      realized_volatility_20: realizedVolatility20,
      candle_range: candle.high - candle.low,
      candle_range_percent: ((candle.high - candle.low) / candle.open) * 100,
      base_volume: candle.volume,
      average_base_volume_20: averageVolume20,
      contiguous_candle_count: segmentCloses.length,
      gap_before: gapBefore,
    };
    if (Object.values(result).some((value) => typeof value === "number" && !Number.isFinite(value))) {
      throw new MarketAnalyticsError("MARKET_ANALYTICS_RESULT_NON_FINITE");
    }
    results.push(result);
  }

  return results;
}
