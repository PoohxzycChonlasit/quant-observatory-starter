const SCHEMA_VERSION = "qo.public-market-candles.v1";
const ARCHIVE_NAME = "BTCUSDT-5m-2026-10-01.zip";
const CSV_NAME = "BTCUSDT-5m-2026-10-01.csv";
const ARCHIVE_URL = "https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-10-01.zip";
const CHECKSUM_URL = `${ARCHIVE_URL}.CHECKSUM`;
const ARCHIVE_SHA256 = "10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e";
const NORMALIZED_CANDLES_SHA256 = "e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb";
const DAY_START_MS = Date.parse("2026-10-01T00:00:00.000Z");
const DAY_END_MS = Date.parse("2026-10-02T00:00:00.000Z");
const INTERVAL_MS = 5 * 60 * 1000;
const EXPECTED_INTERVAL_COUNT = 288;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 2_000;

const DOCUMENT_KEYS = [
  "schema_version", "dataset_kind", "source_status", "market", "resolution", "period",
  "source", "time_semantics", "completeness", "ingestion", "candles",
];
const MARKET_KEYS = ["venue", "market_type", "contract_type", "symbol"];
const RESOLUTION_KEYS = ["interval", "interval_ms"];
const PERIOD_KEYS = ["start_utc", "end_utc_exclusive"];
const SOURCE_KEYS = [
  "host", "archive_url", "checksum_url", "archive_filename", "archive_sha256", "official_sha256",
  "checksum_verified", "archive_bytes", "csv_member", "csv_sha256", "csv_bytes",
  "archive_last_modified_utc", "raw_storage_path", "redirects_followed",
];
const TIME_SEMANTIC_KEYS = ["source_timestamp_unit", "source_timezone", "source_close_convention", "normalized_interval"];
const COMPLETENESS_KEYS = ["expected_interval_count", "observed_interval_count", "missing_intervals_utc", "duplicate_count", "ordered", "complete"];
const INGESTION_KEYS = ["ingested_at_utc", "transform_version", "normalized_candles_sha256"];
const CANDLE_KEYS = [
  "source_open_time_ms", "source_close_time_ms", "start_utc", "source_close_utc",
  "end_utc_exclusive", "open", "high", "low", "close", "volume",
];
const CANDLE_DIGEST_FIELDS = [
  "source_open_time_ms", "source_close_time_ms", "start_utc", "source_close_utc",
  "end_utc_exclusive", "open", "high", "low", "close", "volume",
];
const CANDLE_DIGEST_FLOAT_FIELDS = new Set(["open", "high", "low", "close", "volume"]);

/** @param {unknown} value @returns {value is Record<string, any>} */
function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** @param {Record<string, unknown>} value @param {string[]} expected */
function hasExactKeys(value, expected) {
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

/** @param {Array<Record<string, any>>} candles */
function expectedMissingIntervals(candles) {
  const present = new Set(candles.map((candle) => candle.source_open_time_ms));
  const missing = [];
  for (let time = DAY_START_MS; time < DAY_END_MS; time += INTERVAL_MS) {
    if (!present.has(time)) missing.push(new Date(time).toISOString());
  }
  return missing;
}

export class PublicMarketContractError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "PublicMarketContractError";
    this.code = code;
  }
}

/** Validate the mission-bound source record and its normalized half-open candle series. */
/** @param {unknown} value @returns {Record<string, any>} */
export function validatePublicMarketDataset(value) {
  if (!isPlainRecord(value) || !hasExactKeys(value, DOCUMENT_KEYS)
    || value.schema_version !== SCHEMA_VERSION
    || value.dataset_kind !== "PUBLIC_HISTORICAL_MARKET"
    || value.source_status !== "AVAILABLE") {
    throw new PublicMarketContractError("PUBLIC_MARKET_DOCUMENT_INVALID");
  }
  if (!isPlainRecord(value.market) || !hasExactKeys(value.market, MARKET_KEYS)
    || value.market.venue !== "BINANCE" || value.market.market_type !== "USD-M FUTURES"
    || value.market.contract_type !== "USD-M" || value.market.symbol !== "BTCUSDT") {
    throw new PublicMarketContractError("PUBLIC_MARKET_IDENTITY_INVALID");
  }
  if (!isPlainRecord(value.resolution) || !hasExactKeys(value.resolution, RESOLUTION_KEYS)
    || value.resolution.interval !== "5m" || value.resolution.interval_ms !== INTERVAL_MS) {
    throw new PublicMarketContractError("PUBLIC_MARKET_RESOLUTION_INVALID");
  }
  if (!isPlainRecord(value.period) || !hasExactKeys(value.period, PERIOD_KEYS)
    || value.period.start_utc !== "2026-10-01T00:00:00.000Z"
    || value.period.end_utc_exclusive !== "2026-10-02T00:00:00.000Z") {
    throw new PublicMarketContractError("PUBLIC_MARKET_PERIOD_INVALID");
  }
  if (!isPlainRecord(value.source) || !hasExactKeys(value.source, SOURCE_KEYS)
    || value.source.host !== "data.binance.vision"
    || value.source.archive_url !== ARCHIVE_URL || value.source.checksum_url !== CHECKSUM_URL
    || value.source.archive_filename !== ARCHIVE_NAME
    || !isDigest(value.source.archive_sha256) || value.source.archive_sha256 !== ARCHIVE_SHA256
    || value.source.official_sha256 !== value.source.archive_sha256
    || value.source.checksum_verified !== true
    || !Number.isSafeInteger(value.source.archive_bytes) || value.source.archive_bytes < 1 || value.source.archive_bytes > MAX_BYTES
    || value.source.csv_member !== CSV_NAME
    || !isDigest(value.source.csv_sha256)
    || !Number.isSafeInteger(value.source.csv_bytes) || value.source.csv_bytes < 1 || value.source.csv_bytes > MAX_BYTES
    || value.source.archive_last_modified_utc !== "2026-10-02T09:20:12.000Z"
    || value.source.raw_storage_path !== `missions/QO-PD001/data/raw/${ARCHIVE_NAME}`
    || value.source.redirects_followed !== false) {
    throw new PublicMarketContractError("PUBLIC_MARKET_PROVENANCE_INVALID");
  }
  if (!isPlainRecord(value.time_semantics) || !hasExactKeys(value.time_semantics, TIME_SEMANTIC_KEYS)
    || value.time_semantics.source_timestamp_unit !== "UNIX_MILLISECONDS"
    || value.time_semantics.source_timezone !== "UTC"
    || value.time_semantics.source_close_convention !== "INCLUSIVE_LAST_MILLISECOND"
    || value.time_semantics.normalized_interval !== "HALF_OPEN") {
    throw new PublicMarketContractError("PUBLIC_MARKET_TIME_SEMANTICS_INVALID");
  }
  if (!isPlainRecord(value.ingestion) || !hasExactKeys(value.ingestion, INGESTION_KEYS)
    || !isCanonicalUtc(value.ingestion.ingested_at_utc)
    || value.ingestion.transform_version !== "qo-public-market-ingest/1.0.0"
    || value.ingestion.normalized_candles_sha256 !== NORMALIZED_CANDLES_SHA256) {
    throw new PublicMarketContractError("PUBLIC_MARKET_INGESTION_INVALID");
  }
  if (!Array.isArray(value.candles) || value.candles.length === 0 || value.candles.length > MAX_ROWS) {
    throw new PublicMarketContractError("PUBLIC_MARKET_ROW_LIMIT_INVALID");
  }

  let previousOpenTime = null;
  for (const candle of value.candles) {
    if (!isPlainRecord(candle) || !hasExactKeys(candle, CANDLE_KEYS)
      || !Number.isSafeInteger(candle.source_open_time_ms)
      || !Number.isSafeInteger(candle.source_close_time_ms)
      || !isCanonicalUtc(candle.start_utc) || !isCanonicalUtc(candle.source_close_utc)
      || !isCanonicalUtc(candle.end_utc_exclusive)) {
      throw new PublicMarketContractError("PUBLIC_MARKET_CANDLE_INVALID");
    }
    const openTime = candle.source_open_time_ms;
    if (openTime < DAY_START_MS || openTime >= DAY_END_MS || openTime % INTERVAL_MS !== 0
      || candle.source_close_time_ms !== openTime + INTERVAL_MS - 1
      || Date.parse(candle.start_utc) !== openTime
      || Date.parse(candle.source_close_utc) !== candle.source_close_time_ms
      || Date.parse(candle.end_utc_exclusive) !== openTime + INTERVAL_MS
      || (previousOpenTime !== null && openTime <= previousOpenTime)) {
      throw new PublicMarketContractError("PUBLIC_MARKET_CANDLE_TIME_INVALID");
    }
    if (![candle.open, candle.high, candle.low, candle.close].every((number) => Number.isFinite(number) && number > 0)
      || !Number.isFinite(candle.volume) || candle.volume < 0
      || candle.high < Math.max(candle.open, candle.close)
      || candle.low > Math.min(candle.open, candle.close)
      || candle.high < candle.low) {
      throw new PublicMarketContractError("PUBLIC_MARKET_CANDLE_VALUE_INVALID");
    }
    previousOpenTime = openTime;
  }

  const missing = expectedMissingIntervals(value.candles);
  if (!isPlainRecord(value.completeness) || !hasExactKeys(value.completeness, COMPLETENESS_KEYS)
    || value.completeness.expected_interval_count !== EXPECTED_INTERVAL_COUNT
    || value.completeness.observed_interval_count !== value.candles.length
    || value.completeness.duplicate_count !== 0 || value.completeness.ordered !== true
    || value.completeness.complete !== (missing.length === 0)
    || !Array.isArray(value.completeness.missing_intervals_utc)
    || value.completeness.missing_intervals_utc.length !== missing.length
    || value.completeness.missing_intervals_utc.some((timestamp, index) => timestamp !== missing[index])) {
    throw new PublicMarketContractError("PUBLIC_MARKET_COMPLETENESS_INVALID");
  }
  return value;
}

/** Encode candle values identically in Python and browser runtimes for payload integrity. */
/** @param {Record<string, any>[]} candles */
function canonicalCandleBytes(candles) {
  const rows = candles.map((candle) => CANDLE_DIGEST_FIELDS.map((field) => {
    const value = candle[field];
    if (!CANDLE_DIGEST_FLOAT_FIELDS.has(field)) return String(value);
    const bytes = new ArrayBuffer(8);
    new DataView(bytes).setFloat64(0, value);
    return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }).join("|")).join("\n");
  return new TextEncoder().encode(rows);
}

/** SHA-256 the normalized rows, in addition to validating their schema and provenance. */
/** @param {Record<string, any>[]} candles @returns {Promise<string>} */
async function digestNormalizedCandles(candles) {
  if (!globalThis.crypto?.subtle) throw new PublicMarketContractError("PUBLIC_MARKET_DIGEST_API_UNAVAILABLE");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", canonicalCandleBytes(candles));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Convert a bundled source document into an explicit UI read state after digest verification. */
/** @param {unknown} value @param {{loading?: boolean}} [options] @returns {Promise<{status: "loading"} | {status: "missing", reason: string} | {status: "error", reason: string} | {status: "ready", dataset: Record<string, any>}>} */
export async function resolvePublicMarketReadState(value, { loading = false } = {}) {
  if (loading) return { status: "loading" };
  if (value === null || value === undefined) return { status: "missing", reason: "SOURCE_NOT_CONFIGURED" };
  try {
    const dataset = validatePublicMarketDataset(value);
    if (await digestNormalizedCandles(dataset.candles) !== NORMALIZED_CANDLES_SHA256) {
      throw new PublicMarketContractError("PUBLIC_MARKET_CANDLE_DIGEST_INVALID");
    }
    return { status: "ready", dataset };
  } catch (error) {
    return {
      status: "error",
      reason: error instanceof PublicMarketContractError ? error.code : "PUBLIC_MARKET_VALIDATION_ERROR",
    };
  }
}

/** Return exactly the visible candle prefix for a market-only playback cursor. */
/** @template {Record<string, any>} T @param {T[]} candles @param {number} cursorIndex @returns {{cursor_index: number, visible_candles: T[], current_candle: T, at_end: boolean}} */
export function createPublicMarketFrame(candles, cursorIndex) {
  if (!Array.isArray(candles) || candles.length === 0
    || !Number.isInteger(cursorIndex) || cursorIndex < 0 || cursorIndex >= candles.length) {
    throw new PublicMarketContractError("PUBLIC_MARKET_CURSOR_INVALID");
  }
  const visibleCandles = candles.slice(0, cursorIndex + 1);
  return {
    cursor_index: cursorIndex,
    visible_candles: visibleCandles,
    current_candle: visibleCandles[visibleCandles.length - 1],
    at_end: cursorIndex === candles.length - 1,
  };
}

export const PUBLIC_MARKET_LIMITS = Object.freeze({
  maxArchiveBytes: MAX_BYTES,
  maxCsvBytes: MAX_BYTES,
  maxRows: MAX_ROWS,
  intervalMs: INTERVAL_MS,
});
