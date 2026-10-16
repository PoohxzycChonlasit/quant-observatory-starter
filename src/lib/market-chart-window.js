export const MARKET_CHART_WINDOW_ROWS = 288;

const INTERVAL_MS = 300_000;

export class MarketChartWindowError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "MarketChartWindowError";
    this.code = code;
  }
}

/** Keep a fixed, causal interval window for SVG drawing while analytics retain full prefix history. */
/** @template {{source_open_time_ms:number}} T @param {T[]} candles @param {number} cursorTimeMs @param {number} periodStartMs @returns {{candles:T[],start_time_ms:number,end_time_ms:number,slot_count:number}} */
export function selectMarketChartWindow(candles, cursorTimeMs, periodStartMs) {
  if (!Array.isArray(candles) || candles.length === 0
    || !Number.isSafeInteger(cursorTimeMs) || !Number.isSafeInteger(periodStartMs)
    || periodStartMs > cursorTimeMs || candles.length > 2_000) {
    throw new MarketChartWindowError("MARKET_CHART_WINDOW_INPUT_INVALID");
  }
  let previous = null;
  for (const candle of candles) {
    if (!Number.isSafeInteger(candle.source_open_time_ms)
      || candle.source_open_time_ms > cursorTimeMs
      || (previous !== null && candle.source_open_time_ms <= previous)) {
      throw new MarketChartWindowError("MARKET_CHART_WINDOW_CAUSALITY_INVALID");
    }
    previous = candle.source_open_time_ms;
  }
  const lastCandle = candles.at(-1);
  if (!lastCandle || lastCandle.source_open_time_ms !== cursorTimeMs) {
    throw new MarketChartWindowError("MARKET_CHART_WINDOW_CURSOR_MISMATCH");
  }
  const startTimeMs = Math.max(periodStartMs, cursorTimeMs - ((MARKET_CHART_WINDOW_ROWS - 1) * INTERVAL_MS));
  const slotCount = Math.floor((cursorTimeMs - startTimeMs) / INTERVAL_MS) + 1;
  const windowCandles = candles.filter((candle) => candle.source_open_time_ms >= startTimeMs);
  return { candles: windowCandles, start_time_ms: startTimeMs, end_time_ms: cursorTimeMs, slot_count: slotCount };
}

/** Place a candle at the center of its source-time slot, preserving blank intervals for missing data. */
/** @param {number} timestampMs @param {{start_time_ms: number, slot_count: number}} window @param {number} width */
export function marketChartCenterX(timestampMs, window, width) {
  if (!Number.isSafeInteger(timestampMs) || !window || !Number.isSafeInteger(window.start_time_ms)
    || !Number.isSafeInteger(window.slot_count) || window.slot_count < 1
    || !Number.isFinite(width) || width <= 0
    || timestampMs < window.start_time_ms
    || (timestampMs - window.start_time_ms) % INTERVAL_MS !== 0
    || (timestampMs - window.start_time_ms) / INTERVAL_MS >= window.slot_count) {
    throw new MarketChartWindowError("MARKET_CHART_COORDINATE_INVALID");
  }
  const slotIndex = (timestampMs - window.start_time_ms) / INTERVAL_MS;
  return ((slotIndex + 0.5) * width) / window.slot_count;
}

/** Place a vertical day or gap boundary at the left edge of a source-time slot. */
/** @param {number} timestampMs @param {{start_time_ms: number, slot_count: number}} window @param {number} width */
export function marketChartBoundaryX(timestampMs, window, width) {
  if (!Number.isSafeInteger(timestampMs) || !window || !Number.isSafeInteger(window.start_time_ms)
    || !Number.isSafeInteger(window.slot_count) || window.slot_count < 1
    || !Number.isFinite(width) || width <= 0
    || timestampMs < window.start_time_ms
    || (timestampMs - window.start_time_ms) % INTERVAL_MS !== 0
    || (timestampMs - window.start_time_ms) / INTERVAL_MS > window.slot_count) {
    throw new MarketChartWindowError("MARKET_CHART_COORDINATE_INVALID");
  }
  const slotBoundary = (timestampMs - window.start_time_ms) / INTERVAL_MS;
  return (slotBoundary * width) / window.slot_count;
}
