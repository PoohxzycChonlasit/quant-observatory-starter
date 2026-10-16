const SCHEMA_VERSION = "qo.public-market-multiday.v1";
const INTERVAL_MS = 300_000;
const EXPECTED_DAYS = ["2026-09-30", "2026-10-01", "2026-10-02"];
const EXPECTED_ROWS_PER_DAY = 288;
const MAX_ROWS = 2_000;
const NORMALIZED_CANDLES_SHA256 = "8996cf1c50c31dba4a1e06e818b340322d957a0969134f39bef687a79c49a8ab";
const TRANSFORM_VERSION = "qo-public-market-multiday-ingest/1.0.0";
/** @typedef {{source_open_time_ms:number,source_close_time_ms:number,start_utc:string,source_close_utc:string,end_utc_exclusive:string,open:number,high:number,low:number,close:number,volume:number}} MultiDayCandle */
const FIELDS = /** @type {(keyof MultiDayCandle)[]} */ ([
  "source_open_time_ms", "source_close_time_ms", "start_utc", "source_close_utc",
  "end_utc_exclusive", "open", "high", "low", "close", "volume",
]);
const FLOAT_FIELDS = new Set(["open", "high", "low", "close", "volume"]);

/** @type {Record<string, Record<string, any>>} */
const SOURCE_PINS = {
  "2026-09-30": {
    archive_url: "https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-09-30.zip",
    checksum_url: "https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-09-30.zip.CHECKSUM",
    archive_filename: "BTCUSDT-5m-2026-09-30.zip",
    archive_sha256: "07fe062df71b841bbc022c0ecd8d0496ac53bb5099c82ab9df199ee1374b1afe",
    checksum_file_sha256: "1204cdd1d153eda6abfecd867642c2b17230f000ffaa9916f1d4b98b34a35b4d",
    csv_sha256: "e97e88df8fc5846644883db897defbedc80e57d71cf3843859bcb54c2b3b94ca",
    archive_bytes: 13729,
    checksum_file_bytes: 92,
    csv_bytes: 33726,
    archive_last_modified_utc: "2026-10-01T09:37:24.000Z",
    checksum_last_modified_utc: "2026-10-01T09:37:24.000Z",
    archive_etag: '"d82618e790989c07eca28eb4f790d18c"',
    checksum_etag: '"f43bb693b923c3ca6961606c8f89ccb4"',
    metadata_observed_at_utc: "2026-10-16T12:11:38.767Z",
    http_date: "Fri, 16 Oct 2026 12:11:38 GMT",
    raw_storage_path: "missions/QO-MD002/data/raw/BTCUSDT-5m-2026-09-30.zip",
    normalized_candles_sha256: "c67acd0db86834431508fd40fa026ea2c82c6d7e636e651ef7825eab49b46cd9",
    archive_captured_at_utc: "2026-10-16T12:11:38.767Z",
    checksum_captured_at_utc: "2026-10-16T12:11:38.903Z",
  },
  "2026-10-01": {
    archive_url: "https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-10-01.zip",
    checksum_url: "https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-10-01.zip.CHECKSUM",
    archive_filename: "BTCUSDT-5m-2026-10-01.zip",
    archive_sha256: "10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e",
    checksum_file_sha256: "684be13388dea631957e8685b2afda5e0b0be566f0c3c38ae57dd33960a88961",
    csv_sha256: "77f4af057831db20ac57bfc50fee3c73a63d0b474d21c89e08d51ec1f2588243",
    archive_bytes: 13773,
    checksum_file_bytes: 92,
    csv_bytes: 33753,
    archive_last_modified_utc: "2026-10-02T09:20:12.000Z",
    checksum_last_modified_utc: "2026-10-02T09:20:12.000Z",
    archive_etag: "6fd2b4e7fa2fd75de70166612ac5a90c",
    checksum_etag: "d5e6112ab18ba68ad1b576f9c131ee44",
    metadata_observed_at_utc: "2026-10-16T10:03:13.000Z",
    http_date: null,
    raw_storage_path: "missions/QO-PD001/data/raw/BTCUSDT-5m-2026-10-01.zip",
    normalized_candles_sha256: "e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb",
    archive_captured_at_utc: null,
    checksum_captured_at_utc: null,
  },
  "2026-10-02": {
    archive_url: "https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-10-02.zip",
    checksum_url: "https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-10-02.zip.CHECKSUM",
    archive_filename: "BTCUSDT-5m-2026-10-02.zip",
    archive_sha256: "2a492563746eba6c3689b90c00a081bfce3ceab86a06493e80f22c4d55e8c7ea",
    checksum_file_sha256: "08a44ce37d64a18ebe83ee1b7eb5e1307314134c4b9b509227dddea5ba0bf3e1",
    csv_sha256: "14dc88dd66d78f44b73daa9243d62e35d539ace64d26adb0ba4b32aefb599c73",
    archive_bytes: 14036,
    checksum_file_bytes: 92,
    csv_bytes: 33990,
    archive_last_modified_utc: "2026-10-03T08:50:51.000Z",
    checksum_last_modified_utc: "2026-10-03T08:50:51.000Z",
    archive_etag: '"4470ee3ea3fc955bfcbbc57fd634a465"',
    checksum_etag: '"2b44abc8541b8f84718bc463ede5aa99"',
    metadata_observed_at_utc: "2026-10-16T12:11:39.046Z",
    http_date: "Fri, 16 Oct 2026 12:11:39 GMT",
    raw_storage_path: "missions/QO-MD002/data/raw/BTCUSDT-5m-2026-10-02.zip",
    normalized_candles_sha256: "27c315b648c6aa4097912a97e103628f3c25373002b2d2f63fc5c1c7fa11b4fd",
    archive_captured_at_utc: "2026-10-16T12:11:39.046Z",
    checksum_captured_at_utc: "2026-10-16T12:11:39.187Z",
  },
};

const DOCUMENT_KEYS = [
  "schema_version", "dataset_kind", "source_status", "market", "resolution", "period",
  "time_semantics", "days", "completeness", "ingestion", "candles",
];
const DAY_KEYS = ["date_utc", "status", "source", "acquisition", "completeness", "ingestion"];
const SOURCE_KEYS = [
  "host", "archive_url", "checksum_url", "archive_filename", "archive_sha256", "official_sha256",
  "checksum_file_sha256", "checksum_verified", "archive_bytes", "checksum_file_bytes", "csv_member",
  "csv_sha256", "csv_bytes", "archive_last_modified_utc", "checksum_last_modified_utc", "archive_etag",
  "checksum_etag", "metadata_observed_at_utc", "http_date", "archive_http_status", "checksum_http_status",
  "archive_effective_url", "checksum_effective_url", "raw_storage_path", "redirects_followed",
];
const ACQUISITION_KEYS = [
  "archive_captured_at_utc", "checksum_captured_at_utc", "capture_time_for_accepted_v1_archive",
];
const COMPLETENESS_KEYS = [
  "expected_interval_count", "observed_interval_count", "missing_intervals_utc", "duplicate_count", "ordered", "complete",
];
const DAY_INGESTION_KEYS = ["ingested_at_utc", "transform_version", "normalized_candles_sha256"];
const TOP_INGESTION_KEYS = ["ingested_at_utc", "transform_version", "normalized_candles_sha256"];
const CANDLE_KEYS = [
  "source_open_time_ms", "source_close_time_ms", "start_utc", "source_close_utc",
  "end_utc_exclusive", "open", "high", "low", "close", "volume",
];

/** @param {unknown} value @returns {value is Record<string, any>} */
function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** @param {unknown} value @param {string[]} expected */
function hasExactKeys(value, expected) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const keys = Object.keys(value).sort();
  const wanted = [...expected].sort();
  return keys.length === wanted.length && keys.every((key, index) => key === wanted[index]);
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

/** @param {string} day */
function dayBounds(day) {
  const start = Date.parse(`${day}T00:00:00.000Z`);
  return { start, end: start + 86_400_000 };
}

/** @param {MultiDayCandle[]} candles @param {number} start @param {number} end @returns {string[]} */
function missingIntervals(candles, start, end) {
  const present = new Set(candles.map((candle) => candle.source_open_time_ms));
  const missing = [];
  for (let timestamp = start; timestamp < end; timestamp += INTERVAL_MS) {
    if (!present.has(timestamp)) missing.push(new Date(timestamp).toISOString());
  }
  return missing;
}

export class PublicMarketMultidayContractError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "PublicMarketMultidayContractError";
    this.code = code;
  }
}

/** @param {Record<string, any>} day @param {unknown} source */
function assertSource(day, source) {
  const pin = SOURCE_PINS[day.date_utc];
  if (!pin || !isPlainRecord(source) || !hasExactKeys(source, SOURCE_KEYS)
    || source.host !== "data.binance.vision"
    || source.archive_url !== pin.archive_url || source.checksum_url !== pin.checksum_url
    || source.archive_filename !== pin.archive_filename
    || !isDigest(source.archive_sha256) || source.archive_sha256 !== pin.archive_sha256 || source.official_sha256 !== pin.archive_sha256
    || source.checksum_file_sha256 !== pin.checksum_file_sha256 || source.checksum_verified !== true
    || source.archive_bytes !== pin.archive_bytes || source.checksum_file_bytes !== pin.checksum_file_bytes
    || source.csv_member !== `BTCUSDT-5m-${day.date_utc}.csv`
    || source.csv_sha256 !== pin.csv_sha256 || source.csv_bytes !== pin.csv_bytes
    || source.archive_last_modified_utc !== pin.archive_last_modified_utc
    || source.checksum_last_modified_utc !== pin.checksum_last_modified_utc
    || source.archive_etag !== pin.archive_etag || source.checksum_etag !== pin.checksum_etag
    || source.metadata_observed_at_utc !== pin.metadata_observed_at_utc || source.http_date !== pin.http_date
    || source.archive_http_status !== 200 || source.checksum_http_status !== 200
    || source.archive_effective_url !== pin.archive_url || source.checksum_effective_url !== pin.checksum_url
    || source.raw_storage_path !== pin.raw_storage_path || source.redirects_followed !== false) {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_PROVENANCE_INVALID");
  }
  for (const timestamp of [source.archive_last_modified_utc, source.checksum_last_modified_utc, source.metadata_observed_at_utc]) {
    if (!isCanonicalUtc(timestamp)) throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_PROVENANCE_INVALID");
  }
  if (source.http_date !== null && typeof source.http_date !== "string") {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_PROVENANCE_INVALID");
  }
}

/** @param {unknown} value @param {MultiDayCandle[]} candles @param {number} start @param {number} end @param {number} expectedCount */
function validateCompleteness(value, candles, start, end, expectedCount) {
  const missing = missingIntervals(candles, start, end);
  if (!isPlainRecord(value) || !hasExactKeys(value, COMPLETENESS_KEYS)
    || value.expected_interval_count !== expectedCount
    || value.observed_interval_count !== candles.length
    || value.duplicate_count !== 0 || value.ordered !== true
    || value.complete !== (missing.length === 0 && candles.length === expectedCount)
    || !Array.isArray(value.missing_intervals_utc)
    || value.missing_intervals_utc.length !== missing.length
    || value.missing_intervals_utc.some((timestamp, index) => timestamp !== missing[index])) {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_COMPLETENESS_INVALID");
  }
  return missing;
}

/** Validate the fixed three-day public historical source manifest and normalized rows. */
/** @param {unknown} value @returns {Record<string, any>} */
export function validatePublicMarketMultidayDataset(value) {
  if (!isPlainRecord(value) || !hasExactKeys(value, DOCUMENT_KEYS)
    || value.schema_version !== SCHEMA_VERSION || value.dataset_kind !== "PUBLIC_HISTORICAL_MARKET"
    || value.source_status !== "AVAILABLE") {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_DOCUMENT_INVALID");
  }
  if (!isPlainRecord(value.market) || !hasExactKeys(value.market, ["venue", "market_type", "contract_type", "symbol"])
    || value.market.venue !== "BINANCE" || value.market.market_type !== "USD-M FUTURES"
    || value.market.contract_type !== "USD-M" || value.market.symbol !== "BTCUSDT") {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_IDENTITY_INVALID");
  }
  if (!isPlainRecord(value.resolution) || !hasExactKeys(value.resolution, ["interval", "interval_ms"])
    || value.resolution.interval !== "5m" || value.resolution.interval_ms !== INTERVAL_MS) {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_RESOLUTION_INVALID");
  }
  if (!isPlainRecord(value.period) || !hasExactKeys(value.period, ["start_utc", "end_utc_exclusive"])
    || value.period.start_utc !== "2026-09-30T00:00:00.000Z"
    || value.period.end_utc_exclusive !== "2026-10-03T00:00:00.000Z") {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_PERIOD_INVALID");
  }
  if (!isPlainRecord(value.time_semantics)
    || !hasExactKeys(value.time_semantics, ["source_timestamp_unit", "source_timezone", "source_close_convention", "normalized_interval"])
    || value.time_semantics.source_timestamp_unit !== "UNIX_MILLISECONDS"
    || value.time_semantics.source_timezone !== "UTC"
    || value.time_semantics.source_close_convention !== "INCLUSIVE_LAST_MILLISECOND"
    || value.time_semantics.normalized_interval !== "HALF_OPEN") {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_TIME_SEMANTICS_INVALID");
  }
  if (!Array.isArray(value.days) || value.days.length !== EXPECTED_DAYS.length
    || !Array.isArray(value.candles) || value.candles.length !== EXPECTED_DAYS.length * EXPECTED_ROWS_PER_DAY
    || value.candles.length > MAX_ROWS) {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_ROW_LIMIT_INVALID");
  }

  let previousOpen = null;
  for (const candle of value.candles) {
    if (!isPlainRecord(candle) || !hasExactKeys(candle, CANDLE_KEYS)
      || !Number.isSafeInteger(candle.source_open_time_ms) || !Number.isSafeInteger(candle.source_close_time_ms)
      || !isCanonicalUtc(candle.start_utc) || !isCanonicalUtc(candle.source_close_utc)
      || !isCanonicalUtc(candle.end_utc_exclusive)) {
      throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_CANDLE_INVALID");
    }
    const open = candle.source_open_time_ms;
    if (open < Date.parse(value.period.start_utc) || open >= Date.parse(value.period.end_utc_exclusive)
      || open % INTERVAL_MS !== 0 || candle.source_close_time_ms !== open + INTERVAL_MS - 1
      || Date.parse(candle.start_utc) !== open || Date.parse(candle.source_close_utc) !== candle.source_close_time_ms
      || Date.parse(candle.end_utc_exclusive) !== open + INTERVAL_MS
      || (previousOpen !== null && open <= previousOpen)) {
      throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_CANDLE_TIME_INVALID");
    }
    if (![candle.open, candle.high, candle.low, candle.close].every((number) => Number.isFinite(number) && number > 0)
      || !Number.isFinite(candle.volume) || candle.volume < 0
      || candle.high < Math.max(candle.open, candle.close)
      || candle.low > Math.min(candle.open, candle.close) || candle.high < candle.low) {
      throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_CANDLE_VALUE_INVALID");
    }
    previousOpen = open;
  }

  const combinedMissing = [];
  for (let dayIndex = 0; dayIndex < EXPECTED_DAYS.length; dayIndex += 1) {
    const day = value.days[dayIndex];
    const expectedDay = EXPECTED_DAYS[dayIndex];
    if (!isPlainRecord(day) || !hasExactKeys(day, DAY_KEYS) || day.date_utc !== expectedDay || day.status !== "AVAILABLE") {
      throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_DAY_INVALID");
    }
    assertSource(day, day.source);
    if (!isPlainRecord(day.acquisition) || !hasExactKeys(day.acquisition, ACQUISITION_KEYS)) {
      throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_PROVENANCE_INVALID");
    }
    const pin = SOURCE_PINS[expectedDay];
    for (const [key, expected] of [
      ["archive_captured_at_utc", pin.archive_captured_at_utc],
      ["checksum_captured_at_utc", pin.checksum_captured_at_utc],
    ]) {
      if (day.acquisition[key] !== expected || (expected !== null && !isCanonicalUtc(day.acquisition[key]))) {
        throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_PROVENANCE_INVALID");
      }
    }
    const expectedV1Capture = expectedDay === "2026-10-01" ? "UNKNOWN" : null;
    if (day.acquisition.capture_time_for_accepted_v1_archive !== expectedV1Capture) {
      throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_PROVENANCE_INVALID");
    }
    const { start, end } = dayBounds(expectedDay);
    const dayCandles = value.candles.filter((candle) => candle.source_open_time_ms >= start && candle.source_open_time_ms < end);
    validateCompleteness(day.completeness, dayCandles, start, end, EXPECTED_ROWS_PER_DAY);
    if (!isPlainRecord(day.ingestion) || !hasExactKeys(day.ingestion, DAY_INGESTION_KEYS)
      || !isCanonicalUtc(day.ingestion.ingested_at_utc)
      || day.ingestion.transform_version !== (expectedDay === "2026-10-01" ? "qo-public-market-ingest/1.0.0" : TRANSFORM_VERSION)
      || day.ingestion.normalized_candles_sha256 !== pin.normalized_candles_sha256) {
      throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_INGESTION_INVALID");
    }
    combinedMissing.push(...missingIntervals(dayCandles, start, end));
  }

  const { start: periodStart, end: periodEnd } = {
    start: Date.parse(value.period.start_utc),
    end: Date.parse(value.period.end_utc_exclusive),
  };
  const missing = missingIntervals(value.candles, periodStart, periodEnd);
  if (!isPlainRecord(value.completeness) || !hasExactKeys(value.completeness, COMPLETENESS_KEYS)
    || value.completeness.expected_interval_count !== EXPECTED_DAYS.length * EXPECTED_ROWS_PER_DAY
    || value.completeness.observed_interval_count !== value.candles.length
    || value.completeness.duplicate_count !== 0 || value.completeness.ordered !== true
    || value.completeness.complete !== (missing.length === 0 && value.candles.length === EXPECTED_DAYS.length * EXPECTED_ROWS_PER_DAY)
    || !Array.isArray(value.completeness.missing_intervals_utc)
    || value.completeness.missing_intervals_utc.length !== missing.length
    || value.completeness.missing_intervals_utc.some((timestamp, index) => timestamp !== missing[index])
    || JSON.stringify(missing) !== JSON.stringify(combinedMissing)) {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_COMPLETENESS_INVALID");
  }
  if (!isPlainRecord(value.ingestion) || !hasExactKeys(value.ingestion, TOP_INGESTION_KEYS)
    || !isCanonicalUtc(value.ingestion.ingested_at_utc)
    || value.ingestion.transform_version !== TRANSFORM_VERSION
    || value.ingestion.normalized_candles_sha256 !== NORMALIZED_CANDLES_SHA256) {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_INGESTION_INVALID");
  }
  return value;
}

/** @param {MultiDayCandle[]} candles */
function canonicalCandleBytes(candles) {
  const rows = candles.map((candle) => FIELDS.map((field) => {
    const value = candle[field];
    if (!FLOAT_FIELDS.has(field)) return String(value);
    const bytes = new ArrayBuffer(8);
    new DataView(bytes).setFloat64(0, /** @type {number} */ (value));
    return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }).join("|")).join("\n");
  return new TextEncoder().encode(rows);
}

/** @param {MultiDayCandle[]} candles */
async function digestCandlesAsync(candles) {
  if (!globalThis.crypto?.subtle) {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_DIGEST_API_UNAVAILABLE");
  }
  const result = await globalThis.crypto.subtle.digest("SHA-256", canonicalCandleBytes(candles));
  return Array.from(new Uint8Array(result), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Resolve a bundled multi-day document into an explicit loading/missing/error/ready state. */
/** @param {unknown} value @param {{loading?: boolean}} [options] */
export async function resolvePublicMarketMultidayReadState(value, { loading = false } = {}) {
  if (loading) return { status: "loading" };
  if (value === null || value === undefined) return { status: "missing", reason: "SOURCE_NOT_CONFIGURED" };
  try {
    const dataset = validatePublicMarketMultidayDataset(value);
    const candles = /** @type {MultiDayCandle[]} */ (dataset.candles);
    const days = /** @type {Record<string, any>[]} */ (dataset.days);
    if (await digestCandlesAsync(candles) !== NORMALIZED_CANDLES_SHA256) {
      throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_CANDLE_DIGEST_INVALID");
    }
    for (const day of days) {
      const { start, end } = dayBounds(day.date_utc);
      const dayCandles = candles.filter((candle) => candle.source_open_time_ms >= start && candle.source_open_time_ms < end);
      if (await digestCandlesAsync(dayCandles) !== SOURCE_PINS[day.date_utc].normalized_candles_sha256) {
        throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_CANDLE_DIGEST_INVALID");
      }
    }
    return { status: "ready", dataset };
  } catch (error) {
    return {
      status: "error",
      reason: error instanceof PublicMarketMultidayContractError ? error.code : "PUBLIC_MARKET_MULTIDAY_VALIDATION_ERROR",
    };
  }
}

/** Return only the source-candle prefix through the selected historical cursor. */
/** @template {MultiDayCandle} T @param {T[]} candles @param {number} cursorIndex @returns {{cursor_index:number,visible_candles:T[],current_candle:T,at_end:boolean}} */
export function createPublicMarketMultidayFrame(candles, cursorIndex) {
  if (!Array.isArray(candles) || candles.length === 0
    || !Number.isInteger(cursorIndex) || cursorIndex < 0 || cursorIndex >= candles.length) {
    throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_CURSOR_INVALID");
  }
  const visibleCandles = candles.slice(0, cursorIndex + 1);
  const currentCandle = visibleCandles.at(-1);
  if (!currentCandle) throw new PublicMarketMultidayContractError("PUBLIC_MARKET_MULTIDAY_CURSOR_INVALID");
  return {
    cursor_index: cursorIndex,
    visible_candles: visibleCandles,
    current_candle: currentCandle,
    at_end: cursorIndex === candles.length - 1,
  };
}

export const PUBLIC_MARKET_MULTIDAY_LIMITS = Object.freeze({
  maxArchiveBytes: 5 * 1024 * 1024,
  maxCsvBytes: 5 * 1024 * 1024,
  maxRows: MAX_ROWS,
  intervalMs: INTERVAL_MS,
  expectedDays: EXPECTED_DAYS.length,
  expectedRowsPerDay: EXPECTED_ROWS_PER_DAY,
  maxChartWindowRows: 288,
});
