import { MARKET_CHART_WINDOW_ROWS } from "./market-chart-window.js";

export const MARKET_CANDLE_INTERVAL_MS = 300_000;
export const MARKET_UTC_DAY_MS = 86_400_000;
export const MARKET_CANDLES_PER_DAY = MARKET_UTC_DAY_MS / MARKET_CANDLE_INTERVAL_MS;
export const MARKET_EXPLORE_ZOOM_LEVELS = Object.freeze([1, 2, 4]);
const MARKET_OVERLAY_KEYS = new Set(["sma10", "sma20", "ema10", "ema20"]);

export class MarketChartModelError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "MarketChartModelError";
    this.code = code;
  }
}

/** @param {unknown} candles @param {number} dayStartMs */
function validateDayCandles(candles, dayStartMs) {
  if (!Array.isArray(candles) || candles.length === 0 || candles.length > MARKET_CANDLES_PER_DAY
    || !Number.isSafeInteger(dayStartMs) || dayStartMs % MARKET_UTC_DAY_MS !== 0) {
    throw new MarketChartModelError("MARKET_CHART_DAY_INPUT_INVALID");
  }
  let previous = null;
  for (const candle of candles) {
    const timestamp = candle?.source_open_time_ms;
    if (!Number.isSafeInteger(timestamp) || timestamp < dayStartMs
      || timestamp >= dayStartMs + MARKET_UTC_DAY_MS
      || (timestamp - dayStartMs) % MARKET_CANDLE_INTERVAL_MS !== 0
      || (previous !== null && timestamp <= previous)) {
      throw new MarketChartModelError("MARKET_CHART_DAY_CANDLES_INVALID");
    }
    previous = timestamp;
  }
}

/**
 * Build a retrospective Explore viewport inside one UTC date. Source-time slots stay fixed,
 * including missing intervals, while zooming and panning only change the visible time range.
 * @template {{source_open_time_ms:number}} T
 * @param {T[]} candles
 * @param {number} dayStartMs UTC midnight for the selected date
 * @param {number} zoomFactor One of 1, 2, or 4
 * @param {number} offsetSlots First five-minute slot within the selected date
 * @returns {{candles:T[],start_time_ms:number,end_time_ms:number,slot_count:number,start_slot:number,total_slots:number,max_offset_slots:number}}
 */
export function selectMarketExploreWindow(candles, dayStartMs, zoomFactor = 1, offsetSlots = 0) {
  validateDayCandles(candles, dayStartMs);
  if (!MARKET_EXPLORE_ZOOM_LEVELS.includes(zoomFactor) || !Number.isSafeInteger(offsetSlots)) {
    throw new MarketChartModelError("MARKET_CHART_EXPLORE_VIEW_INVALID");
  }
  const slotCount = MARKET_CANDLES_PER_DAY / zoomFactor;
  const maxOffsetSlots = MARKET_CANDLES_PER_DAY - slotCount;
  if (offsetSlots < 0 || offsetSlots > maxOffsetSlots) {
    throw new MarketChartModelError("MARKET_CHART_EXPLORE_OFFSET_INVALID");
  }
  const startTimeMs = dayStartMs + (offsetSlots * MARKET_CANDLE_INTERVAL_MS);
  const endTimeMs = startTimeMs + (slotCount * MARKET_CANDLE_INTERVAL_MS);
  const visibleCandles = candles.filter((candle) => (
    candle.source_open_time_ms >= startTimeMs && candle.source_open_time_ms < endTimeMs
  ));
  if (visibleCandles.length === 0) throw new MarketChartModelError("MARKET_CHART_EXPLORE_WINDOW_EMPTY");
  return {
    candles: visibleCandles,
    start_time_ms: startTimeMs,
    end_time_ms: endTimeMs - MARKET_CANDLE_INTERVAL_MS,
    slot_count: slotCount,
    start_slot: offsetSlots,
    total_slots: MARKET_CANDLES_PER_DAY,
    max_offset_slots: maxOffsetSlots,
  };
}

/** @template {{low:number,high:number}} T @param {T[]} candles @param {number[]} overlayValues */
export function calculateMarketPriceDomain(candles, overlayValues = []) {
  if (!Array.isArray(candles) || candles.length === 0 || !Array.isArray(overlayValues)) {
    throw new MarketChartModelError("MARKET_CHART_PRICE_INPUT_INVALID");
  }
  let low = Infinity;
  let high = -Infinity;
  for (const candle of candles) {
    if (!Number.isFinite(candle?.low) || !Number.isFinite(candle?.high) || candle.low > candle.high) {
      throw new MarketChartModelError("MARKET_CHART_PRICE_INPUT_INVALID");
    }
    low = Math.min(low, candle.low);
    high = Math.max(high, candle.high);
  }
  for (const value of overlayValues) {
    if (!Number.isFinite(value)) throw new MarketChartModelError("MARKET_CHART_PRICE_INPUT_INVALID");
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  const span = high - low;
  const reference = Math.max(Math.abs(low), Math.abs(high), 1);
  const padding = Math.max(span * 0.08, reference * 0.0005);
  const min = low - padding;
  const max = high + padding;
  if (!Number.isFinite(span) || !Number.isFinite(padding) || !Number.isFinite(min)
    || !Number.isFinite(max) || min >= max) {
    throw new MarketChartModelError("MARKET_CHART_PRICE_RANGE_INVALID");
  }
  return { min, max, data_min: low, data_max: high, padding };
}

/** @param {{start_time_ms:number,slot_count:number}} window @param {number} requestedCount */
export function createMarketTimeTicks(window, requestedCount = 5) {
  if (!window || !Number.isSafeInteger(window.start_time_ms)
    || !Number.isSafeInteger(window.slot_count) || window.slot_count < 1
    || window.slot_count > MARKET_CHART_WINDOW_ROWS
    || !Number.isSafeInteger(requestedCount) || requestedCount < 2) {
    throw new MarketChartModelError("MARKET_CHART_TIME_TICKS_INVALID");
  }
  const count = Math.min(requestedCount, window.slot_count);
  const slotIndexes = count === 1
    ? [0]
    : Array.from({ length: count }, (_, index) => Math.round((index * (window.slot_count - 1)) / (count - 1)));
  return slotIndexes.map((slot_index) => ({
    slot_index,
    timestamp_ms: window.start_time_ms + (slot_index * MARKET_CANDLE_INTERVAL_MS),
  }));
}

/** @param {number[]} volumes */
export function marketChartVolumeScaleMax(volumes) {
  if (!Array.isArray(volumes) || volumes.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new MarketChartModelError("MARKET_CHART_VOLUME_INPUT_INVALID");
  }
  return Math.max(0, ...volumes);
}

/** @template T @param {T[]} candles @param {"explore"|"replay"} mode @param {number} cursorIndex @param {number} exploreEndExclusiveIndex @returns {T[]} */
export function selectMarketAnalyticsInput(candles, mode, cursorIndex, exploreEndExclusiveIndex) {
  if (!Array.isArray(candles) || candles.length === 0 || !["explore", "replay"].includes(mode)) {
    throw new MarketChartModelError("MARKET_CHART_ANALYTICS_INPUT_INVALID");
  }
  if (mode === "replay") {
    if (!Number.isSafeInteger(cursorIndex) || cursorIndex < 0 || cursorIndex >= candles.length) {
      throw new MarketChartModelError("MARKET_CHART_ANALYTICS_CURSOR_INVALID");
    }
    return candles.slice(0, cursorIndex + 1);
  }
  if (!Number.isSafeInteger(exploreEndExclusiveIndex) || exploreEndExclusiveIndex < 1
    || exploreEndExclusiveIndex > candles.length) {
    throw new MarketChartModelError("MARKET_CHART_ANALYTICS_EXPLORE_BOUNDARY_INVALID");
  }
  return candles.slice(0, exploreEndExclusiveIndex);
}

/** @template {Record<string, boolean>} T @param {T} visibleOverlays @param {keyof T & string} key @returns {T} */
export function toggleMarketOverlayVisibility(visibleOverlays, key) {
  if (!visibleOverlays || typeof visibleOverlays !== "object" || !MARKET_OVERLAY_KEYS.has(key)
    || !MARKET_OVERLAY_KEYS.has(Object.keys(visibleOverlays).find((item) => item === key) ?? "")) {
    throw new MarketChartModelError("MARKET_CHART_OVERLAY_KEY_INVALID");
  }
  return /** @type {T} */ ({ ...visibleOverlays, [key]: !visibleOverlays[key] });
}

/** @param {number} currentIndex @param {number} delta @param {number} dayCount */
export function marketDateNavigationIndex(currentIndex, delta, dayCount) {
  if (!Number.isSafeInteger(currentIndex) || !Number.isSafeInteger(delta) || !Number.isSafeInteger(dayCount)
    || dayCount < 1 || currentIndex < 0 || currentIndex >= dayCount) {
    throw new MarketChartModelError("MARKET_DATE_NAVIGATION_INVALID");
  }
  return Math.max(0, Math.min(dayCount - 1, currentIndex + delta));
}

/** @param {number} cursorIndex @param {number} candleCount @param {number} [step] @returns {{cursor_index:number,at_end:boolean}} Advance one candle; the final cursor is stable and reports the stopped state. */
export function advanceMarketReplayCursor(cursorIndex, candleCount, step = 1) {
  if (!Number.isSafeInteger(cursorIndex) || !Number.isSafeInteger(candleCount) || candleCount < 1
    || cursorIndex < 0 || cursorIndex >= candleCount || !Number.isSafeInteger(step) || step < 1) {
    throw new MarketChartModelError("MARKET_REPLAY_CURSOR_INVALID");
  }
  const nextIndex = Math.min(candleCount - 1, cursorIndex + step);
  return { cursor_index: nextIndex, at_end: nextIndex === candleCount - 1 };
}
