import { createHash } from "node:crypto";
import {
  RESEARCH_LAB_DECISION_REASON_EXPLANATIONS,
  RESEARCH_LAB_DECISION_TRACE_SCHEMA,
} from "./research-lab-decision-trace.js";

export const RESEARCH_LAB_SCHEMA = "qo.research-lab-run.v1";
export const RESEARCH_LAB_SCHEMA_V2 = "qo.research-lab-run.v2";
export const RESEARCH_LAB_REQUEST_SCHEMA = "qo.research-lab-request.v1";
export const RESEARCH_LAB_CLASSIFICATION = "HYPOTHETICAL_OFFLINE_SIMULATION";
export const RESEARCH_LAB_STRATEGY_ID = "qo.hypothetical.sma-crossover";
export const RESEARCH_LAB_STRATEGY_VERSION = "1.0.0";
export const RESEARCH_LAB_INTERVAL_MS = 300_000;
export const RESEARCH_LAB_MAX_CANDLES = 8_640;
export const RESEARCH_LAB_MAX_SWEEP_RUNS = 25;
export const RESEARCH_LAB_MAX_RUN_BYTES = 2 * 1024 * 1024;
export const RESEARCH_LAB_MAX_DECISION_EVENTS = RESEARCH_LAB_MAX_CANDLES + 1;
export const RESEARCH_LAB_INITIAL_CASH_USDT = 10_000;
export const RESEARCH_LAB_CATALOG_SHA256 = "a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28";
export const RESEARCH_LAB_CANDLE_SHA256 = "ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0";

export const DEFAULT_RESEARCH_LAB_CONFIG = Object.freeze({
  fast_period: 10,
  slow_period: 30,
  position_fraction: 0.1,
  fee_bps: 10,
  slippage_bps: 5,
  max_drawdown_fraction: 0.2,
});

const CONFIG_KEYS = Object.keys(DEFAULT_RESEARCH_LAB_CONFIG).sort();
const CANDLE_KEYS = [
  "source_open_time_ms", "source_close_time_ms", "start_utc", "source_close_utc",
  "end_utc_exclusive", "open", "high", "low", "close", "volume",
];
const FLOAT_CANDLE_KEYS = new Set(["open", "high", "low", "close", "volume"]);
const RUN_KEYS_V1 = [
  "schema_version", "run_id", "output_sha256", "classification", "dataset_provenance",
  "strategy", "config", "evaluation_period", "execution_model", "warm_up",
  "sample_assessment", "metrics", "time_segments", "risk_limit_event", "fills",
  "unfilled_signal", "daily_equity_curve", "parameter_sensitivity", "fee_slippage_sensitivity",
].sort();
const RUN_KEYS_V2 = [...RUN_KEYS_V1, "decision_trace"].sort();
const DECISION_TRACE_EVENT_KEYS = [
  "sequence", "event_type", "action", "reason_code", "decision_reason_code", "risk_disposition",
  "decision_time_utc", "source_candle", "disposition", "disposition_time_utc", "fill_index",
  "execution_candle", "unfilled_status", "risk_observation",
].sort();
const CANDLE_REFERENCE_KEYS = [
  "source_day_index", "date_utc", "row_index_in_partition", "source_open_time_ms", "source_close_time_ms",
].sort();
const INITIAL_CASH = RESEARCH_LAB_INITIAL_CASH_USDT;
const EPSILON = 1e-8;

export class ResearchLabModelError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "ResearchLabModelError";
    this.code = code;
  }
}

/** @param {unknown} value @returns {value is Record<string, any>} */
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

/** @param {unknown} value @param {string[]} keys @returns {value is Record<string, any>} */
function hasExactKeys(value, keys) {
  const expected = [...keys].sort();
  const actual = isRecord(value) ? Object.keys(value).sort() : [];
  return isRecord(value)
    && actual.length === expected.length
    && actual.every((key, index) => key === expected[index]);
}

/** @param {unknown} value */
function isDigest(value) {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}

/** @param {unknown} value */
function isCanonicalUtc(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
}

/** @param {unknown} value */
export function validateResearchLabConfig(value) {
  if (!hasExactKeys(value, CONFIG_KEYS)) throw new ResearchLabModelError("RESEARCH_LAB_CONFIG_INVALID");
  const config = /** @type {Record<string, unknown>} */ (value);
  if (!Number.isInteger(config.fast_period) || Number(config.fast_period) < 2 || Number(config.fast_period) > 100
    || !Number.isInteger(config.slow_period) || Number(config.slow_period) < Number(config.fast_period) + 1 || Number(config.slow_period) > 500
    || !Number.isFinite(config.position_fraction) || Number(config.position_fraction) < 0.01 || Number(config.position_fraction) > 0.25
    || !Number.isInteger(config.fee_bps) || Number(config.fee_bps) < 0 || Number(config.fee_bps) > 100
    || !Number.isInteger(config.slippage_bps) || Number(config.slippage_bps) < 0 || Number(config.slippage_bps) > 100
    || !Number.isFinite(config.max_drawdown_fraction) || Number(config.max_drawdown_fraction) < 0.02 || Number(config.max_drawdown_fraction) > 0.5) {
    throw new ResearchLabModelError("RESEARCH_LAB_CONFIG_OUT_OF_RANGE");
  }
  return /** @type {{fast_period:number,slow_period:number,position_fraction:number,fee_bps:number,slippage_bps:number,max_drawdown_fraction:number}} */ (config);
}

/** @param {unknown} candles */
export function validateResearchCandles(candles) {
  if (!Array.isArray(candles) || candles.length < 4 || candles.length > RESEARCH_LAB_MAX_CANDLES) {
    throw new ResearchLabModelError("RESEARCH_LAB_CANDLE_COUNT_INVALID");
  }
  let previousOpen = null;
  for (const candle of candles) {
    if (!hasExactKeys(candle, CANDLE_KEYS)
      || !Number.isSafeInteger(candle.source_open_time_ms)
      || !Number.isSafeInteger(candle.source_close_time_ms)
      || !isCanonicalUtc(candle.start_utc)
      || !isCanonicalUtc(candle.source_close_utc)
      || !isCanonicalUtc(candle.end_utc_exclusive)
      || ![candle.open, candle.high, candle.low, candle.close].every((number) => Number.isFinite(number) && number > 0)
      || !Number.isFinite(candle.volume) || candle.volume < 0) {
      throw new ResearchLabModelError("RESEARCH_LAB_CANDLE_INVALID");
    }
    const openTime = /** @type {number} */ (candle.source_open_time_ms);
    if (candle.source_close_time_ms !== openTime + RESEARCH_LAB_INTERVAL_MS - 1
      || Date.parse(candle.start_utc) !== openTime
      || Date.parse(candle.source_close_utc) !== candle.source_close_time_ms
      || Date.parse(candle.end_utc_exclusive) !== openTime + RESEARCH_LAB_INTERVAL_MS
      || (previousOpen !== null && openTime !== previousOpen + RESEARCH_LAB_INTERVAL_MS)
      || candle.high < Math.max(candle.open, candle.close)
      || candle.low > Math.min(candle.open, candle.close)
      || candle.high < candle.low) {
      throw new ResearchLabModelError("RESEARCH_LAB_CANDLE_TIME_OR_VALUE_INVALID");
    }
    previousOpen = openTime;
  }
  return /** @type {Array<Record<string, any>>} */ (candles);
}

/** @param {Record<string, any>[]} candles */
function researchCandleDigest(candles) {
  const canonical = candles.map((candle) => CANDLE_KEYS.map((key) => {
    const value = candle[key];
    if (!FLOAT_CANDLE_KEYS.has(key)) return String(value);
    const bytes = new ArrayBuffer(8);
    new DataView(bytes).setFloat64(0, /** @type {number} */ (value));
    return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }).join("|")).join("\n");
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

/** @param {number[]} values @param {number} period */
function rollingMean(values, period) {
  const output = Array(values.length).fill(null);
  let sum = 0;
  for (let index = 0; index < values.length; index += 1) {
    sum += values[index];
    if (index >= period) sum -= values[index - period];
    if (index >= period - 1) output[index] = sum / period;
  }
  return output;
}

/** @param {Record<string, any>[]} candles @param {{fast_period:number,slow_period:number}} config */
export function deriveSmaCrossoverSignals(candles, config) {
  const rows = validateResearchCandles(candles);
  const checked = validateResearchLabConfig({ ...DEFAULT_RESEARCH_LAB_CONFIG, ...config });
  if (rows.length <= checked.slow_period) throw new ResearchLabModelError("RESEARCH_LAB_WARM_UP_INSUFFICIENT");
  const closes = rows.map((candle) => candle.close);
  const fast = rollingMean(closes, checked.fast_period);
  const slow = rollingMean(closes, checked.slow_period);
  /** @type {Array<{action:"ENTER_LONG"|"EXIT_LONG",signal_index:number,signal_open_time_ms:number,signal_close_time_ms:number,signal_close_utc:string}>} */
  const signals = [];
  // The first complete SMA pair establishes state; a crossover requires a prior complete pair.
  for (let index = checked.slow_period; index < rows.length; index += 1) {
    const previousFast = fast[index - 1];
    const previousSlow = slow[index - 1];
    const currentFast = fast[index];
    const currentSlow = slow[index];
    if (![previousFast, previousSlow, currentFast, currentSlow].every(Number.isFinite)) continue;
    const wasAbove = /** @type {number} */ (previousFast) > /** @type {number} */ (previousSlow);
    const isAbove = /** @type {number} */ (currentFast) > /** @type {number} */ (currentSlow);
    if (wasAbove === isAbove) continue;
    const candle = rows[index];
    signals.push({
      action: isAbove ? "ENTER_LONG" : "EXIT_LONG",
      signal_index: index,
      signal_open_time_ms: candle.source_open_time_ms,
      signal_close_time_ms: candle.source_close_time_ms,
      signal_close_utc: candle.source_close_utc,
    });
  }
  return signals;
}

/** @param {unknown} value @returns {string} */
export function canonicalResearchJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalResearchJson).join(",")}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalResearchJson(value[key])}`).join(",")}}`;
  }
  if (typeof value === "number" && !Number.isFinite(value)) throw new ResearchLabModelError("RESEARCH_LAB_NONFINITE_OUTPUT");
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new ResearchLabModelError("RESEARCH_LAB_OUTPUT_INVALID");
  return encoded;
}

/** @param {unknown} value */
export function researchSha256(value) {
  const bytes = typeof value === "string" ? value : canonicalResearchJson(value);
  return createHash("sha256").update(bytes, "utf8").digest("hex");
}

/** @param {number} value */
function rounded(value) {
  if (!Number.isFinite(value)) throw new ResearchLabModelError("RESEARCH_LAB_NONFINITE_OUTPUT");
  const scaled = Math.round(value * 1e10) / 1e10;
  return Object.is(scaled, -0) ? 0 : scaled;
}

/** @param {Record<string, any>[]} candles @param {ReturnType<typeof validateResearchLabConfig>} config @param {{includeDecisionTrace?:boolean}} [options] */
function simulateCore(candles, config, options = {}) {
  const includeDecisionTrace = options.includeDecisionTrace === true;
  const signals = deriveSmaCrossoverSignals(candles, config);
  const signalByIndex = new Map(signals.map((signal) => [signal.signal_index, signal]));
  const feeRate = config.fee_bps / 10_000;
  const slippageRate = config.slippage_bps / 10_000;
  const splitIndex = Math.max(1, Math.floor(candles.length * 0.7));
  let cash = INITIAL_CASH;
  let quantity = 0;
  let totalFees = 0;
  let runningPeak = INITIAL_CASH;
  let maxDrawdown = 0;
  let runningPeakTimestampUtc = candles[0].start_utc;
  let maxDrawdownPeakTimestampUtc = candles[0].start_utc;
  let maxDrawdownTroughIndex = 0;
  let halted = false;
  let riskLimitEvent = null;
  /** @type {{action:"BUY"|"SELL",reason:string,signal_index:number,trace_event_index?:number}|null} */
  let pending = null;
  let entries = 0;
  let exits = 0;
  let barsHeld = 0;
  let inSamplePeak = INITIAL_CASH;
  let inSampleMaxDrawdown = 0;
  let forwardStartEquity = null;
  let forwardPeak = null;
  let forwardMaxDrawdown = 0;
  let previousCloseEquity = INITIAL_CASH;
  /** @type {Array<Record<string, any>>} */
  const fills = [];
  /** @type {number[]} */
  const closeEquities = [];
  /** @type {Array<Record<string, any>>} */
  const dailyCurve = [];
  /** @type {Array<Record<string, any>>} */
  const decisionTrace = [];
  /** @param {Record<string, any>} event */
  const appendDecisionEvent = (event) => {
    if (!includeDecisionTrace) return null;
    const sequence = decisionTrace.length + 1;
    decisionTrace.push({ sequence, ...event });
    return sequence - 1;
  };
  let dailyKey = "";
  let dailyPoint = null;

  for (let index = 0; index < candles.length; index += 1) {
    const candle = candles[index];
    if (pending) {
      const pendingTraceEventIndex = pending.trace_event_index;
      const signalCandle = candles[pending.signal_index];
      if (signalCandle.source_close_time_ms >= candle.source_open_time_ms) {
        throw new ResearchLabModelError("RESEARCH_LAB_EXECUTION_ORDER_INVALID");
      }
      const side = pending.action;
      const fillPrice = candle.open * (side === "BUY" ? 1 + slippageRate : 1 - slippageRate);
      if (!(fillPrice > 0) || !Number.isFinite(fillPrice)) throw new ResearchLabModelError("RESEARCH_LAB_FILL_PRICE_INVALID");
      let filledQuantity = 0;
      let notional = 0;
      let fee = 0;
      if (side === "BUY") {
        if (quantity > EPSILON || halted) throw new ResearchLabModelError("RESEARCH_LAB_POSITION_STATE_INVALID");
        const equityAtOpen = cash + quantity * candle.open;
        const desiredNotional = equityAtOpen * config.position_fraction;
        const affordableQuantity = cash / (fillPrice * (1 + feeRate));
        filledQuantity = Math.min(desiredNotional / fillPrice, affordableQuantity);
        notional = filledQuantity * fillPrice;
        fee = notional * feeRate;
        cash -= notional + fee;
        if (cash < 0 && cash > -EPSILON) cash = 0;
        quantity += filledQuantity;
        entries += 1;
      } else {
        if (quantity <= EPSILON) throw new ResearchLabModelError("RESEARCH_LAB_POSITION_STATE_INVALID");
        filledQuantity = quantity;
        notional = filledQuantity * fillPrice;
        fee = notional * feeRate;
        cash += notional - fee;
        quantity = 0;
        exits += 1;
      }
      totalFees += fee;
      if (![cash, quantity, totalFees].every(Number.isFinite) || cash < -EPSILON || quantity < -EPSILON) {
        throw new ResearchLabModelError("RESEARCH_LAB_ACCOUNTING_INVALID");
      }
      const fillIndex = fills.length;
      fills.push({
        side,
        reason: pending.reason,
        signal_timestamp_utc: signalCandle.source_close_utc,
        signal_open_time_ms: signalCandle.source_open_time_ms,
        signal_close_time_ms: signalCandle.source_close_time_ms,
        execution_timestamp_utc: candle.start_utc,
        execution_open_time_ms: candle.source_open_time_ms,
        execution_delay_ms: candle.source_open_time_ms - (signalCandle.source_close_time_ms + 1),
        observed_open_price: rounded(candle.open),
        hypothetical_fill_price: rounded(fillPrice),
        quantity: rounded(filledQuantity),
        notional_usdt: rounded(notional),
        fee_usdt: rounded(fee),
      });
      if (includeDecisionTrace && pendingTraceEventIndex !== undefined) {
        const traceEvent = decisionTrace[pendingTraceEventIndex];
        if (!traceEvent) throw new ResearchLabModelError("RESEARCH_LAB_TRACE_CORRELATION_INVALID");
        traceEvent.disposition = "FILLED";
        traceEvent.disposition_time_utc = candle.start_utc;
        traceEvent.fill_index = fillIndex;
        traceEvent.execution_candle_index = index;
      }
      pending = null;
    }

    if (quantity > EPSILON) barsHeld += 1;
    const equity = cash + quantity * candle.close;
    if (!Number.isFinite(equity) || equity < -EPSILON) throw new ResearchLabModelError("RESEARCH_LAB_ACCOUNTING_INVALID");
    closeEquities.push(equity);
    if (equity > runningPeak) {
      runningPeak = equity;
      runningPeakTimestampUtc = candle.source_close_utc;
    }
    const drawdown = runningPeak > 0 ? Math.max(0, (runningPeak - equity) / runningPeak) : 0;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
      maxDrawdownPeakTimestampUtc = runningPeakTimestampUtc;
      maxDrawdownTroughIndex = index;
    }

    if (index < splitIndex) {
      inSamplePeak = Math.max(inSamplePeak, equity);
      inSampleMaxDrawdown = Math.max(inSampleMaxDrawdown, inSamplePeak > 0 ? (inSamplePeak - equity) / inSamplePeak : 0);
    } else {
      if (forwardStartEquity === null) {
        forwardStartEquity = previousCloseEquity;
        forwardPeak = previousCloseEquity;
      }
      forwardPeak = Math.max(/** @type {number} */ (forwardPeak), equity);
      forwardMaxDrawdown = Math.max(forwardMaxDrawdown, /** @type {number} */ (forwardPeak) > 0 ? (/** @type {number} */ (forwardPeak) - equity) / /** @type {number} */ (forwardPeak) : 0);
    }

    let riskTriggeredThisCandle = false;
    if (!halted && quantity > EPSILON && drawdown >= config.max_drawdown_fraction) {
      halted = true;
      riskTriggeredThisCandle = true;
      riskLimitEvent = {
        status: "TRIGGERED",
        signal_timestamp_utc: candle.source_close_utc,
        signal_open_time_ms: candle.source_open_time_ms,
        signal_close_time_ms: candle.source_close_time_ms,
        observed_drawdown_fraction: rounded(drawdown),
        threshold_fraction: config.max_drawdown_fraction,
        flattening_timing: "NEXT_OBSERVED_CANDLE_OPEN",
      };
      const riskTraceEventIndex = appendDecisionEvent({
        event_type: "RISK_TRIGGER",
        action: "FLATTEN_LONG",
        reason_code: "MAX_DRAWDOWN_LIMIT",
        decision_reason_code: "DRAWDOWN_TRIGGERED",
        risk_disposition: "TRIGGERED_AND_HALTED",
        decision_time_utc: candle.source_close_utc,
        source_candle_index: index,
        disposition: "PENDING",
        disposition_time_utc: candle.source_close_utc,
        fill_index: null,
        execution_candle_index: null,
        unfilled_status: null,
        risk_observation: {
          observed_drawdown_fraction: rounded(drawdown),
          threshold_fraction: config.max_drawdown_fraction,
          flattening_timing: "NEXT_OBSERVED_CANDLE_OPEN",
        },
      });
      pending = {
        action: "SELL",
        reason: "MAX_DRAWDOWN_LIMIT",
        signal_index: index,
        ...(riskTraceEventIndex === null ? {} : { trace_event_index: riskTraceEventIndex }),
      };
    }

    const signal = signalByIndex.get(index);
    if (signal) {
      const riskDisposition = halted
        ? (riskTriggeredThisCandle ? "TRIGGERED_THIS_CANDLE" : "HALTED_PREVIOUSLY")
        : "NOT_TRIGGERED";
      let decisionReasonCode;
      /** @type {"BUY"|"SELL"|null} */
      let orderAction = null;
      let orderReason = null;
      if (halted) {
        decisionReasonCode = "RISK_LIMIT_HALTED";
      } else if (signal.action === "ENTER_LONG" && quantity <= EPSILON) {
        decisionReasonCode = "ENTRY_QUEUED";
        orderAction = "BUY";
        orderReason = "SMA_CROSSOVER_UP";
      } else if (signal.action === "EXIT_LONG" && quantity > EPSILON) {
        decisionReasonCode = "EXIT_QUEUED";
        orderAction = "SELL";
        orderReason = "SMA_CROSSOVER_DOWN";
      } else {
        decisionReasonCode = signal.action === "ENTER_LONG" ? "ALREADY_LONG" : "ALREADY_FLAT";
      }
      const eventIndex = appendDecisionEvent({
        event_type: "CROSSOVER_CANDIDATE",
        action: signal.action,
        reason_code: signal.action === "ENTER_LONG" ? "SMA_CROSSOVER_UP" : "SMA_CROSSOVER_DOWN",
        decision_reason_code: decisionReasonCode,
        risk_disposition: riskDisposition,
        decision_time_utc: candle.source_close_utc,
        source_candle_index: index,
        disposition: orderAction ? "PENDING" : "SUPPRESSED",
        disposition_time_utc: candle.source_close_utc,
        fill_index: null,
        execution_candle_index: null,
        unfilled_status: null,
        risk_observation: null,
      });
      if (orderAction && orderReason) {
        pending = {
          action: orderAction,
          reason: orderReason,
          signal_index: index,
          ...(eventIndex === null ? {} : { trace_event_index: eventIndex }),
        };
      }
    }

    const dateKey = candle.start_utc.slice(0, 10);
    if (dateKey !== dailyKey && dailyPoint) dailyCurve.push(dailyPoint);
    dailyKey = dateKey;
    dailyPoint = {
      date_utc: dateKey,
      source_close_time_ms: candle.source_close_time_ms,
      equity_usdt: rounded(equity),
      drawdown_fraction: rounded(drawdown),
    };
    previousCloseEquity = equity;
  }
  if (dailyPoint) dailyCurve.push(dailyPoint);

  const last = candles.at(-1);
  if (!last) throw new ResearchLabModelError("RESEARCH_LAB_CANDLE_COUNT_INVALID");
  const endingEquity = cash + quantity * last.close;
  const pendingSignal = pending ? candles[pending.signal_index] : null;
  const unfilledSignal = pending && pendingSignal ? {
    action: pending.action,
    reason: pending.reason,
    signal_timestamp_utc: pendingSignal.source_close_utc,
    signal_open_time_ms: pendingSignal.source_open_time_ms,
    signal_close_time_ms: pendingSignal.source_close_time_ms,
    status: "NO_NEXT_OBSERVED_CANDLE",
  } : null;
  if (includeDecisionTrace && pending?.trace_event_index !== undefined) {
    const traceEvent = decisionTrace[pending.trace_event_index];
    if (!traceEvent || traceEvent.disposition !== "PENDING") throw new ResearchLabModelError("RESEARCH_LAB_TRACE_CORRELATION_INVALID");
    traceEvent.disposition = "UNFILLED";
    traceEvent.disposition_time_utc = last.source_close_utc;
    traceEvent.unfilled_status = "NO_NEXT_OBSERVED_CANDLE";
  }
  const inSampleEndingEquity = closeEquities[splitIndex - 1];
  const baselineEquity = forwardStartEquity ?? inSampleEndingEquity;
  const result = /** @type {Record<string, any>} */ ({
    metrics: {
      initial_equity_usdt: INITIAL_CASH,
      ending_equity_usdt: rounded(endingEquity),
      hypothetical_return_fraction: rounded(endingEquity / INITIAL_CASH - 1),
      max_drawdown_fraction: rounded(maxDrawdown),
      max_drawdown_peak_timestamp_utc: maxDrawdownPeakTimestampUtc,
      max_drawdown_trough_timestamp_utc: candles[maxDrawdownTroughIndex].source_close_utc,
      total_fees_usdt: rounded(totalFees),
      fill_count: fills.length,
      entry_count: entries,
      exit_count: exits,
      bars_held: barsHeld,
      final_cash_usdt: rounded(cash),
      final_position_quantity: rounded(quantity),
      final_mark_price: rounded(last.close),
      final_position_value_usdt: rounded(quantity * last.close),
      open_position_at_period_end: quantity > EPSILON,
      risk_limit_triggered: halted,
    },
    fills,
    unfilledSignal,
    dailyCurve,
    timeSegments: [
      {
        id: "EARLIER_IN_SAMPLE_EXPLORATORY",
        start_timestamp_utc: candles[0].start_utc,
        end_timestamp_utc: candles[splitIndex - 1].source_close_utc,
        starting_equity_usdt: INITIAL_CASH,
        ending_equity_usdt: rounded(inSampleEndingEquity),
        hypothetical_return_fraction: rounded(inSampleEndingEquity / INITIAL_CASH - 1),
        max_drawdown_fraction: rounded(inSampleMaxDrawdown),
      },
      {
        id: "FORWARD_SEGMENT_UNSEALED",
        start_timestamp_utc: candles[splitIndex].start_utc,
        end_timestamp_utc: last.source_close_utc,
        starting_equity_usdt: rounded(baselineEquity),
        ending_equity_usdt: rounded(endingEquity),
        hypothetical_return_fraction: rounded(baselineEquity > 0 ? endingEquity / baselineEquity - 1 : 0),
        max_drawdown_fraction: rounded(forwardMaxDrawdown),
      },
    ],
    riskLimitEvent,
    halted,
  });
  if (includeDecisionTrace) result.decisionTrace = decisionTrace;
  return result;
}

/** Run the bounded hypothetical SMA model without persistence; used by contract tests and fixed-source run creation. */
/** @param {unknown} rawCandles @param {unknown} rawConfig @param {{includeDecisionTrace?:boolean}} [options] */
export function simulateSmaCrossover(rawCandles, rawConfig, options = {}) {
  const candles = validateResearchCandles(rawCandles);
  const config = validateResearchLabConfig(rawConfig);
  if (candles.length <= config.slow_period) throw new ResearchLabModelError("RESEARCH_LAB_WARM_UP_INSUFFICIENT");
  return simulateCore(candles, config, options);
}

/** @param {Record<string, any>} provenance */
function validateDatasetProvenance(provenance) {
  const expectedStart = "2026-09-15T00:00:00.000Z";
  const expectedEnd = "2026-10-15T00:00:00.000Z";
  const expectedDates = Array.from({ length: 30 }, (_, index) => new Date(Date.parse(expectedStart) + index * 86_400_000).toISOString().slice(0, 10));
  if (!hasExactKeys(provenance, [
    "dataset_id", "catalog_sha256", "normalized_candles_sha256", "source_host", "source_license",
    "source_use_scope", "symbol", "interval", "period_start_utc", "period_end_utc_exclusive",
    "observed_rows", "expected_rows", "complete", "source_days",
  ])
    || provenance.dataset_id !== "binance-usdm-btcusdt-5m-2026-09-15--2026-10-14"
    || provenance.catalog_sha256 !== RESEARCH_LAB_CATALOG_SHA256
    || provenance.normalized_candles_sha256 !== RESEARCH_LAB_CANDLE_SHA256
    || provenance.source_host !== "data.binance.vision"
    || provenance.source_license !== "CC BY-NC-SA 4.0"
    || provenance.source_use_scope !== "ATTRIBUTED_LOCAL_NONCOMMERCIAL_RESEARCH"
    || provenance.symbol !== "BTCUSDT" || provenance.interval !== "5m"
    || provenance.observed_rows !== RESEARCH_LAB_MAX_CANDLES
    || provenance.expected_rows !== RESEARCH_LAB_MAX_CANDLES
    || provenance.complete !== true
    || provenance.period_start_utc !== expectedStart
    || provenance.period_end_utc_exclusive !== expectedEnd
    || !Array.isArray(provenance.source_days) || provenance.source_days.length !== 30
    || provenance.source_days.some((day, index) => !hasExactKeys(day, [
      "date_utc", "status", "archive_url", "archive_sha256", "publisher_checksum_sha256", "checksum_url",
      "checksum_file_sha256", "normalized_partition_path", "normalized_partition_sha256", "normalized_candles_sha256",
    ])
      || day.status !== "AVAILABLE"
      || day.date_utc !== expectedDates[index]
      || !isDigest(day.archive_sha256)
      || day.publisher_checksum_sha256 !== day.archive_sha256
      || !isDigest(day.checksum_file_sha256)
      || !isDigest(day.normalized_partition_sha256)
      || !isDigest(day.normalized_candles_sha256)
      || day.archive_url !== `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-${expectedDates[index]}.zip`
      || day.checksum_url !== `${day.archive_url}.CHECKSUM`
      || day.normalized_partition_path !== `missions/QO-AC001/data/normalized/${expectedDates[index]}.json`)) {
    throw new ResearchLabModelError("RESEARCH_LAB_DATASET_NOT_ADMITTED");
  }
  return provenance;
}

/** @param {unknown} catalogResponse */
export function createResearchDatasetProvenance(catalogResponse) {
  if (!isRecord(catalogResponse) || catalogResponse.schema_version !== "qo.public-market-catalog-workspace.v1"
    || catalogResponse.catalog_sha256 !== RESEARCH_LAB_CATALOG_SHA256
    || typeof catalogResponse.catalog_json !== "string"
    || !Array.isArray(catalogResponse.candles)) {
    throw new ResearchLabModelError("RESEARCH_LAB_DATASET_NOT_ADMITTED");
  }
  let catalog;
  try {
    catalog = JSON.parse(catalogResponse.catalog_json);
  } catch {
    throw new ResearchLabModelError("RESEARCH_LAB_DATASET_NOT_ADMITTED");
  }
  if (!isRecord(catalog) || catalog.schema_version !== "qo.public-market-catalog.v1"
    || catalog.dataset_id !== "binance-usdm-btcusdt-5m-2026-09-15--2026-10-14"
    || catalog.source_status !== "AVAILABLE"
    || catalog.completeness?.complete !== true
    || catalog.completeness?.observed_interval_count !== RESEARCH_LAB_MAX_CANDLES
    || catalog.completeness?.expected_interval_count !== RESEARCH_LAB_MAX_CANDLES
    || catalog.ingestion?.normalized_candles_sha256 !== RESEARCH_LAB_CANDLE_SHA256
    || researchSha256(catalogResponse.catalog_json) !== RESEARCH_LAB_CATALOG_SHA256
    || catalog.days?.length !== 30
    || catalogResponse.candles.length !== RESEARCH_LAB_MAX_CANDLES) {
    throw new ResearchLabModelError("RESEARCH_LAB_DATASET_NOT_ADMITTED");
  }
  /** @param {Record<string, any>} day */
  const mapSourceDay = (day) => ({
    date_utc: day.date_utc,
    status: day.status,
    archive_url: day.source?.archive_url,
    archive_sha256: day.source?.archive_sha256,
    publisher_checksum_sha256: day.source?.official_sha256,
      checksum_url: day.source?.checksum_url,
    checksum_file_sha256: day.source?.checksum_file_sha256,
      normalized_partition_path: day.ingestion?.day_data_path,
    normalized_partition_sha256: day.ingestion?.day_data_sha256,
    normalized_candles_sha256: day.ingestion?.normalized_candles_sha256,
  });
  const provenance = {
    dataset_id: catalog.dataset_id,
    catalog_sha256: catalogResponse.catalog_sha256,
    normalized_candles_sha256: catalog.ingestion.normalized_candles_sha256,
    source_host: catalog.source_policy?.host,
    source_license: catalog.source_policy?.license,
    source_use_scope: catalog.source_policy?.use_scope,
    symbol: catalog.market?.symbol,
    interval: catalog.resolution?.interval,
    period_start_utc: new Date(Date.parse(catalog.period.start_utc)).toISOString(),
    period_end_utc_exclusive: new Date(Date.parse(catalog.period.end_utc_exclusive)).toISOString(),
    observed_rows: catalog.completeness.observed_interval_count,
    expected_rows: catalog.completeness.expected_interval_count,
    complete: catalog.completeness.complete,
    source_days: catalog.days.map(mapSourceDay),
  };
  return validateDatasetProvenance(provenance);
}

/** @param {Record<string, any>[]} candles @param {Record<string, any>} provenance @param {unknown} rawConfig */
export function createResearchRun(candles, provenance, rawConfig) {
  const rows = validateResearchCandles(candles);
  const dataset = validateDatasetProvenance(provenance);
  const config = validateResearchLabConfig(rawConfig);
  if (researchCandleDigest(rows) !== dataset.normalized_candles_sha256) {
    throw new ResearchLabModelError("RESEARCH_LAB_DATASET_CANDLE_DIGEST_INVALID");
  }
  const firstCandle = rows[0];
  const lastCandle = rows[rows.length - 1];
  if (rows.length !== RESEARCH_LAB_MAX_CANDLES
    || !firstCandle || !lastCandle
    || firstCandle.start_utc !== dataset.period_start_utc
    || lastCandle.end_utc_exclusive !== dataset.period_end_utc_exclusive) {
    throw new ResearchLabModelError("RESEARCH_LAB_EVALUATION_PERIOD_INVALID");
  }
  if (rows.length <= config.slow_period) throw new ResearchLabModelError("RESEARCH_LAB_WARM_UP_INSUFFICIENT");

  const base = simulateCore(rows, config);
  const parameterSensitivity = [];
  const candidates = [
    { parameter: "fast_period", value: Math.max(2, config.fast_period - 2) },
    { parameter: "fast_period", value: Math.min(100, config.fast_period + 2) },
    { parameter: "slow_period", value: Math.max(3, config.slow_period - 5) },
    { parameter: "slow_period", value: Math.min(500, config.slow_period + 5) },
  ];
  for (const candidate of candidates) {
    const variant = { ...config, [candidate.parameter]: candidate.value };
    if (variant.fast_period >= variant.slow_period) {
      parameterSensitivity.push({
        parameter: candidate.parameter,
        value: candidate.value,
        status: "BLOCKED",
        reason_code: "FAST_PERIOD_MUST_BE_LESS_THAN_SLOW_PERIOD",
      });
      continue;
    }
    const result = simulateCore(rows, validateResearchLabConfig(variant));
    parameterSensitivity.push({
      parameter: candidate.parameter,
      value: candidate.value,
      status: "AVAILABLE",
      fast_period: variant.fast_period,
      slow_period: variant.slow_period,
      hypothetical_return_fraction: result.metrics.hypothetical_return_fraction,
      max_drawdown_fraction: result.metrics.max_drawdown_fraction,
      fill_count: result.metrics.fill_count,
    });
  }

  /** @param {number} baseValue */
  const makeBpsGrid = (baseValue) => [...new Set([Math.max(0, baseValue - 5), baseValue, Math.min(100, baseValue + 5)])].sort((left, right) => left - right);
  const feeGrid = makeBpsGrid(config.fee_bps);
  const slippageGrid = makeBpsGrid(config.slippage_bps);
  const feeSlippageSensitivity = [];
  for (const feeBps of feeGrid) {
    for (const slippageBps of slippageGrid) {
      const variant = { ...config, fee_bps: feeBps, slippage_bps: slippageBps };
      const result = simulateCore(rows, validateResearchLabConfig(variant));
      feeSlippageSensitivity.push({
        fee_bps: feeBps,
        slippage_bps: slippageBps,
        status: "AVAILABLE",
        hypothetical_return_fraction: result.metrics.hypothetical_return_fraction,
        max_drawdown_fraction: result.metrics.max_drawdown_fraction,
        total_fees_usdt: result.metrics.total_fees_usdt,
        fill_count: result.metrics.fill_count,
      });
    }
  }
  if (1 + parameterSensitivity.filter((row) => row.status === "AVAILABLE").length + feeSlippageSensitivity.length > RESEARCH_LAB_MAX_SWEEP_RUNS) {
    throw new ResearchLabModelError("RESEARCH_LAB_SWEEP_BOUND_EXCEEDED");
  }

  const strategy = {
    id: RESEARCH_LAB_STRATEGY_ID,
    version: RESEARCH_LAB_STRATEGY_VERSION,
    name: "Long-only simple moving average crossover",
    hypothesis: "A fast close-price SMA crossing above the slow close-price SMA enters a hypothetical long position; a downward cross exits it.",
    signal_rule: "Compare fast and slow simple means of completed closes. Enter on previous fast <= previous slow and current fast > current slow; exit on previous fast > previous slow and current fast <= current slow.",
    initial_state: "FLAT; the first complete SMA pair establishes state and does not itself create a signal.",
  };
  const executionModel = {
    decision_point: "COMPLETED_CANDLE_CLOSE",
    model_version: "qo.research-lab-simulator/1.0.0",
    execution_point: "NEXT_OBSERVED_CANDLE_OPEN",
    same_candle_close_fills: false,
    gap_policy: "REJECT_NONCONTIGUOUS_INPUT",
    signal_to_fill_order: "PENDING_FILL_AT_NEXT_OPEN_THEN_CLOSE_MARK_THEN_RISK_CHECK_THEN_NEW_SIGNAL",
    position_sizing: "At entry, target position notional is the configured fraction of cash equity marked at the next candle open; position is long-only and cash-funded with fees included in affordability.",
    fee_model: "Configured basis points charged on each hypothetical fill notional.",
    slippage_model: "Configured adverse basis points applied to next observed open; adjusted fill may fall outside that candle's OHLC range.",
    drawdown_model: "Close-marked peak-to-trough equity drawdown; threshold schedules a full exit at the next observed candle open and permanently halts new entries. It is a trigger, not a guaranteed maximum loss.",
    period_end: "Any remaining position is marked at the final observed close. No same-close liquidation or liquidation fee is invented.",
    numeric_convention: "IEEE-754 binary64 during calculations; displayed and persisted numeric outputs rounded to 10 decimal places.",
  };
  const evaluationPeriod = {
    start_utc: dataset.period_start_utc,
    end_utc_exclusive: dataset.period_end_utc_exclusive,
    observed_candle_count: rows.length,
    interval_ms: RESEARCH_LAB_INTERVAL_MS,
  };
  const warmUp = {
    rule: "Require a full slow_period of completed closes. The first complete pair establishes state; the first crossover comparison requires one additional completed close.",
    bars_required: config.slow_period + 1,
    first_complete_sma_timestamp_utc: rows[config.slow_period - 1].source_close_utc,
    earliest_crossover_comparison_timestamp_utc: rows[config.slow_period].source_close_utc,
    signals_during_warm_up: 0,
  };
  const sampleAssessment = {
    status: "EXPLORATORY_NO_VALIDATION_CLAIM",
    instrument_count: 1,
    interval: "5m",
    calendar_days: 30,
    in_sample_definition: "Earlier 70% of the fixed chronological sample, measured from initial cash through its final close.",
    forward_segment_definition: "Final 30% begins from equity at the prior candle close; holdings and strategy state carry across the boundary.",
    forward_segment_status: "UNSEALED_NOT_INDEPENDENTLY_VALIDATED",
    caveat: "This visible segment may influence human parameter selection and is not a sealed out-of-sample test. No parameter is automatically selected or called validated.",
    ohlcv_limitations: [
      "OHLCV does not establish bid/ask spread, order-book depth, queue position, latency, funding, liquidations, or intrabar path.",
      "Fees and slippage are configurable assumptions, not venue-specific execution evidence; adjusted fill prices may fall outside the observed candle range.",
      "The 30-day single-instrument sample is short and cannot support profitability or deployment claims.",
      "Final open holdings are marked at the final close without hypothetical exit costs.",
    ],
  };
  const identity = {
    classification: RESEARCH_LAB_CLASSIFICATION,
    dataset_id: dataset.dataset_id,
    catalog_sha256: dataset.catalog_sha256,
    normalized_candles_sha256: dataset.normalized_candles_sha256,
    period_start_utc: dataset.period_start_utc,
    period_end_utc_exclusive: dataset.period_end_utc_exclusive,
    strategy_id: strategy.id,
    strategy_version: strategy.version,
    config,
    execution_model: executionModel,
    split_policy: sampleAssessment,
  };
  const output = {
    classification: RESEARCH_LAB_CLASSIFICATION,
    dataset_provenance: dataset,
    strategy,
    config,
    evaluation_period: evaluationPeriod,
    execution_model: executionModel,
    warm_up: warmUp,
    sample_assessment: sampleAssessment,
    metrics: base.metrics,
    time_segments: base.timeSegments,
    risk_limit_event: base.riskLimitEvent,
    fills: base.fills,
    unfilled_signal: base.unfilledSignal,
    daily_equity_curve: base.dailyCurve,
    parameter_sensitivity: parameterSensitivity,
    fee_slippage_sensitivity: feeSlippageSensitivity,
  };
  const runId = researchSha256(identity);
  const run = {
    schema_version: RESEARCH_LAB_SCHEMA,
    run_id: runId,
    output_sha256: researchSha256(output),
    ...output,
  };
  if (!validateResearchRun(run)) throw new ResearchLabModelError("RESEARCH_LAB_OUTPUT_INVALID");
  return run;
}

/** @param {number} candleIndex @param {Record<string, any>[]} candles @param {Record<string, any>} dataset */
function createDecisionCandleReference(candleIndex, candles, dataset) {
  const candle = candles[candleIndex];
  if (!candle) throw new ResearchLabModelError("RESEARCH_LAB_TRACE_CANDLE_REFERENCE_INVALID");
  const dateUtc = candle.start_utc.slice(0, 10);
  const sourceDayIndex = dataset.source_days.findIndex((/** @type {Record<string, any>} */ day) => day.date_utc === dateUtc);
  if (sourceDayIndex < 0) throw new ResearchLabModelError("RESEARCH_LAB_TRACE_CANDLE_REFERENCE_INVALID");
  const dayStartMs = Date.parse(`${dateUtc}T00:00:00.000Z`);
  const rowIndexInPartition = (candle.source_open_time_ms - dayStartMs) / RESEARCH_LAB_INTERVAL_MS;
  if (!Number.isSafeInteger(rowIndexInPartition) || rowIndexInPartition < 0 || rowIndexInPartition >= 288) {
    throw new ResearchLabModelError("RESEARCH_LAB_TRACE_CANDLE_REFERENCE_INVALID");
  }
  return {
    source_day_index: sourceDayIndex,
    date_utc: dateUtc,
    row_index_in_partition: rowIndexInPartition,
    source_open_time_ms: candle.source_open_time_ms,
    source_close_time_ms: candle.source_close_time_ms,
  };
}

/** @param {Record<string, any>[]} candles @param {Record<string, any>} provenance @param {unknown} rawConfig */
export function createResearchRunV2(candles, provenance, rawConfig) {
  const v1Run = createResearchRun(candles, provenance, rawConfig);
  const rows = validateResearchCandles(candles);
  const dataset = validateDatasetProvenance(provenance);
  const config = validateResearchLabConfig(rawConfig);
  const traced = simulateCore(rows, config, { includeDecisionTrace: true });
  if (canonicalResearchJson(traced.fills) !== canonicalResearchJson(v1Run.fills)
    || canonicalResearchJson(traced.riskLimitEvent) !== canonicalResearchJson(v1Run.risk_limit_event)
    || canonicalResearchJson(traced.unfilledSignal) !== canonicalResearchJson(v1Run.unfilled_signal)) {
    throw new ResearchLabModelError("RESEARCH_LAB_TRACE_SIMULATION_DIVERGED");
  }
  const events = traced.decisionTrace.map((/** @type {Record<string, any>} */ event) => {
    const { source_candle_index: sourceCandleIndex, execution_candle_index: executionCandleIndex, ...storedEvent } = event;
    return {
      ...storedEvent,
      source_candle: createDecisionCandleReference(sourceCandleIndex, rows, dataset),
      execution_candle: executionCandleIndex === null
        ? null
        : createDecisionCandleReference(executionCandleIndex, rows, dataset),
    };
  });
  const output = /** @type {Record<string, any>} */ ({
    ...Object.fromEntries(Object.entries(v1Run).filter(([key]) => !["schema_version", "run_id", "output_sha256"].includes(key))),
    decision_trace: {
      schema_version: RESEARCH_LAB_DECISION_TRACE_SCHEMA,
      events,
    },
  });
  const run = {
    schema_version: RESEARCH_LAB_SCHEMA_V2,
    run_id: researchSha256({
      schema_version: RESEARCH_LAB_SCHEMA_V2,
      classification: output.classification,
      dataset_id: output.dataset_provenance.dataset_id,
      catalog_sha256: output.dataset_provenance.catalog_sha256,
      normalized_candles_sha256: output.dataset_provenance.normalized_candles_sha256,
      period_start_utc: output.evaluation_period.start_utc,
      period_end_utc_exclusive: output.evaluation_period.end_utc_exclusive,
      strategy_id: output.strategy.id,
      strategy_version: output.strategy.version,
      config: output.config,
      execution_model: output.execution_model,
      split_policy: output.sample_assessment,
    }),
    output_sha256: researchSha256(output),
    ...output,
  };
  if (Buffer.byteLength(canonicalResearchJson(run), "utf8") > RESEARCH_LAB_MAX_RUN_BYTES) {
    throw new ResearchLabModelError("RESEARCH_LAB_RUN_TOO_LARGE");
  }
  if (!validateResearchRunV2(run)) throw new ResearchLabModelError("RESEARCH_LAB_OUTPUT_INVALID");
  return run;
}

/** @param {unknown} value */
export function validateResearchRun(value) {
  if (!isRecord(value)) return false;
  if (value.schema_version === RESEARCH_LAB_SCHEMA_V2) return validateResearchRunV2(value);
  return validateResearchRunV1(value);
}

/** @param {unknown} value */
export function validateResearchRunV1(value) {
  if (!hasExactKeys(value, RUN_KEYS_V1) || value.schema_version !== RESEARCH_LAB_SCHEMA
    || value.classification !== RESEARCH_LAB_CLASSIFICATION || !isDigest(value.run_id) || !isDigest(value.output_sha256)
    || !isRecord(value.dataset_provenance) || !isRecord(value.strategy) || !isRecord(value.config)
    || !isRecord(value.evaluation_period) || !isRecord(value.execution_model) || !isRecord(value.warm_up)
    || !isRecord(value.sample_assessment) || !isRecord(value.metrics) || !Array.isArray(value.time_segments)
    || !Array.isArray(value.fills) || !(value.unfilled_signal === null || isRecord(value.unfilled_signal))
    || !Array.isArray(value.daily_equity_curve) || !Array.isArray(value.parameter_sensitivity)
    || !Array.isArray(value.fee_slippage_sensitivity)
    || value.fills.length > RESEARCH_LAB_MAX_CANDLES
    || value.daily_equity_curve.length > 30
    || !validateStoredDigest(value)) return false;
  try {
    validateDatasetProvenance(value.dataset_provenance);
    validateResearchLabConfig(value.config);
    return validateResearchRunDetails(value);
  } catch {
    return false;
  }
}

/** @param {unknown} value */
export function validateResearchRunV2(value) {
  if (!hasExactKeys(value, RUN_KEYS_V2) || value.schema_version !== RESEARCH_LAB_SCHEMA_V2
    || value.classification !== RESEARCH_LAB_CLASSIFICATION || !isDigest(value.run_id) || !isDigest(value.output_sha256)
    || !isRecord(value.dataset_provenance) || !isRecord(value.strategy) || !isRecord(value.config)
    || !isRecord(value.evaluation_period) || !isRecord(value.execution_model) || !isRecord(value.warm_up)
    || !isRecord(value.sample_assessment) || !isRecord(value.metrics) || !Array.isArray(value.time_segments)
    || !Array.isArray(value.fills) || !(value.unfilled_signal === null || isRecord(value.unfilled_signal))
    || !Array.isArray(value.daily_equity_curve) || !Array.isArray(value.parameter_sensitivity)
    || !Array.isArray(value.fee_slippage_sensitivity) || !isRecord(value.decision_trace)
    || value.fills.length > RESEARCH_LAB_MAX_CANDLES || value.daily_equity_curve.length > 30) return false;
  try {
    if (Buffer.byteLength(canonicalResearchJson(value), "utf8") > RESEARCH_LAB_MAX_RUN_BYTES
      || !validateStoredDigest(value)) return false;
    validateDatasetProvenance(value.dataset_provenance);
    validateResearchLabConfig(value.config);
    return validateResearchRunDetails(value) && validateDecisionTrace(value);
  } catch {
    return false;
  }
}

/** @param {unknown} value */
function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

/** @param {number} left @param {number} right */
function approximatelyEqual(left, right) {
  return Math.abs(left - right) <= 1e-7 * Math.max(1, Math.abs(left), Math.abs(right));
}

/** @param {Record<string, any>} run */
function validateResearchRunDetails(run) {
  const config = run.config;
  const startMs = Date.parse("2026-09-15T00:00:00.000Z");
  const periodEndMs = Date.parse("2026-10-15T00:00:00.000Z");
  const splitIndex = Math.floor(RESEARCH_LAB_MAX_CANDLES * 0.7);
  const expectedStrategy = {
    id: RESEARCH_LAB_STRATEGY_ID,
    version: RESEARCH_LAB_STRATEGY_VERSION,
    name: "Long-only simple moving average crossover",
    hypothesis: "A fast close-price SMA crossing above the slow close-price SMA enters a hypothetical long position; a downward cross exits it.",
    signal_rule: "Compare fast and slow simple means of completed closes. Enter on previous fast <= previous slow and current fast > current slow; exit on previous fast > previous slow and current fast <= current slow.",
    initial_state: "FLAT; the first complete SMA pair establishes state and does not itself create a signal.",
  };
  const expectedExecutionModel = {
    decision_point: "COMPLETED_CANDLE_CLOSE",
    model_version: "qo.research-lab-simulator/1.0.0",
    execution_point: "NEXT_OBSERVED_CANDLE_OPEN",
    same_candle_close_fills: false,
    gap_policy: "REJECT_NONCONTIGUOUS_INPUT",
    signal_to_fill_order: "PENDING_FILL_AT_NEXT_OPEN_THEN_CLOSE_MARK_THEN_RISK_CHECK_THEN_NEW_SIGNAL",
    position_sizing: "At entry, target position notional is the configured fraction of cash equity marked at the next candle open; position is long-only and cash-funded with fees included in affordability.",
    fee_model: "Configured basis points charged on each hypothetical fill notional.",
    slippage_model: "Configured adverse basis points applied to next observed open; adjusted fill may fall outside that candle's OHLC range.",
    drawdown_model: "Close-marked peak-to-trough equity drawdown; threshold schedules a full exit at the next observed candle open and permanently halts new entries. It is a trigger, not a guaranteed maximum loss.",
    period_end: "Any remaining position is marked at the final observed close. No same-close liquidation or liquidation fee is invented.",
    numeric_convention: "IEEE-754 binary64 during calculations; displayed and persisted numeric outputs rounded to 10 decimal places.",
  };
  const expectedSampleAssessment = {
    status: "EXPLORATORY_NO_VALIDATION_CLAIM",
    instrument_count: 1,
    interval: "5m",
    calendar_days: 30,
    in_sample_definition: "Earlier 70% of the fixed chronological sample, measured from initial cash through its final close.",
    forward_segment_definition: "Final 30% begins from equity at the prior candle close; holdings and strategy state carry across the boundary.",
    forward_segment_status: "UNSEALED_NOT_INDEPENDENTLY_VALIDATED",
    caveat: "This visible segment may influence human parameter selection and is not a sealed out-of-sample test. No parameter is automatically selected or called validated.",
    ohlcv_limitations: [
      "OHLCV does not establish bid/ask spread, order-book depth, queue position, latency, funding, liquidations, or intrabar path.",
      "Fees and slippage are configurable assumptions, not venue-specific execution evidence; adjusted fill prices may fall outside the observed candle range.",
      "The 30-day single-instrument sample is short and cannot support profitability or deployment claims.",
      "Final open holdings are marked at the final close without hypothetical exit costs.",
    ],
  };
  if (canonicalResearchJson(run.strategy) !== canonicalResearchJson(expectedStrategy)
    || canonicalResearchJson(run.execution_model) !== canonicalResearchJson(expectedExecutionModel)
    || canonicalResearchJson(run.sample_assessment) !== canonicalResearchJson(expectedSampleAssessment)
    || !hasExactKeys(run.evaluation_period, ["start_utc", "end_utc_exclusive", "observed_candle_count", "interval_ms"])
    || run.evaluation_period.start_utc !== "2026-09-15T00:00:00.000Z"
    || run.evaluation_period.end_utc_exclusive !== "2026-10-15T00:00:00.000Z"
    || run.evaluation_period.observed_candle_count !== RESEARCH_LAB_MAX_CANDLES
    || run.evaluation_period.interval_ms !== RESEARCH_LAB_INTERVAL_MS
    || !hasExactKeys(run.warm_up, ["rule", "bars_required", "first_complete_sma_timestamp_utc", "earliest_crossover_comparison_timestamp_utc", "signals_during_warm_up"])
    || run.warm_up.rule !== "Require a full slow_period of completed closes. The first complete pair establishes state; the first crossover comparison requires one additional completed close."
    || run.warm_up.bars_required !== config.slow_period + 1
    || run.warm_up.first_complete_sma_timestamp_utc !== new Date(startMs + (config.slow_period - 1) * RESEARCH_LAB_INTERVAL_MS + RESEARCH_LAB_INTERVAL_MS - 1).toISOString()
    || run.warm_up.earliest_crossover_comparison_timestamp_utc !== new Date(startMs + config.slow_period * RESEARCH_LAB_INTERVAL_MS + RESEARCH_LAB_INTERVAL_MS - 1).toISOString()
    || run.warm_up.signals_during_warm_up !== 0) return false;

  const metricKeys = [
    "initial_equity_usdt", "ending_equity_usdt", "hypothetical_return_fraction", "max_drawdown_fraction",
    "max_drawdown_peak_timestamp_utc", "max_drawdown_trough_timestamp_utc", "total_fees_usdt", "fill_count",
    "entry_count", "exit_count", "bars_held", "final_cash_usdt", "final_position_quantity", "final_mark_price",
    "final_position_value_usdt", "open_position_at_period_end", "risk_limit_triggered",
  ];
  if (!hasExactKeys(run.metrics, metricKeys)
    || !["initial_equity_usdt", "ending_equity_usdt", "hypothetical_return_fraction", "max_drawdown_fraction", "total_fees_usdt", "final_cash_usdt", "final_position_quantity", "final_mark_price", "final_position_value_usdt"].every((key) => isFiniteNumber(run.metrics[key]))
    || run.metrics.initial_equity_usdt !== INITIAL_CASH
    || run.metrics.ending_equity_usdt <= 0
    || run.metrics.hypothetical_return_fraction <= -1
    || run.metrics.max_drawdown_fraction < 0 || run.metrics.max_drawdown_fraction > 1
    || run.metrics.total_fees_usdt < 0 || run.metrics.final_cash_usdt < 0
    || run.metrics.final_position_quantity < 0 || run.metrics.final_mark_price <= 0 || run.metrics.final_position_value_usdt < 0
    || !Number.isSafeInteger(run.metrics.fill_count) || run.metrics.fill_count !== run.fills.length
    || !Number.isSafeInteger(run.metrics.entry_count) || !Number.isSafeInteger(run.metrics.exit_count)
    || !Number.isSafeInteger(run.metrics.bars_held) || run.metrics.bars_held < 0 || run.metrics.bars_held > RESEARCH_LAB_MAX_CANDLES
    || typeof run.metrics.open_position_at_period_end !== "boolean" || typeof run.metrics.risk_limit_triggered !== "boolean"
    || !isCanonicalUtc(run.metrics.max_drawdown_peak_timestamp_utc) || !isCanonicalUtc(run.metrics.max_drawdown_trough_timestamp_utc)
    || !approximatelyEqual(run.metrics.hypothetical_return_fraction, run.metrics.ending_equity_usdt / INITIAL_CASH - 1)
    || !approximatelyEqual(run.metrics.final_position_value_usdt, run.metrics.final_position_quantity * run.metrics.final_mark_price)
    || !approximatelyEqual(run.metrics.ending_equity_usdt, run.metrics.final_cash_usdt + run.metrics.final_position_value_usdt)
    || run.metrics.open_position_at_period_end !== (run.metrics.final_position_quantity > EPSILON)) return false;

  if (run.time_segments.length !== 2) return false;
  const segmentKeys = ["id", "start_timestamp_utc", "end_timestamp_utc", "starting_equity_usdt", "ending_equity_usdt", "hypothetical_return_fraction", "max_drawdown_fraction"];
  const [inSample, forward] = run.time_segments;
  if (!hasExactKeys(inSample, segmentKeys) || !hasExactKeys(forward, segmentKeys)
    || inSample.id !== "EARLIER_IN_SAMPLE_EXPLORATORY" || forward.id !== "FORWARD_SEGMENT_UNSEALED"
    || inSample.start_timestamp_utc !== new Date(startMs).toISOString()
    || inSample.end_timestamp_utc !== new Date(startMs + splitIndex * RESEARCH_LAB_INTERVAL_MS - 1).toISOString()
    || forward.start_timestamp_utc !== new Date(startMs + splitIndex * RESEARCH_LAB_INTERVAL_MS).toISOString()
    || forward.end_timestamp_utc !== new Date(periodEndMs - 1).toISOString()
    || ![inSample, forward].every((segment) => ["starting_equity_usdt", "ending_equity_usdt", "hypothetical_return_fraction", "max_drawdown_fraction"].every((key) => isFiniteNumber(segment[key])))
    || [inSample, forward].some((segment) => segment.starting_equity_usdt <= 0 || segment.ending_equity_usdt <= 0
      || segment.hypothetical_return_fraction <= -1 || segment.max_drawdown_fraction < 0 || segment.max_drawdown_fraction > 1)) return false;
  if (!approximatelyEqual(inSample.starting_equity_usdt, INITIAL_CASH)
    || !approximatelyEqual(inSample.ending_equity_usdt, forward.starting_equity_usdt)
    || !approximatelyEqual(forward.ending_equity_usdt, run.metrics.ending_equity_usdt)
    || !approximatelyEqual(inSample.hypothetical_return_fraction, inSample.ending_equity_usdt / INITIAL_CASH - 1)
    || !approximatelyEqual(forward.hypothetical_return_fraction, forward.starting_equity_usdt > 0 ? forward.ending_equity_usdt / forward.starting_equity_usdt - 1 : 0)
    || !approximatelyEqual((1 + inSample.hypothetical_return_fraction) * (1 + forward.hypothetical_return_fraction), 1 + run.metrics.hypothetical_return_fraction)) return false;

  let state = "FLAT";
  let fees = 0;
  let cash = INITIAL_CASH;
  let heldQuantity = 0;
  let previousExecution = -1;
  let entryCount = 0;
  let exitCount = 0;
  for (const fill of run.fills) {
    if (!hasExactKeys(fill, [
      "side", "reason", "signal_timestamp_utc", "signal_open_time_ms", "signal_close_time_ms", "execution_timestamp_utc",
      "execution_open_time_ms", "execution_delay_ms", "observed_open_price", "hypothetical_fill_price", "quantity",
      "notional_usdt", "fee_usdt",
    ]) || !["BUY", "SELL"].includes(fill.side)
      || !["SMA_CROSSOVER_UP", "SMA_CROSSOVER_DOWN", "MAX_DRAWDOWN_LIMIT"].includes(fill.reason)
      || !Number.isSafeInteger(fill.signal_open_time_ms) || !Number.isSafeInteger(fill.signal_close_time_ms)
      || !Number.isSafeInteger(fill.execution_open_time_ms) || fill.signal_close_time_ms !== fill.signal_open_time_ms + RESEARCH_LAB_INTERVAL_MS - 1
      || fill.execution_open_time_ms !== fill.signal_close_time_ms + 1 || fill.execution_delay_ms !== 0
      || fill.execution_open_time_ms <= previousExecution || fill.signal_open_time_ms < startMs
      || (fill.signal_open_time_ms - startMs) % RESEARCH_LAB_INTERVAL_MS !== 0
      || fill.execution_open_time_ms < startMs + RESEARCH_LAB_INTERVAL_MS || fill.execution_open_time_ms >= periodEndMs
      || fill.signal_timestamp_utc !== new Date(fill.signal_close_time_ms).toISOString()
      || fill.execution_timestamp_utc !== new Date(fill.execution_open_time_ms).toISOString()
      || !["observed_open_price", "hypothetical_fill_price", "quantity", "notional_usdt", "fee_usdt"].every((key) => isFiniteNumber(fill[key]))
      || fill.observed_open_price <= 0 || fill.hypothetical_fill_price <= 0 || fill.quantity <= 0 || fill.notional_usdt <= 0 || fill.fee_usdt < 0
      || !approximatelyEqual(fill.hypothetical_fill_price, rounded(fill.observed_open_price * (fill.side === "BUY" ? 1 + config.slippage_bps / 10_000 : 1 - config.slippage_bps / 10_000)))
      || !approximatelyEqual(fill.notional_usdt, fill.quantity * fill.hypothetical_fill_price)
      || !approximatelyEqual(fill.fee_usdt, fill.notional_usdt * config.fee_bps / 10_000)) return false;
    previousExecution = fill.execution_open_time_ms;
    fees += fill.fee_usdt;
    if (fill.side === "BUY") {
      if (state !== "FLAT" || fill.reason !== "SMA_CROSSOVER_UP") return false;
      state = "LONG";
      heldQuantity = fill.quantity;
      cash -= fill.notional_usdt + fill.fee_usdt;
      entryCount += 1;
    } else {
      if (state !== "LONG" || !["SMA_CROSSOVER_DOWN", "MAX_DRAWDOWN_LIMIT"].includes(fill.reason)
        || !approximatelyEqual(fill.quantity, heldQuantity)) return false;
      state = "FLAT";
      heldQuantity = 0;
      cash += fill.notional_usdt - fill.fee_usdt;
      exitCount += 1;
    }
    if (cash < -1e-6) return false;
  }
  if (state === "LONG" !== run.metrics.open_position_at_period_end
    || !approximatelyEqual(heldQuantity, run.metrics.final_position_quantity)
    || !approximatelyEqual(Math.max(0, cash), run.metrics.final_cash_usdt)
    || !approximatelyEqual(fees, run.metrics.total_fees_usdt)
    || entryCount !== run.metrics.entry_count || exitCount !== run.metrics.exit_count) return false;

  if (run.risk_limit_event !== null) {
    const event = run.risk_limit_event;
    if (!hasExactKeys(event, ["status", "signal_timestamp_utc", "signal_open_time_ms", "signal_close_time_ms", "observed_drawdown_fraction", "threshold_fraction", "flattening_timing"])
      || event.status !== "TRIGGERED" || event.flattening_timing !== "NEXT_OBSERVED_CANDLE_OPEN"
      || !Number.isSafeInteger(event.signal_open_time_ms) || event.signal_close_time_ms !== event.signal_open_time_ms + RESEARCH_LAB_INTERVAL_MS - 1
      || event.signal_open_time_ms < startMs || event.signal_open_time_ms >= periodEndMs
      || (event.signal_open_time_ms - startMs) % RESEARCH_LAB_INTERVAL_MS !== 0
      || event.signal_timestamp_utc !== new Date(event.signal_close_time_ms).toISOString()
      || !isFiniteNumber(event.observed_drawdown_fraction) || event.observed_drawdown_fraction < config.max_drawdown_fraction
      || event.observed_drawdown_fraction > run.metrics.max_drawdown_fraction
      || event.threshold_fraction !== config.max_drawdown_fraction || !run.metrics.risk_limit_triggered) return false;
  } else if (run.metrics.risk_limit_triggered || run.fills.some(/** @param {Record<string, any>} fill */ (fill) => fill.reason === "MAX_DRAWDOWN_LIMIT")) return false;
  if (run.metrics.risk_limit_triggered !== (run.risk_limit_event !== null)) return false;

  if (run.unfilled_signal !== null) {
    const signal = run.unfilled_signal;
    if (!hasExactKeys(signal, ["action", "reason", "signal_timestamp_utc", "signal_open_time_ms", "signal_close_time_ms", "status"])
      || !["BUY", "SELL"].includes(signal.action) || !["SMA_CROSSOVER_UP", "SMA_CROSSOVER_DOWN", "MAX_DRAWDOWN_LIMIT"].includes(signal.reason)
      || signal.status !== "NO_NEXT_OBSERVED_CANDLE" || signal.signal_open_time_ms !== periodEndMs - RESEARCH_LAB_INTERVAL_MS
      || signal.signal_close_time_ms !== periodEndMs - 1 || signal.signal_timestamp_utc !== new Date(periodEndMs - 1).toISOString()
      || (signal.action === "BUY" && signal.reason !== "SMA_CROSSOVER_UP")
      || (signal.action === "SELL" && !["SMA_CROSSOVER_DOWN", "MAX_DRAWDOWN_LIMIT"].includes(signal.reason))) return false;
    if ((signal.action === "BUY" && (run.metrics.open_position_at_period_end || run.metrics.risk_limit_triggered))
      || (signal.action === "SELL" && !run.metrics.open_position_at_period_end)) return false;
  }
  if (run.metrics.risk_limit_triggered) {
    const flatten = run.fills.find(/** @param {Record<string, any>} fill */ (fill) => fill.reason === "MAX_DRAWDOWN_LIMIT");
    if (flatten) {
      if (run.fills.at(-1) !== flatten || run.unfilled_signal !== null
        || flatten.signal_open_time_ms !== run.risk_limit_event.signal_open_time_ms
        || flatten.signal_close_time_ms !== run.risk_limit_event.signal_close_time_ms) return false;
    } else if (run.risk_limit_event.signal_close_time_ms !== periodEndMs - 1
      || run.unfilled_signal?.reason !== "MAX_DRAWDOWN_LIMIT"
      || run.unfilled_signal.signal_open_time_ms !== run.risk_limit_event.signal_open_time_ms) return false;
  }

  if (run.daily_equity_curve.length !== 30) return false;
  for (let index = 0; index < run.daily_equity_curve.length; index += 1) {
    const point = run.daily_equity_curve[index];
    const dayStart = startMs + index * 86_400_000;
    if (!hasExactKeys(point, ["date_utc", "source_close_time_ms", "equity_usdt", "drawdown_fraction"])
      || point.date_utc !== new Date(dayStart).toISOString().slice(0, 10)
      || point.source_close_time_ms !== dayStart + 86_400_000 - 1
      || !isFiniteNumber(point.equity_usdt) || point.equity_usdt <= 0
      || !isFiniteNumber(point.drawdown_fraction) || point.drawdown_fraction < 0 || point.drawdown_fraction > 1) return false;
  }
  if (!approximatelyEqual(run.daily_equity_curve.at(-1).equity_usdt, run.metrics.ending_equity_usdt)) return false;

  const parameterGrid = [
    { parameter: "fast_period", value: Math.max(2, config.fast_period - 2) },
    { parameter: "fast_period", value: Math.min(100, config.fast_period + 2) },
    { parameter: "slow_period", value: Math.max(3, config.slow_period - 5) },
    { parameter: "slow_period", value: Math.min(500, config.slow_period + 5) },
  ];
  if (run.parameter_sensitivity.length !== parameterGrid.length) return false;
  for (let index = 0; index < parameterGrid.length; index += 1) {
    const candidate = parameterGrid[index];
    const result = run.parameter_sensitivity[index];
    if (!isRecord(result) || result.parameter !== candidate.parameter || result.value !== candidate.value) return false;
    if (config.fast_period >= config.slow_period) return false;
    const candidateConfig = { ...config, [candidate.parameter]: candidate.value };
    if (candidateConfig.fast_period >= candidateConfig.slow_period) {
      if (!hasExactKeys(result, ["parameter", "value", "status", "reason_code"]) || result.status !== "BLOCKED" || result.reason_code !== "FAST_PERIOD_MUST_BE_LESS_THAN_SLOW_PERIOD") return false;
    } else if (!hasExactKeys(result, ["parameter", "value", "status", "fast_period", "slow_period", "hypothetical_return_fraction", "max_drawdown_fraction", "fill_count"])
      || result.status !== "AVAILABLE" || result.fast_period !== candidateConfig.fast_period || result.slow_period !== candidateConfig.slow_period
      || !isFiniteNumber(result.hypothetical_return_fraction) || !isFiniteNumber(result.max_drawdown_fraction)
      || !Number.isSafeInteger(result.fill_count) || result.fill_count < 0 || result.fill_count > RESEARCH_LAB_MAX_CANDLES) return false;
  }
  /** @param {number} baseValue */
  const makeBpsGrid = (baseValue) => [...new Set([Math.max(0, baseValue - 5), baseValue, Math.min(100, baseValue + 5)])].sort((left, right) => left - right);
  const feeGrid = makeBpsGrid(config.fee_bps);
  const slippageGrid = makeBpsGrid(config.slippage_bps);
  if (run.fee_slippage_sensitivity.length !== feeGrid.length * slippageGrid.length) return false;
  let gridIndex = 0;
  for (const feeBps of feeGrid) {
    for (const slippageBps of slippageGrid) {
      const row = run.fee_slippage_sensitivity[gridIndex];
      if (!hasExactKeys(row, ["fee_bps", "slippage_bps", "status", "hypothetical_return_fraction", "max_drawdown_fraction", "total_fees_usdt", "fill_count"])
        || row.fee_bps !== feeBps || row.slippage_bps !== slippageBps || row.status !== "AVAILABLE"
        || !isFiniteNumber(row.hypothetical_return_fraction) || !isFiniteNumber(row.max_drawdown_fraction)
        || !isFiniteNumber(row.total_fees_usdt) || row.total_fees_usdt < 0
        || !Number.isSafeInteger(row.fill_count) || row.fill_count < 0 || row.fill_count > RESEARCH_LAB_MAX_CANDLES) return false;
      gridIndex += 1;
    }
  }
  return true;
}

/** @param {unknown} value @param {Record<string, any>} provenance */
function validateDecisionCandleReference(value, provenance) {
  if (!hasExactKeys(value, CANDLE_REFERENCE_KEYS) || !Number.isSafeInteger(value.source_day_index)
    || value.source_day_index < 0 || value.source_day_index >= provenance.source_days.length
    || !Number.isSafeInteger(value.row_index_in_partition) || value.row_index_in_partition < 0 || value.row_index_in_partition >= 288
    || !Number.isSafeInteger(value.source_open_time_ms) || !Number.isSafeInteger(value.source_close_time_ms)) return false;
  const day = provenance.source_days[value.source_day_index];
  if (!day || value.date_utc !== day.date_utc || !/^2026-09-\d{2}$|^2026-10-\d{2}$/.test(value.date_utc)) return false;
  const expectedOpen = Date.parse(`${value.date_utc}T00:00:00.000Z`) + value.row_index_in_partition * RESEARCH_LAB_INTERVAL_MS;
  return value.source_open_time_ms === expectedOpen
    && value.source_close_time_ms === expectedOpen + RESEARCH_LAB_INTERVAL_MS - 1;
}

/** @param {Record<string, any>} run */
function validateDecisionTrace(run) {
  const trace = run.decision_trace;
  if (!hasExactKeys(trace, ["schema_version", "events"])
    || trace.schema_version !== RESEARCH_LAB_DECISION_TRACE_SCHEMA
    || !Array.isArray(trace.events) || trace.events.length > RESEARCH_LAB_MAX_DECISION_EVENTS) return false;
  const provenance = run.dataset_provenance;
  const matchedFillIndexes = new Set();
  let previousSourceOpen = -1;
  let previousSourcePriority = -1;
  let riskEventCount = 0;
  let unfilledEventCount = 0;
  const candidateSourceOpens = new Set();
  let fillStateIndex = 0;
  let stateAtDecision = "FLAT";
  const riskOpen = run.risk_limit_event?.signal_open_time_ms ?? null;
  const startMs = Date.parse(run.evaluation_period.start_utc);

  for (let index = 0; index < trace.events.length; index += 1) {
    const event = trace.events[index];
    if (!hasExactKeys(event, DECISION_TRACE_EVENT_KEYS) || event.sequence !== index + 1
      || !["CROSSOVER_CANDIDATE", "RISK_TRIGGER"].includes(event.event_type)
      || !isCanonicalUtc(event.decision_time_utc) || !isCanonicalUtc(event.disposition_time_utc)
      || Date.parse(event.disposition_time_utc) < Date.parse(event.decision_time_utc)
      || !validateDecisionCandleReference(event.source_candle, provenance)
      || event.decision_time_utc !== new Date(event.source_candle.source_close_time_ms).toISOString()
      || event.source_candle.source_open_time_ms < startMs
      || event.source_candle.source_open_time_ms >= startMs + RESEARCH_LAB_MAX_CANDLES * RESEARCH_LAB_INTERVAL_MS
      || !["FILLED", "UNFILLED", "SUPPRESSED"].includes(event.disposition)
      || !(event.fill_index === null || Number.isSafeInteger(event.fill_index))
      || !(event.execution_candle === null || validateDecisionCandleReference(event.execution_candle, provenance))
      || !(event.unfilled_status === null || event.unfilled_status === "NO_NEXT_OBSERVED_CANDLE")) return false;

    const sourceOpen = event.source_candle.source_open_time_ms;
    const sourceIndex = (sourceOpen - startMs) / RESEARCH_LAB_INTERVAL_MS;
    const priority = event.event_type === "RISK_TRIGGER" ? 0 : 1;
    if (!Number.isSafeInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= RESEARCH_LAB_MAX_CANDLES
      || sourceOpen < previousSourceOpen || (sourceOpen === previousSourceOpen && priority < previousSourcePriority)) return false;
    previousSourceOpen = sourceOpen;
    previousSourcePriority = priority;

    if (event.event_type === "CROSSOVER_CANDIDATE") {
      if (![
        "ENTER_LONG", "EXIT_LONG",
      ].includes(event.action)
        || event.reason_code !== (event.action === "ENTER_LONG" ? "SMA_CROSSOVER_UP" : "SMA_CROSSOVER_DOWN")
        || !["ENTRY_QUEUED", "EXIT_QUEUED", "ALREADY_LONG", "ALREADY_FLAT", "RISK_LIMIT_HALTED"].includes(event.decision_reason_code)
        || event.risk_observation !== null || candidateSourceOpens.has(sourceOpen)) return false;
      candidateSourceOpens.add(sourceOpen);
      const expectedRiskDisposition = riskOpen === null || sourceOpen < riskOpen
        ? "NOT_TRIGGERED"
        : sourceOpen === riskOpen ? "TRIGGERED_THIS_CANDLE" : "HALTED_PREVIOUSLY";
      if (event.risk_disposition !== expectedRiskDisposition) return false;
      while (fillStateIndex < run.fills.length && run.fills[fillStateIndex].execution_open_time_ms <= sourceOpen) {
        stateAtDecision = run.fills[fillStateIndex].side === "BUY" ? "LONG" : "FLAT";
        fillStateIndex += 1;
      }
      if (event.decision_reason_code === "ENTRY_QUEUED" && (event.action !== "ENTER_LONG" || stateAtDecision !== "FLAT" || expectedRiskDisposition !== "NOT_TRIGGERED")) return false;
      if (event.decision_reason_code === "EXIT_QUEUED" && (event.action !== "EXIT_LONG" || stateAtDecision !== "LONG" || expectedRiskDisposition !== "NOT_TRIGGERED")) return false;
      if (event.decision_reason_code === "ALREADY_LONG" && (event.action !== "ENTER_LONG" || stateAtDecision !== "LONG" || expectedRiskDisposition !== "NOT_TRIGGERED")) return false;
      if (event.decision_reason_code === "ALREADY_FLAT" && (event.action !== "EXIT_LONG" || stateAtDecision !== "FLAT" || expectedRiskDisposition !== "NOT_TRIGGERED")) return false;
      if (event.decision_reason_code === "RISK_LIMIT_HALTED" && expectedRiskDisposition === "NOT_TRIGGERED") return false;
      if (event.decision_reason_code === "RISK_LIMIT_HALTED") {
        if (event.disposition !== "SUPPRESSED" || event.disposition_time_utc !== event.decision_time_utc
          || event.fill_index !== null || event.execution_candle !== null || event.unfilled_status !== null) return false;
      } else if (event.decision_reason_code === "ALREADY_LONG" || event.decision_reason_code === "ALREADY_FLAT") {
        if (event.disposition !== "SUPPRESSED" || event.disposition_time_utc !== event.decision_time_utc
          || event.fill_index !== null || event.execution_candle !== null || event.unfilled_status !== null) return false;
      } else if (!validateDecisionDisposition(event, run, matchedFillIndexes, sourceOpen,
        event.action === "ENTER_LONG" ? "BUY" : "SELL",
        event.action === "ENTER_LONG" ? "SMA_CROSSOVER_UP" : "SMA_CROSSOVER_DOWN")) return false;
    } else {
      riskEventCount += 1;
      if (riskEventCount > 1 || event.action !== "FLATTEN_LONG" || event.reason_code !== "MAX_DRAWDOWN_LIMIT"
        || event.decision_reason_code !== "DRAWDOWN_TRIGGERED" || event.risk_disposition !== "TRIGGERED_AND_HALTED"
        || !hasExactKeys(event.risk_observation, ["observed_drawdown_fraction", "threshold_fraction", "flattening_timing"])
        || event.risk_observation.threshold_fraction !== run.config.max_drawdown_fraction
        || event.risk_observation.flattening_timing !== "NEXT_OBSERVED_CANDLE_OPEN"
        || !isFiniteNumber(event.risk_observation.observed_drawdown_fraction)
        || !run.risk_limit_event || sourceOpen !== run.risk_limit_event.signal_open_time_ms
        || event.risk_observation.observed_drawdown_fraction !== run.risk_limit_event.observed_drawdown_fraction
        || event.risk_observation.threshold_fraction !== run.risk_limit_event.threshold_fraction
        || event.disposition === "SUPPRESSED") return false;
      if (!validateDecisionDisposition(event, run, matchedFillIndexes, sourceOpen, "SELL", "MAX_DRAWDOWN_LIMIT")) return false;
    }

    if (event.disposition === "UNFILLED") unfilledEventCount += 1;
  }

  if ((run.risk_limit_event === null) !== (riskEventCount === 0)
    || (run.unfilled_signal === null) !== (unfilledEventCount === 0)
    || unfilledEventCount > 1 || matchedFillIndexes.size !== run.fills.length) return false;
  return true;
}

/** @param {Record<string, any>} event @param {Record<string, any>} run @param {Set<number>} matchedFillIndexes @param {number} sourceOpen @param {string} side @param {string} reason */
function validateDecisionDisposition(event, run, matchedFillIndexes, sourceOpen, side, reason) {
  if (event.disposition === "FILLED") {
    if (!Number.isSafeInteger(event.fill_index) || event.fill_index < 0 || event.fill_index >= run.fills.length
      || matchedFillIndexes.has(event.fill_index) || event.unfilled_status !== null || !event.execution_candle) return false;
    const fill = run.fills[event.fill_index];
    if (fill.side !== side || fill.reason !== reason || fill.signal_open_time_ms !== sourceOpen
      || fill.execution_open_time_ms !== event.execution_candle.source_open_time_ms
      || fill.execution_timestamp_utc !== event.disposition_time_utc
      || event.execution_candle.source_close_time_ms < event.source_candle.source_close_time_ms) return false;
    matchedFillIndexes.add(event.fill_index);
    return true;
  }
  if (event.disposition !== "UNFILLED" || event.fill_index !== null || event.execution_candle !== null
    || event.unfilled_status !== "NO_NEXT_OBSERVED_CANDLE"
    || event.source_candle.source_open_time_ms !== Date.parse(run.evaluation_period.end_utc_exclusive) - RESEARCH_LAB_INTERVAL_MS
    || event.disposition_time_utc !== new Date(Date.parse(run.evaluation_period.end_utc_exclusive) - 1).toISOString()) return false;
  const unfilled = run.unfilled_signal;
  const expectedAction = side === "BUY" ? "BUY" : "SELL";
  return unfilled !== null && unfilled.action === expectedAction && unfilled.reason === reason
    && unfilled.signal_open_time_ms === sourceOpen && unfilled.signal_timestamp_utc === event.decision_time_utc
    && unfilled.status === event.unfilled_status;
}

/** @param {Record<string, any>} run */
function validateStoredDigest(run) {
  try {
    const output = Object.fromEntries(Object.entries(run).filter(([key]) => !["schema_version", "run_id", "output_sha256"].includes(key)));
    if (researchSha256(output) !== run.output_sha256) return false;
    const identity = {
      classification: run.classification,
      dataset_id: run.dataset_provenance.dataset_id,
      catalog_sha256: run.dataset_provenance.catalog_sha256,
      normalized_candles_sha256: run.dataset_provenance.normalized_candles_sha256,
      period_start_utc: run.evaluation_period.start_utc,
      period_end_utc_exclusive: run.evaluation_period.end_utc_exclusive,
      strategy_id: run.strategy.id,
      strategy_version: run.strategy.version,
      config: run.config,
      execution_model: run.execution_model,
      split_policy: run.sample_assessment,
    };
    const expectedId = researchSha256(run.schema_version === RESEARCH_LAB_SCHEMA_V2
      ? { schema_version: RESEARCH_LAB_SCHEMA_V2, ...identity }
      : identity);
    return expectedId === run.run_id;
  } catch {
    return false;
  }
}

/** @param {Record<string, any>} run */
export function summarizeResearchRun(run) {
  if (!validateResearchRun(run)) throw new ResearchLabModelError("RESEARCH_LAB_STORED_RUN_INVALID");
  return {
    run_id: run.run_id,
    output_sha256: run.output_sha256,
    dataset_id: run.dataset_provenance.dataset_id,
    config: run.config,
    evaluation_period: run.evaluation_period,
    metrics: run.metrics,
  };
}

/** @param {unknown} value @returns {string} */
export function serializeResearchRunReportMarkdown(value) {
  if (!validateResearchRun(value)) throw new ResearchLabModelError("RESEARCH_LAB_STORED_RUN_INVALID");
  const run = /** @type {Record<string, any>} */ (value);
  const cell = (/** @type {unknown} */ item) => markdownReportText(item);
  const tableRow = (/** @type {unknown[]} */ items) => `| ${items.map(cell).join(" | ")} |`;
  const fraction = (/** @type {number} */ item) => `${item} fraction (${(item * 100).toFixed(6)}%)`;
  const lines = [
    "# Quant Observatory — Research Run Report",
    "",
    `**Classification: ${markdownReportCode(run.classification)}**`,
    "",
    "This report describes a validated, deterministic offline simulation over admitted historical public market data. It is not realized PnL, an engine backtest, a live result, a trading signal, or a recommendation. No order or market-data collection was activated.",
    "",
    "## Run identity",
    "",
    `- Schema: ${markdownReportCode(run.schema_version)}`,
    `- Run ID: ${markdownReportCode(run.run_id)}`,
    `- Output SHA-256: ${markdownReportCode(run.output_sha256)}`,
    "- Integrity meaning: the stored run passed the Observatory's schema, semantic, and unkeyed digest checks when this report was serialized. The digest is not a signature or tamper-proof attestation.",
    "- Run creation timestamp: UNKNOWN; the run schema does not record one.",
    "",
    "## Dataset and source provenance",
    "",
    `- Dataset: ${markdownReportCode(run.dataset_provenance.dataset_id)}`,
    `- Market: ${markdownReportText(run.dataset_provenance.symbol)} / ${markdownReportText(run.dataset_provenance.interval)}`,
    `- Period: ${markdownReportCode(run.dataset_provenance.period_start_utc)} through (exclusive) ${markdownReportCode(run.dataset_provenance.period_end_utc_exclusive)}`,
    `- Coverage: ${run.dataset_provenance.observed_rows} observed rows / ${run.dataset_provenance.expected_rows} expected rows; complete=${run.dataset_provenance.complete}`,
    `- Source host: ${markdownReportCode(run.dataset_provenance.source_host)}`,
    `- License and use scope: ${markdownReportText(run.dataset_provenance.source_license)}; ${markdownReportText(run.dataset_provenance.source_use_scope)}`,
    `- Catalog SHA-256: ${markdownReportCode(run.dataset_provenance.catalog_sha256)}`,
    `- Normalized candles SHA-256: ${markdownReportCode(run.dataset_provenance.normalized_candles_sha256)}`,
    "- Source publication timestamp: UNKNOWN; it is not part of this run's provenance contract.",
    "",
    `The ${run.dataset_provenance.source_days.length} per-day source references below are copied from the validated run manifest. A source reference proves which local manifest fields were bound to this run; it does not establish venue execution or engine activity.`,
    "",
    ...run.dataset_provenance.source_days.flatMap((/** @type {Record<string, any>} */ day) => [
      `### ${markdownReportText(day.date_utc)} — ${markdownReportText(day.status)}`,
      "",
      `- Archive URL: ${markdownReportCode(day.archive_url)}`,
      `- Archive SHA-256: ${markdownReportCode(day.archive_sha256)}`,
      `- Publisher checksum URL: ${markdownReportCode(day.checksum_url)}`,
      `- Publisher SHA-256: ${markdownReportCode(day.publisher_checksum_sha256)}`,
      `- Checksum file SHA-256: ${markdownReportCode(day.checksum_file_sha256)}`,
      `- Normalized partition: ${markdownReportCode(day.normalized_partition_path)}`,
      `- Partition SHA-256: ${markdownReportCode(day.normalized_partition_sha256)}`,
      `- Normalized candle SHA-256: ${markdownReportCode(day.normalized_candles_sha256)}`,
      "",
    ]),
    "## Strategy and simulation assumptions",
    "",
    `- Strategy: ${markdownReportText(run.strategy.name)} (${markdownReportCode(run.strategy.id)} version ${markdownReportCode(run.strategy.version)}).`,
    `- Hypothesis: ${markdownReportText(run.strategy.hypothesis)}`,
    `- Signal rule: ${markdownReportText(run.strategy.signal_rule)}`,
    `- Initial state: ${markdownReportText(run.strategy.initial_state)}`,
    `- Warm-up rule: ${markdownReportText(run.warm_up.rule)}`,
    `- Required warm-up bars: ${run.warm_up.bars_required}; first complete SMA timestamp ${markdownReportCode(run.warm_up.first_complete_sma_timestamp_utc)}; earliest comparison ${markdownReportCode(run.warm_up.earliest_crossover_comparison_timestamp_utc)}; warm-up signals ${run.warm_up.signals_during_warm_up}.`,
    "",
    "Execution model:",
    "",
    ...Object.entries(run.execution_model).map(([key, item]) => `- ${markdownReportCode(key)}: ${markdownReportText(item)}`),
    "",
    "Configuration:",
    "",
    ...Object.entries(run.config).map(([key, item]) => `- ${markdownReportCode(key)}: ${item}`),
    "",
    `- Sample assessment: ${markdownReportCode(run.sample_assessment.status)}.`,
    `- Sample caveat: ${markdownReportText(run.sample_assessment.caveat)}`,
    `- OHLCV limitations: ${run.sample_assessment.ohlcv_limitations.map(markdownReportText).join(" ")}`,
    "",
    "## Hypothetical results",
    "",
    tableRow(["Measure", "Validated value"]),
    tableRow(["---", "---"]),
    tableRow(["Initial equity (USDT)", run.metrics.initial_equity_usdt]),
    tableRow(["Ending close-marked equity (USDT)", run.metrics.ending_equity_usdt]),
    tableRow(["Hypothetical return", fraction(run.metrics.hypothetical_return_fraction)]),
    tableRow(["Maximum close-marked portfolio drawdown", fraction(run.metrics.max_drawdown_fraction)]),
    tableRow(["Drawdown peak source time", run.metrics.max_drawdown_peak_timestamp_utc]),
    tableRow(["Drawdown trough source time", run.metrics.max_drawdown_trough_timestamp_utc]),
    tableRow(["Total assumed fees (USDT)", run.metrics.total_fees_usdt]),
    tableRow(["Hypothetical fills / entries / exits", `${run.metrics.fill_count} / ${run.metrics.entry_count} / ${run.metrics.exit_count}`]),
    tableRow(["Bars held", run.metrics.bars_held]),
    tableRow(["Final cash (USDT)", run.metrics.final_cash_usdt]),
    tableRow(["Final position quantity", run.metrics.final_position_quantity]),
    tableRow(["Final mark price (USDT)", run.metrics.final_mark_price]),
    tableRow(["Final position value (USDT)", run.metrics.final_position_value_usdt]),
    tableRow(["Period-end position", run.metrics.open_position_at_period_end ? "OPEN — marked at final close; no final exit fee" : "FLAT"]),
    tableRow(["Risk-limit trigger", run.metrics.risk_limit_triggered ? "TRIGGERED" : "NOT TRIGGERED"]),
    "",
    "The portfolio drawdown above belongs to this hypothetical simulation. It is not market-price drawdown or a live/engine portfolio result. A risk trigger is not a guaranteed maximum loss.",
    "",
    "### Chronological segments",
    "",
    tableRow(["Segment", "Start (source time)", "End (source time)", "Starting equity", "Ending equity", "Hypothetical return", "Max drawdown"]),
    tableRow(["---", "---", "---", "---:", "---:", "---:", "---:"]),
    ...run.time_segments.map((/** @type {Record<string, any>} */ segment) => tableRow([
      segment.id,
      segment.start_timestamp_utc,
      segment.end_timestamp_utc,
      segment.starting_equity_usdt,
      segment.ending_equity_usdt,
      fraction(segment.hypothetical_return_fraction),
      fraction(segment.max_drawdown_fraction),
    ])),
    "",
    `Forward segment status: ${markdownReportCode(run.sample_assessment.forward_segment_status)}. It is not an independently validated out-of-sample result. No parameter is automatically selected or called validated.`,
    "",
    "### Parameter sensitivity",
    "",
    tableRow(["Parameter", "Value", "Status", "Fast / slow", "Hypothetical return", "Max drawdown", "Reason"]),
    tableRow(["---", "---:", "---", "---", "---:", "---:", "---"]),
    ...run.parameter_sensitivity.map((/** @type {Record<string, any>} */ item) => tableRow([
      item.parameter,
      item.value,
      item.status,
      item.fast_period === undefined ? "UNKNOWN" : `${item.fast_period} / ${item.slow_period}`,
      item.hypothetical_return_fraction === undefined ? "UNKNOWN" : fraction(item.hypothetical_return_fraction),
      item.max_drawdown_fraction === undefined ? "UNKNOWN" : fraction(item.max_drawdown_fraction),
      item.reason_code ?? "—",
    ])),
    "",
    "### Fee and slippage sensitivity",
    "",
    tableRow(["Fee (bps)", "Slippage (bps)", "Status", "Hypothetical return", "Max drawdown", "Total assumed fees (USDT)", "Fills"]),
    tableRow(["---:", "---:", "---", "---:", "---:", "---:", "---:"]),
    ...run.fee_slippage_sensitivity.map((/** @type {Record<string, any>} */ item) => tableRow([
      item.fee_bps,
      item.slippage_bps,
      item.status,
      fraction(item.hypothetical_return_fraction),
      fraction(item.max_drawdown_fraction),
      item.total_fees_usdt,
      item.fill_count,
    ])),
    "",
    "### Daily close-marked curve",
    "",
    tableRow(["UTC date", "Source close time", "Equity (USDT)", "Drawdown fraction"]),
    tableRow(["---", "---", "---:", "---:"]),
    ...run.daily_equity_curve.map((/** @type {Record<string, any>} */ point) => tableRow([
      point.date_utc,
      new Date(point.source_close_time_ms).toISOString(),
      point.equity_usdt,
      fraction(point.drawdown_fraction),
    ])),
    "",
    "### Hypothetical fills",
    "",
    `All ${run.fills.length} validated fills are listed. Signal timestamps refer to completed candles; modeled execution uses the next observed candle open. These are simulator records, not actual orders or fills.`,
    "",
    tableRow(["Side", "Reason", "Signal close (source time)", "Next open (source time)", "Observed open", "Hypothetical fill", "Quantity", "Notional (USDT)", "Assumed fee (USDT)"]),
    tableRow(["---", "---", "---", "---", "---:", "---:", "---:", "---:", "---:"]),
    ...run.fills.map((/** @type {Record<string, any>} */ fill) => tableRow([
      fill.side,
      fill.reason,
      fill.signal_timestamp_utc,
      fill.execution_timestamp_utc,
      fill.observed_open_price,
      fill.hypothetical_fill_price,
      fill.quantity,
      fill.notional_usdt,
      fill.fee_usdt,
    ])),
    "",
    `Unfilled final signal: ${run.unfilled_signal === null ? "EMPTY" : `${run.unfilled_signal.action} / ${run.unfilled_signal.reason} / ${run.unfilled_signal.status} at ${run.unfilled_signal.signal_timestamp_utc}`}.`,
    `Risk-limit event: ${run.risk_limit_event === null ? "EMPTY" : `TRIGGERED at ${run.risk_limit_event.signal_timestamp_utc}; observed drawdown ${fraction(run.risk_limit_event.observed_drawdown_fraction)}; flattening ${run.risk_limit_event.flattening_timing}`}.`,
    "",
    "## Interpretation limits",
    "",
    "This report is derived from the saved, digest-validated run manifest and its pinned local provenance. It contains no engine-provided strategy, runtime, order, fill, or realized-outcome evidence. The 30-day, single-instrument OHLCV sample does not establish profitability or deployment suitability. It does not include bid/ask spread, order-book depth, queue position, latency, funding, liquidations, or intrabar path. Configured fees and slippage are assumptions; adjusted hypothetical fills may lie outside the observed candle range. Any open position is marked at the final close without invented exit costs.",
    "",
    "No export timestamp is included. Timestamps in this report are only the source candle or simulation timestamps stored in the validated run.",
    "",
  ];
  if (run.schema_version === RESEARCH_LAB_SCHEMA_V2) {
    const traceLines = [
      "## Decision trace",
      "",
      `The ${run.decision_trace.events.length} ordered events below are deterministic simulator decisions. Candle references resolve by UTC date, row index, and validated normalized-partition SHA-256; they do not describe engine activity or actual orders.`,
      "",
      tableRow(["#", "Decision time", "Action / reason", "Risk disposition", "Outcome", "Source candle", "Execution candle"]),
      tableRow(["---:", "---", "---", "---", "---", "---", "---"]),
      ...run.decision_trace.events.map((/** @type {Record<string, any>} */ event) => {
        const sourceDay = run.dataset_provenance.source_days[event.source_candle.source_day_index];
        const execution = event.execution_candle
          ? `${event.execution_candle.date_utc} row ${event.execution_candle.row_index_in_partition}, ${new Date(event.execution_candle.source_open_time_ms).toISOString()} open; ${sourceDayForReference(run, event.execution_candle).normalized_partition_path} SHA-256 ${sourceDayForReference(run, event.execution_candle).normalized_partition_sha256}`
          : "—";
        const riskObservation = event.risk_observation
          ? `; observed drawdown ${fraction(event.risk_observation.observed_drawdown_fraction)} against threshold ${fraction(event.risk_observation.threshold_fraction)}`
          : "";
        const explanation = RESEARCH_LAB_DECISION_REASON_EXPLANATIONS[/** @type {keyof typeof RESEARCH_LAB_DECISION_REASON_EXPLANATIONS} */ (event.decision_reason_code)] ?? "Explanation unavailable.";
        const actionReason = `${event.action} / ${event.reason_code}: ${explanation}`;
        return tableRow([
          event.sequence,
          event.decision_time_utc,
          actionReason,
          `${event.risk_disposition}${riskObservation}`,
          `${event.disposition}${event.fill_index === null ? "" : ` / fill ${event.fill_index + 1}`}${event.unfilled_status ? ` / ${event.unfilled_status}` : ""}`,
          `${event.source_candle.date_utc} row ${event.source_candle.row_index_in_partition}, ${event.source_candle.source_open_time_ms}–${event.source_candle.source_close_time_ms}; ${sourceDay.normalized_partition_path} SHA-256 ${sourceDay.normalized_partition_sha256}`,
          execution,
        ]);
      }),
      "",
      "Trace event order follows decision time. A queued action's disposition records its hypothetical next-open fill or its explicit unfilled status; suppressed candidates remain visible with their reason.",
      "",
    ];
    const interpretationIndex = lines.indexOf("## Interpretation limits");
    lines.splice(interpretationIndex < 0 ? lines.length : interpretationIndex, 0, ...traceLines);
  }
  return lines.join("\n");
}

/** @param {Record<string, any>} run @param {Record<string, any>} reference */
function sourceDayForReference(run, reference) {
  return run.dataset_provenance.source_days[reference.source_day_index];
}

/** @param {unknown} value */
function markdownReportText(value) {
  return String(value).replace(/[\\`*_{}\[\]()#+.!|>~-]/g, "\\$&").replace(/[\r\n]+/g, " ");
}

/** @param {unknown} value */
function markdownReportCode(value) {
  const text = String(value).replace(/[\r\n]+/g, " ");
  const longestRun = Math.max(0, ...Array.from(text.matchAll(/`+/g), (match) => match[0].length));
  const delimiter = "`".repeat(longestRun + 1);
  const padding = text.startsWith("`") || text.endsWith("`") || text.startsWith(" ") || text.endsWith(" ") ? " " : "";
  return `${delimiter}${padding}${text}${padding}${delimiter}`;
}
