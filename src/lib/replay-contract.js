const REPLAY_DATASET_SCHEMA = "qo.replay-dataset.v1";
const REPLAY_WORKSPACE_SCHEMA = "qo.replay-workspace.v1";
/** @typedef {"futures" | "polymarket" | "ov1"} ReplayProjectId */
/** @typedef {"BACKTEST" | "REPLAY" | "SYNTHETIC" | "PAPER" | "LIVE"} ReplaySourceMode */
/** @typedef {{ project_id: ReplayProjectId, engine_id: string, reason_code: string }} ReplayProject */
/** @typedef {{ time_utc: string, open: number, high: number, low: number, close: number, volume: number | null }} ReplayCandle */
/** @typedef {{ event_id: string, kind: string, time_utc: string, sequence: number, associated_candle_time_utc: string | null, source_reference: string }} ReplayEvent */
/** @typedef {ReplayEvent & { association_visibility: "NOT_ASSOCIATED" | "DEFERRED" | "VISIBLE" }} ReplayFrameEvent */
/** @typedef {{ schema_version: "qo.replay-dataset.v1", project_id: ReplayProjectId, engine_id: string, run_id: string, strategy_id: string, strategy_version: string, dataset_id: string, source_mode: ReplaySourceMode, evaluation_window: { start_utc: string, end_utc: string }, source_timezone: string, source_timestamp_utc: string | null, ingested_at_utc: string, resolution: string, source_artifact: { repository_id: string, revision_sha: string, relative_path: string, source_sha256: string }, simulation: { configuration_id: string | null, configuration_sha256: string | null, fill_assumptions: string | null }, candles: ReplayCandle[], events: ReplayEvent[] }} ReplayDataset */
/** @typedef {{ capturedSourceSha256?: string, capturedSourceByteLength?: number, sourcePathAllowlist?: Partial<Record<ReplayProjectId, readonly string[]>> }} ReplayValidationOptions */
const PROJECTS = Object.freeze([
  Object.freeze({ project_id: "futures", engine_id: "adaptive-multi-regime-crypto-futures", reason_code: "NO_APPROVED_HISTORICAL_ARTIFACT" }),
  Object.freeze({ project_id: "polymarket", engine_id: "polymarket-ev-inventory", reason_code: "NO_APPROVED_RUN_OR_EVENT_INSTANCE" }),
  Object.freeze({ project_id: "ov1", engine_id: "ov1-adaptive-volatility-quant", reason_code: "SOURCE_IDENTITY_UNKNOWN" }),
]);
/** @type {ReadonlyMap<ReplayProjectId, ReplayProject>} */
const PROJECT_BY_ID = new Map(PROJECTS.map((project) => [project.project_id, project]));
/** @type {Record<ReplayProjectId, string>} */
const SOURCE_REPOSITORY_IDS = Object.freeze({
  futures: "adaptive-futures",
  polymarket: "polymarket-ev-inventory",
  ov1: "ov1-adaptive-volatility-quant",
});
const SOURCE_MODES = new Set(["BACKTEST", "REPLAY", "SYNTHETIC", "PAPER", "LIVE"]);
/** @type {Readonly<Record<string, number>>} */
const RESOLUTION_MILLISECONDS = Object.freeze({
  "1m": 60_000,
  "5m": 300_000,
  "15m": 900_000,
  "30m": 1_800_000,
  "1h": 3_600_000,
  "4h": 14_400_000,
  "1d": 86_400_000,
});
const EVENT_KINDS = new Set(["DECISION", "ORDER", "FILL", "TRADE", "NOTE"]);
const DATASET_KEYS = [
  "schema_version", "project_id", "engine_id", "run_id", "strategy_id", "strategy_version",
  "dataset_id", "source_mode", "evaluation_window", "source_timezone", "source_timestamp_utc",
  "ingested_at_utc", "resolution", "source_artifact", "simulation", "candles", "events",
];
const ARTIFACT_KEYS = ["repository_id", "revision_sha", "relative_path", "source_sha256"];
const WINDOW_KEYS = ["start_utc", "end_utc"];
const SIMULATION_KEYS = ["configuration_id", "configuration_sha256", "fill_assumptions"];
const CANDLE_KEYS = ["time_utc", "open", "high", "low", "close", "volume"];
const EVENT_KEYS = ["event_id", "kind", "time_utc", "sequence", "associated_candle_time_utc", "source_reference"];
const WORKSPACE_KEYS = ["schema_version", "availability", "reason_code", "projects", "datasets", "selected_dataset_id", "selected_time_utc", "controls_enabled"];
const PROJECT_KEYS = ["project_id", "engine_id", "data_availability", "reason_code"];

/** No historical artifact has been admitted for replay. Keep these arrays empty until a new owner-approved exact source is recorded. */
/** @type {Readonly<Record<ReplayProjectId, readonly string[]>>} */
export const APPROVED_REPLAY_SOURCE_PATHS = Object.freeze({
  futures: Object.freeze([]),
  polymarket: Object.freeze([]),
  ov1: Object.freeze([]),
});

export const REPLAY_LIMITS = Object.freeze({
  maxSourceBytes: 5 * 1024 * 1024,
  maxCandles: 10_000,
  maxEvents: 20_000,
  maxTotalRecords: 25_000,
});

/** @typedef {{ schema_version: "qo.replay-workspace.v1", availability: "UNKNOWN", reason_code: "NO_ELIGIBLE_REPLAY_SOURCE", projects: Array<{project_id: ReplayProjectId, engine_id: string, data_availability: "UNKNOWN", reason_code: string}>, datasets: [], selected_dataset_id: null, selected_time_utc: null, controls_enabled: false }} ReplayWorkspace */

export class ReplayContractError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "ReplayContractError";
    this.code = code;
  }
}

/** @param {unknown} value @returns {value is Record<string, any>} */
function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** @param {Record<string, unknown>} value @param {string[]} keys */
function hasExactKeys(value, keys) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

/** @param {unknown} value */
function isDigest(value) {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}

/** @param {unknown} value */
function isCanonicalUtc(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  try {
    return new Date(value).toISOString() === value;
  } catch {
    return false;
  }
}

/** @param {unknown} value @param {number} maxLength */
function isIdentifier(value, maxLength = 128) {
  return typeof value === "string" && value.length > 0 && value.length <= maxLength
    && /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(value);
}

/** @param {unknown} value */
function isSafeRelativePath(value) {
  if (typeof value !== "string" || value.length < 1 || value.length > 512
    || value.startsWith("/") || value.includes("\\") || value.includes(":")
    || /[\u0000-\u001f\u007f]/.test(value)) return false;
  return value.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

/** @param {unknown} value */
function isTimezone(value) {
  if (typeof value !== "string" || value.length < 1 || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** @param {unknown} value @returns {ReplayWorkspace} */
export function validateReplayWorkspace(value) {
  if (!isPlainRecord(value) || !hasExactKeys(value, WORKSPACE_KEYS)
    || value.schema_version !== REPLAY_WORKSPACE_SCHEMA
    || value.availability !== "UNKNOWN"
    || value.reason_code !== "NO_ELIGIBLE_REPLAY_SOURCE"
    || !Array.isArray(value.projects) || value.projects.length !== PROJECTS.length
    || !Array.isArray(value.datasets) || value.datasets.length !== 0
    || value.selected_dataset_id !== null || value.selected_time_utc !== null
    || value.controls_enabled !== false) {
    throw new ReplayContractError("REPLAY_WORKSPACE_INVALID");
  }
  for (const [index, expected] of PROJECTS.entries()) {
    const project = value.projects[index];
    if (!isPlainRecord(project) || !hasExactKeys(project, PROJECT_KEYS)
      || project.project_id !== expected.project_id
      || project.engine_id !== expected.engine_id
      || project.data_availability !== "UNKNOWN"
      || project.reason_code !== expected.reason_code) {
      throw new ReplayContractError("REPLAY_PROJECT_AVAILABILITY_INVALID");
    }
  }
  return /** @type {ReplayWorkspace} */ (value);
}

/** @returns {ReplayWorkspace} */
export function createReplayWorkspace() {
  return validateReplayWorkspace({
    schema_version: REPLAY_WORKSPACE_SCHEMA,
    availability: "UNKNOWN",
    reason_code: "NO_ELIGIBLE_REPLAY_SOURCE",
    projects: PROJECTS.map(({ project_id, engine_id, reason_code }) => ({
      project_id,
      engine_id,
      data_availability: "UNKNOWN",
      reason_code,
    })),
    datasets: [],
    selected_dataset_id: null,
    selected_time_utc: null,
    controls_enabled: false,
  });
}

/** @param {unknown} value @param {ReplayValidationOptions} [options] @returns {ReplayDataset} */
export function validateReplayDataset(value, options = {}) {
  if (!isPlainRecord(options)) throw new ReplayContractError("REPLAY_VALIDATION_OPTIONS_INVALID");
  if (!isPlainRecord(value) || !hasExactKeys(value, DATASET_KEYS)
    || value.schema_version !== REPLAY_DATASET_SCHEMA) {
    throw new ReplayContractError("REPLAY_DATASET_SCHEMA_INVALID");
  }
  const projectId = value.project_id;
  if (typeof projectId !== "string" || !["futures", "polymarket", "ov1"].includes(projectId)) {
    throw new ReplayContractError("REPLAY_IDENTITY_INVALID");
  }
  const validProjectId = /** @type {ReplayProjectId} */ (projectId);
  const project = PROJECT_BY_ID.get(validProjectId);
  if (!project || value.engine_id !== project.engine_id
    || !isIdentifier(value.run_id) || !isIdentifier(value.strategy_id)
    || !isIdentifier(value.strategy_version) || !isIdentifier(value.dataset_id)
    || !SOURCE_MODES.has(value.source_mode)) {
    throw new ReplayContractError("REPLAY_IDENTITY_INVALID");
  }
  if (!isPlainRecord(value.evaluation_window) || !hasExactKeys(value.evaluation_window, WINDOW_KEYS)
    || !isCanonicalUtc(value.evaluation_window.start_utc)
    || !isCanonicalUtc(value.evaluation_window.end_utc)
    || value.evaluation_window.start_utc >= value.evaluation_window.end_utc) {
    throw new ReplayContractError("REPLAY_WINDOW_INVALID");
  }
  if (!isTimezone(value.source_timezone)
    || !(value.source_timestamp_utc === null || isCanonicalUtc(value.source_timestamp_utc))
    || !isCanonicalUtc(value.ingested_at_utc)
    || typeof value.resolution !== "string"
    || !Object.hasOwn(RESOLUTION_MILLISECONDS, value.resolution)) {
    throw new ReplayContractError("REPLAY_TIME_METADATA_INVALID");
  }
  if (!isPlainRecord(value.source_artifact) || !hasExactKeys(value.source_artifact, ARTIFACT_KEYS)
    || value.source_artifact.repository_id !== SOURCE_REPOSITORY_IDS[validProjectId]
    || typeof value.source_artifact.revision_sha !== "string" || !/^[0-9a-f]{40}$/.test(value.source_artifact.revision_sha)
    || !isSafeRelativePath(value.source_artifact.relative_path)
    || !isDigest(value.source_artifact.source_sha256)) {
    throw new ReplayContractError("REPLAY_SOURCE_PROVENANCE_INVALID");
  }
  const allowlist = options.sourcePathAllowlist ?? APPROVED_REPLAY_SOURCE_PATHS;
  const projectPaths = allowlist[validProjectId];
  if (!Array.isArray(projectPaths) || !projectPaths.includes(value.source_artifact.relative_path)) {
    throw new ReplayContractError("REPLAY_SOURCE_PATH_NOT_ALLOWLISTED");
  }
  if (options.capturedSourceSha256 !== value.source_artifact.source_sha256 || !isDigest(options.capturedSourceSha256)) {
    throw new ReplayContractError("REPLAY_SOURCE_HASH_MISMATCH");
  }
  const sourceByteLength = options.capturedSourceByteLength;
  if (typeof sourceByteLength !== "number" || !Number.isSafeInteger(sourceByteLength) || sourceByteLength < 1
    || sourceByteLength > REPLAY_LIMITS.maxSourceBytes) {
    throw new ReplayContractError("REPLAY_SOURCE_SIZE_INVALID");
  }
  if (!isPlainRecord(value.simulation) || !hasExactKeys(value.simulation, SIMULATION_KEYS)
    || !(value.simulation.configuration_id === null || isIdentifier(value.simulation.configuration_id))
    || !(value.simulation.configuration_sha256 === null || isDigest(value.simulation.configuration_sha256))
    || (value.simulation.configuration_id === null && value.simulation.configuration_sha256 !== null)
    || !(value.simulation.fill_assumptions === null
      || (typeof value.simulation.fill_assumptions === "string" && value.simulation.fill_assumptions.length <= 2000))) {
    throw new ReplayContractError("REPLAY_SIMULATION_PROVENANCE_INVALID");
  }
  if (!Array.isArray(value.candles) || value.candles.length > REPLAY_LIMITS.maxCandles
    || !Array.isArray(value.events) || value.events.length > REPLAY_LIMITS.maxEvents
    || value.candles.length + value.events.length > REPLAY_LIMITS.maxTotalRecords
    || (value.candles.length === 0 && value.events.length === 0)) {
    throw new ReplayContractError("REPLAY_RECORD_LIMIT_INVALID");
  }

  const candleTimes = new Set();
  let previousCandleTime = null;
  for (const candle of value.candles) {
    if (!isPlainRecord(candle) || !hasExactKeys(candle, CANDLE_KEYS) || !isCanonicalUtc(candle.time_utc)) {
      throw new ReplayContractError("REPLAY_CANDLE_INVALID");
    }
    if (candle.time_utc < value.evaluation_window.start_utc || candle.time_utc > value.evaluation_window.end_utc) {
      throw new ReplayContractError("REPLAY_CANDLE_OUTSIDE_WINDOW");
    }
    if (candleTimes.has(candle.time_utc)) throw new ReplayContractError("REPLAY_CANDLE_TIMESTAMP_DUPLICATE");
    if (previousCandleTime !== null && candle.time_utc < previousCandleTime) {
      throw new ReplayContractError("REPLAY_CANDLE_ORDER_INVALID");
    }
    if (![candle.open, candle.high, candle.low, candle.close].every((number) => Number.isFinite(number) && number > 0)
      || candle.high < candle.open || candle.high < candle.close
      || candle.low > candle.open || candle.low > candle.close || candle.low > candle.high
      || !(candle.volume === null || (Number.isFinite(candle.volume) && candle.volume >= 0))) {
      throw new ReplayContractError("REPLAY_CANDLE_VALUE_INVALID");
    }
    candleTimes.add(candle.time_utc);
    previousCandleTime = candle.time_utc;
  }

  const eventIds = new Set();
  let previousEventTime = null;
  let previousSequence = null;
  for (const event of value.events) {
    if (!isPlainRecord(event) || !hasExactKeys(event, EVENT_KEYS)
      || !isIdentifier(event.event_id) || !EVENT_KINDS.has(event.kind)
      || !isCanonicalUtc(event.time_utc) || !Number.isSafeInteger(event.sequence) || event.sequence < 0
      || !(event.associated_candle_time_utc === null || isCanonicalUtc(event.associated_candle_time_utc))
      || !isIdentifier(event.source_reference)) {
      throw new ReplayContractError("REPLAY_EVENT_INVALID");
    }
    if (event.time_utc < value.evaluation_window.start_utc || event.time_utc > value.evaluation_window.end_utc) {
      throw new ReplayContractError("REPLAY_EVENT_OUTSIDE_WINDOW");
    }
    if (eventIds.has(event.event_id)) throw new ReplayContractError("REPLAY_EVENT_ID_DUPLICATE");
    if (previousEventTime !== null && (event.time_utc < previousEventTime
      || (event.time_utc === previousEventTime && event.sequence <= previousSequence))) {
      throw new ReplayContractError("REPLAY_EVENT_ORDER_INVALID");
    }
    if (event.associated_candle_time_utc !== null) {
      const candleIndex = value.candles.findIndex((candle) => candle.time_utc === event.associated_candle_time_utc);
      const candleCloseMs = Date.parse(event.associated_candle_time_utc);
      const candleOpenMs = candleCloseMs - RESOLUTION_MILLISECONDS[value.resolution];
      const eventTimeMs = Date.parse(event.time_utc);
      if (candleIndex < 0 || eventTimeMs < candleOpenMs || eventTimeMs >= candleCloseMs) {
        throw new ReplayContractError("REPLAY_EVENT_ASSOCIATION_INVALID");
      }
    }
    eventIds.add(event.event_id);
    previousEventTime = event.time_utc;
    previousSequence = event.sequence;
  }
  return /** @type {ReplayDataset} */ (value);
}

/** Selects only records at or before the replay cursor; candle time is its close time. */
/** @param {ReplayDataset} dataset @param {string} asOfUtc */
export function selectVisibleReplayFrame(dataset, asOfUtc) {
  if (!isCanonicalUtc(asOfUtc)) throw new ReplayContractError("REPLAY_CURSOR_INVALID");
  return {
    as_of_utc: asOfUtc,
    candles: dataset.candles.filter((candle) => candle.time_utc <= asOfUtc),
    events: dataset.events.filter((event) => event.time_utc <= asOfUtc).map((event) => {
      const association = event.associated_candle_time_utc;
      const associationVisibility = association === null ? "NOT_ASSOCIATED" : association <= asOfUtc ? "VISIBLE" : "DEFERRED";
      return {
        ...event,
        associated_candle_time_utc: associationVisibility === "VISIBLE" ? association : null,
        association_visibility: /** @type {ReplayFrameEvent["association_visibility"]} */ (associationVisibility),
      };
    }),
  };
}
