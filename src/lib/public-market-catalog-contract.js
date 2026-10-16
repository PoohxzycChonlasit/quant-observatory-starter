const CATALOG_SCHEMA = "qo.public-market-catalog.v1";
const WORKSPACE_SCHEMA = "qo.public-market-catalog-workspace.v1";
const INTERVAL_MS = 300_000;
const ROWS_PER_DAY = 288;
const MAX_DAYS = 30;
const MAX_ARCHIVE_BYTES = 5 * 1024 * 1024;
const MAX_CHECKSUM_BYTES = 4_096;
const MAX_NORMALIZED_DAY_BYTES = 256 * 1024;
const EXPECTED_CATALOG_SHA256 = "a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28";
const START_DATE = "2026-09-15";
const DATASET_ID = "binance-usdm-btcusdt-5m-2026-09-15--2026-10-14";
const BASE_URL = "https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/";
// Static historical archives have integrity/completeness states, but no freshness window; STALE is not meaningful here.
const STATUSES = new Set(["AVAILABLE", "PARTIAL", "MISSING", "UNKNOWN", "BLOCKED", "ERROR"]);
/** @type {(keyof CatalogCandle)[]} */
const CANDLE_KEYS = [
  "source_open_time_ms", "source_close_time_ms", "start_utc", "source_close_utc",
  "end_utc_exclusive", "open", "high", "low", "close", "volume",
];
const FLOAT_CANDLE_KEYS = new Set(["open", "high", "low", "close", "volume"]);
const CATALOG_KEYS = [
  "schema_version", "dataset_id", "dataset_kind", "source_status", "market", "resolution",
  "period", "source_policy", "time_semantics", "days", "completeness", "ingestion",
];
const DAY_KEYS = ["date_utc", "status", "reason_code", "source", "acquisition", "completeness", "ingestion"];
const SOURCE_KEYS = [
  "host", "archive_url", "checksum_url", "archive_filename", "checksum_filename", "archive_sha256",
  "official_sha256", "checksum_file_sha256", "checksum_verified", "archive_bytes", "checksum_file_bytes",
  "csv_member", "csv_sha256", "csv_bytes", "archive_last_modified_header", "archive_last_modified_utc",
  "checksum_last_modified_header", "checksum_last_modified_utc", "metadata_observed_at_utc", "archive_etag",
  "checksum_etag", "archive_http_date", "checksum_http_date", "archive_http_status", "checksum_http_status",
  "archive_effective_url", "checksum_effective_url", "archive_response_sha256", "checksum_response_sha256",
  "raw_archive_path", "raw_checksum_path", "redirects_followed",
];
const ACQUISITION_KEYS = [
  "source_origin", "archive_captured_at_utc", "checksum_captured_at_utc", "archive_attempt_count",
  "checksum_attempt_count", "capture_time_for_accepted_v1_archive",
];
const COMPLETENESS_KEYS = [
  "expected_interval_count", "observed_interval_count", "missing_intervals_utc", "duplicate_count", "ordered", "complete",
];
const INGESTION_KEYS = ["ingested_at_utc", "transform_version", "normalized_candles_sha256", "day_data_path", "day_data_sha256"];
const TOP_COMPLETENESS_KEYS = [
  "expected_interval_count", "observed_interval_count", "missing_day_dates_utc", "incomplete_day_dates_utc",
  "missing_interval_count", "duplicate_count", "ordered", "complete",
];

/** @type {Readonly<Record<string, string>>} */
const ACCEPTED_RAW_PATHS = Object.freeze({
  "2026-09-30": "missions/QO-MD002/data/raw/BTCUSDT-5m-2026-09-30.zip",
  "2026-10-01": "missions/QO-PD001/data/raw/BTCUSDT-5m-2026-10-01.zip",
  "2026-10-02": "missions/QO-MD002/data/raw/BTCUSDT-5m-2026-10-02.zip",
});

/** @typedef {{source_open_time_ms:number,source_close_time_ms:number,start_utc:string,source_close_utc:string,end_utc_exclusive:string,open:number,high:number,low:number,close:number,volume:number}} CatalogCandle */

/** @param {unknown} value @returns {value is Record<string, any>} */
function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** @param {unknown} value @param {string[]} keys @returns {value is Record<string, any>} */
function hasExactKeys(value, keys) {
  if (!isPlainRecord(value)) return false;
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
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
}

/** @returns {string[]} */
function expectedDates() {
  const first = Date.parse(`${START_DATE}T00:00:00.000Z`);
  return Array.from({ length: MAX_DAYS }, (_, index) => new Date(first + index * 86_400_000).toISOString().slice(0, 10));
}

/** @param {string} day @returns {number[]} */
function expectedTimes(day) {
  const start = Date.parse(`${day}T00:00:00.000Z`);
  return Array.from({ length: ROWS_PER_DAY }, (_, index) => start + index * INTERVAL_MS);
}

/** @param {CatalogCandle[]} dayCandles @param {string} day */
function missingIntervals(dayCandles, day) {
  const present = new Set(dayCandles.map((candle) => candle.source_open_time_ms));
  return expectedTimes(day).filter((timestamp) => !present.has(timestamp)).map((timestamp) => new Date(timestamp).toISOString());
}

/** @param {string} day */
function expectedUrls(day) {
  const filename = `BTCUSDT-5m-${day}.zip`;
  return {
    archive: `${BASE_URL}${filename}`,
    checksum: `${BASE_URL}${filename}.CHECKSUM`,
    archiveFilename: filename,
    checksumFilename: `${filename}.CHECKSUM`,
  };
}

/** @param {string} day */
function expectedRawArchivePath(day) {
  return ACCEPTED_RAW_PATHS[day] ?? `missions/QO-AC001/data/raw/${day}/BTCUSDT-5m-${day}.zip`;
}

/** @param {unknown} value */
function assertNullableString(value) {
  return value === null || typeof value === "string";
}

/** @param {unknown} value */
function assertNullableDigest(value) {
  return value === null || isDigest(value);
}

/** @param {string} day @param {Record<string, any>} entry */
function assertDaySource(day, entry) {
  const { source, acquisition, status } = entry;
  const urls = expectedUrls(day);
  if (!hasExactKeys(source, SOURCE_KEYS)
    || source.host !== "data.binance.vision"
    || source.archive_url !== urls.archive || source.checksum_url !== urls.checksum
    || source.archive_filename !== urls.archiveFilename || source.checksum_filename !== urls.checksumFilename
    || source.redirects_followed !== false) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_SOURCE_IDENTITY_INVALID");
  }

  const isAvailable = status === "AVAILABLE" || status === "PARTIAL";
  if (isAvailable) {
    if (!isDigest(source.archive_sha256) || source.official_sha256 !== source.archive_sha256
      || !isDigest(source.checksum_file_sha256) || source.checksum_verified !== true
      || !isDigest(source.csv_sha256) || source.csv_member !== `BTCUSDT-5m-${day}.csv`
      || !Number.isInteger(source.archive_bytes) || source.archive_bytes <= 0 || source.archive_bytes > MAX_ARCHIVE_BYTES
      || !Number.isInteger(source.checksum_file_bytes) || source.checksum_file_bytes <= 0 || source.checksum_file_bytes > MAX_CHECKSUM_BYTES
      || !Number.isInteger(source.csv_bytes) || source.csv_bytes <= 0 || source.csv_bytes > MAX_ARCHIVE_BYTES
      || source.raw_archive_path !== expectedRawArchivePath(day)
      || source.raw_checksum_path !== `${expectedRawArchivePath(day)}.CHECKSUM`
      || source.archive_effective_url !== urls.archive || source.checksum_effective_url !== urls.checksum
      || source.archive_http_status !== 200 || source.checksum_http_status !== 200
      || !assertNullableDigest(source.archive_response_sha256) || !assertNullableDigest(source.checksum_response_sha256)) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_SOURCE_PROVENANCE_INVALID");
    }
  } else if (source.archive_sha256 !== null || source.official_sha256 !== null || source.checksum_file_sha256 !== null
    || source.csv_sha256 !== null || source.checksum_verified !== false || source.raw_archive_path !== null
    || source.raw_checksum_path !== null) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_UNAVAILABLE_SOURCE_HAS_UNVERIFIED_BYTES");
  }

  for (const key of ["csv_member", "archive_last_modified_header", "checksum_last_modified_header", "archive_etag", "checksum_etag", "archive_http_date", "checksum_http_date"]) {
    if (!assertNullableString(source[key])) throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_SOURCE_METADATA_INVALID");
  }
  for (const key of ["archive_last_modified_utc", "checksum_last_modified_utc", "metadata_observed_at_utc"]) {
    if (source[key] !== null && !isCanonicalUtc(source[key])) throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_SOURCE_TIME_INVALID");
  }
  for (const key of ["archive_http_status", "checksum_http_status"]) {
    if (source[key] !== null && (!Number.isInteger(source[key]) || source[key] < 100 || source[key] > 599)) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_SOURCE_STATUS_INVALID");
    }
  }
  for (const key of ["archive_effective_url", "checksum_effective_url"]) {
    if (source[key] !== null && source[key] !== (key.startsWith("archive") ? urls.archive : urls.checksum)) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_SOURCE_URL_INVALID");
    }
  }
  for (const key of ["archive_bytes", "checksum_file_bytes", "csv_bytes"]) {
    if (source[key] !== null && (!Number.isInteger(source[key]) || source[key] < 0)) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_SOURCE_SIZE_INVALID");
    }
  }
  for (const key of ["archive_response_sha256", "checksum_response_sha256"]) {
    if (!assertNullableDigest(source[key])) throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_SOURCE_RESPONSE_DIGEST_INVALID");
  }

  if (!hasExactKeys(acquisition, ACQUISITION_KEYS)
    || !["ACQUIRED_THIS_CAMPAIGN", "EXISTING_ACCEPTED", "NOT_AVAILABLE"].includes(acquisition.source_origin)) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_ACQUISITION_INVALID");
  }
  for (const key of ["archive_captured_at_utc", "checksum_captured_at_utc"]) {
    if (acquisition[key] !== null && !isCanonicalUtc(acquisition[key])) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_ACQUISITION_TIME_INVALID");
    }
  }
  for (const key of ["archive_attempt_count", "checksum_attempt_count"]) {
    if (acquisition[key] !== null && (!Number.isInteger(acquisition[key]) || acquisition[key] < 0 || acquisition[key] > 3)) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_ATTEMPT_COUNT_INVALID");
    }
  }
  if (acquisition.source_origin === "ACQUIRED_THIS_CAMPAIGN") {
    if (!isAvailable || acquisition.archive_attempt_count < 1 || acquisition.checksum_attempt_count < 1
      || acquisition.archive_captured_at_utc === null || acquisition.checksum_captured_at_utc === null
      || acquisition.capture_time_for_accepted_v1_archive !== null
      || source.archive_response_sha256 !== source.archive_sha256
      || source.checksum_response_sha256 !== source.checksum_file_sha256
      || source.metadata_observed_at_utc !== [acquisition.archive_captured_at_utc, acquisition.checksum_captured_at_utc].sort().at(-1)) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_ACQUISITION_PROVENANCE_INVALID");
    }
  } else if (acquisition.source_origin === "EXISTING_ACCEPTED") {
    const expectedCapture = day === "2026-10-01" ? "UNKNOWN" : null;
    if (!isAvailable || acquisition.capture_time_for_accepted_v1_archive !== expectedCapture
      || (day === "2026-10-01" && (acquisition.archive_captured_at_utc !== null || acquisition.checksum_captured_at_utc !== null))) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_ACCEPTED_CAPTURE_TIME_INVALID");
    }
  } else if (isAvailable || acquisition.capture_time_for_accepted_v1_archive !== null) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_UNAVAILABLE_ACQUISITION_INVALID");
  }
}

export class PublicMarketCatalogContractError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "PublicMarketCatalogContractError";
    this.code = code;
  }
}

/** Validate the fixed Binance public historical catalog without trusting path fields. */
/** @param {unknown} value @returns {Record<string, any>} */
export function validatePublicMarketCatalog(value) {
  if (!hasExactKeys(value, CATALOG_KEYS) || value.schema_version !== CATALOG_SCHEMA
    || value.dataset_id !== DATASET_ID || value.dataset_kind !== "PUBLIC_HISTORICAL_MARKET_CATALOG"
    || !["AVAILABLE", "PARTIAL"].includes(value.source_status)) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_DOCUMENT_INVALID");
  }
  if (!hasExactKeys(value.market, ["venue", "market_type", "contract_type", "symbol"])
    || value.market.venue !== "BINANCE" || value.market.market_type !== "USD-M FUTURES"
    || value.market.contract_type !== "USD-M" || value.market.symbol !== "BTCUSDT") {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_MARKET_IDENTITY_INVALID");
  }
  if (!hasExactKeys(value.resolution, ["interval", "interval_ms"])
    || value.resolution.interval !== "5m" || value.resolution.interval_ms !== INTERVAL_MS) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_RESOLUTION_INVALID");
  }
  if (!hasExactKeys(value.period, ["start_utc", "end_utc_exclusive"])
    || value.period.start_utc !== `${START_DATE}T00:00:00.000Z`
    || value.period.end_utc_exclusive !== "2026-10-15T00:00:00.000Z") {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_PERIOD_INVALID");
  }
  const expectedPolicy = {
    host: "data.binance.vision",
    path_prefix: "/data/futures/um/daily/klines/BTCUSDT/5m/",
    maximum_daily_archives: MAX_DAYS,
    maximum_archive_bytes: MAX_ARCHIVE_BYTES,
    maximum_extracted_bytes: MAX_ARCHIVE_BYTES,
    maximum_rows_per_archive: 2_000,
    maximum_total_archive_bytes: MAX_DAYS * MAX_ARCHIVE_BYTES,
    redirects_to_other_hosts_allowed: false,
    license: "CC BY-NC-SA 4.0",
    use_scope: "ATTRIBUTED_LOCAL_NONCOMMERCIAL_RESEARCH",
  };
  if (!hasExactKeys(value.source_policy, Object.keys(expectedPolicy))
    || Object.entries(expectedPolicy).some(([key, expected]) => value.source_policy[key] !== expected)) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_SOURCE_POLICY_INVALID");
  }
  if (!hasExactKeys(value.time_semantics, ["source_timestamp_unit", "source_timezone", "source_close_convention", "normalized_interval"])
    || value.time_semantics.source_timestamp_unit !== "UNIX_MILLISECONDS"
    || value.time_semantics.source_timezone !== "UTC"
    || value.time_semantics.source_close_convention !== "INCLUSIVE_LAST_MILLISECOND"
    || value.time_semantics.normalized_interval !== "HALF_OPEN") {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_TIME_SEMANTICS_INVALID");
  }
  if (!Array.isArray(value.days) || value.days.length !== MAX_DAYS
    || !value.days.every((day, index) => isPlainRecord(day) && day.date_utc === expectedDates()[index])) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_DAY_RANGE_INVALID");
  }

  for (const day of value.days) {
    if (!hasExactKeys(day, DAY_KEYS) || !STATUSES.has(day.status)
      || (day.reason_code !== null && (typeof day.reason_code !== "string" || day.reason_code.length > 120))
      || (day.status === "AVAILABLE" && day.reason_code !== null)
      || (day.status !== "AVAILABLE" && day.reason_code === null)) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_DAY_STATUS_INVALID");
    }
    assertDaySource(day.date_utc, day);
    if (!hasExactKeys(day.completeness, COMPLETENESS_KEYS)
      || day.completeness.expected_interval_count !== ROWS_PER_DAY
      || !Number.isInteger(day.completeness.observed_interval_count)
      || day.completeness.observed_interval_count < 0 || day.completeness.observed_interval_count > ROWS_PER_DAY
      || !Array.isArray(day.completeness.missing_intervals_utc)
      || day.completeness.duplicate_count !== 0 || day.completeness.ordered !== true
      || day.completeness.complete !== (day.completeness.observed_interval_count === ROWS_PER_DAY && day.completeness.missing_intervals_utc.length === 0)
      || day.completeness.observed_interval_count + day.completeness.missing_intervals_utc.length !== ROWS_PER_DAY
      || (day.status === "AVAILABLE" && !day.completeness.complete)
      || (day.status === "PARTIAL" && day.completeness.complete)
      || (!(["AVAILABLE", "PARTIAL"].includes(day.status)) && day.completeness.observed_interval_count !== 0)) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_DAY_COMPLETENESS_INVALID");
    }
    const expectedMissing = day.completeness.missing_intervals_utc;
    const allowedMissing = new Set(expectedTimes(day.date_utc).map((timestamp) => new Date(timestamp).toISOString()));
    if (expectedMissing.some((timestamp, index) => !isCanonicalUtc(timestamp)
      || !allowedMissing.has(timestamp)
      || (index > 0 && timestamp <= expectedMissing[index - 1]))) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_MISSING_INTERVAL_INVALID");
    }
    if (!hasExactKeys(day.ingestion, INGESTION_KEYS)
      || !isCanonicalUtc(day.ingestion.ingested_at_utc)
      || typeof day.ingestion.transform_version !== "string"
      || (day.completeness.observed_interval_count > 0
        ? (!isDigest(day.ingestion.normalized_candles_sha256)
          || day.ingestion.day_data_path !== `missions/QO-AC001/data/normalized/${day.date_utc}.json`
          || !isDigest(day.ingestion.day_data_sha256))
        : (day.ingestion.normalized_candles_sha256 !== null || day.ingestion.day_data_path !== null || day.ingestion.day_data_sha256 !== null))) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_DAY_INGESTION_INVALID");
    }
  }

  const missingDays = value.days.filter((day) => day.completeness.observed_interval_count === 0).map((day) => day.date_utc);
  const incompleteDays = value.days.filter((day) => !day.completeness.complete).map((day) => day.date_utc);
  const observedCount = value.days.reduce((total, day) => total + day.completeness.observed_interval_count, 0);
  const missingCount = value.days.reduce((total, day) => total + day.completeness.missing_intervals_utc.length, 0);
  const complete = incompleteDays.length === 0 && observedCount === MAX_DAYS * ROWS_PER_DAY;
  if (!hasExactKeys(value.completeness, TOP_COMPLETENESS_KEYS)
    || value.completeness.expected_interval_count !== MAX_DAYS * ROWS_PER_DAY
    || value.completeness.observed_interval_count !== observedCount
    || JSON.stringify(value.completeness.missing_day_dates_utc) !== JSON.stringify(missingDays)
    || JSON.stringify(value.completeness.incomplete_day_dates_utc) !== JSON.stringify(incompleteDays)
    || value.completeness.missing_interval_count !== missingCount
    || value.completeness.duplicate_count !== 0 || value.completeness.ordered !== true
    || value.completeness.complete !== complete
    || value.source_status !== (complete ? "AVAILABLE" : "PARTIAL")) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_COMPLETENESS_INVALID");
  }
  if (!hasExactKeys(value.ingestion, ["cataloged_at_utc", "transform_version", "normalized_candles_sha256"])
    || !isCanonicalUtc(value.ingestion.cataloged_at_utc)
    || value.ingestion.transform_version !== "qo-public-market-catalog-ingest/1.0.0"
    || !isDigest(value.ingestion.normalized_candles_sha256)) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_INGESTION_INVALID");
  }
  return value;
}

/** @param {CatalogCandle[]} candles */
function canonicalCandleBytes(candles) {
  return new TextEncoder().encode(candles.map((candle) => CANDLE_KEYS.map((key) => {
    const value = candle[key];
    if (!FLOAT_CANDLE_KEYS.has(key)) return String(value);
    const bytes = new ArrayBuffer(8);
    new DataView(bytes).setFloat64(0, /** @type {number} */ (value));
    return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }).join("|")).join("\n"));
}

/** @param {CatalogCandle[]} candles */
async function digestCandles(candles) {
  if (!globalThis.crypto?.subtle) throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_DIGEST_API_UNAVAILABLE");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", canonicalCandleBytes(candles));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Validate normalized day partitions and return their ordered combined candles. */
/** @param {unknown} value @returns {{schema_version:string,catalog_sha256:string,catalog:Record<string,any>,candles:CatalogCandle[]}} */
export function validatePublicMarketCatalogWorkspace(value) {
  if (!hasExactKeys(value, ["schema_version", "catalog_sha256", "catalog_json", "candles"])
    || value.schema_version !== WORKSPACE_SCHEMA || value.catalog_sha256 !== EXPECTED_CATALOG_SHA256
    || typeof value.catalog_json !== "string" || value.catalog_json.length > 512 * 1024
    || !Array.isArray(value.candles)) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_WORKSPACE_INVALID");
  }
  let catalog;
  try {
    catalog = validatePublicMarketCatalog(JSON.parse(value.catalog_json));
  } catch (error) {
    if (error instanceof PublicMarketCatalogContractError) throw error;
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_JSON_INVALID");
  }
  const candles = /** @type {CatalogCandle[]} */ (value.candles);
  if (candles.length !== catalog.completeness.observed_interval_count
    || candles.length > MAX_DAYS * ROWS_PER_DAY) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_ROW_COUNT_INVALID");
  }
  let previous = null;
  for (const candle of candles) {
    if (!hasExactKeys(candle, CANDLE_KEYS)
      || !Number.isSafeInteger(candle.source_open_time_ms) || !Number.isSafeInteger(candle.source_close_time_ms)
      || !isCanonicalUtc(candle.start_utc) || !isCanonicalUtc(candle.source_close_utc) || !isCanonicalUtc(candle.end_utc_exclusive)) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_CANDLE_INVALID");
    }
    const open = candle.source_open_time_ms;
    if (open < Date.parse(catalog.period.start_utc) || open >= Date.parse(catalog.period.end_utc_exclusive)
      || open % INTERVAL_MS !== 0 || candle.source_close_time_ms !== open + INTERVAL_MS - 1
      || Date.parse(candle.start_utc) !== open || Date.parse(candle.source_close_utc) !== candle.source_close_time_ms
      || Date.parse(candle.end_utc_exclusive) !== open + INTERVAL_MS || (previous !== null && open <= previous)) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_CANDLE_TIME_INVALID");
    }
    if (![candle.open, candle.high, candle.low, candle.close].every((number) => Number.isFinite(number) && number > 0)
      || !Number.isFinite(candle.volume) || candle.volume < 0
      || candle.high < Math.max(candle.open, candle.close) || candle.low > Math.min(candle.open, candle.close)
      || candle.high < candle.low) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_CANDLE_VALUE_INVALID");
    }
    previous = open;
  }
  for (const day of catalog.days) {
    const dayCandles = candles.filter((candle) => candle.start_utc.startsWith(`${day.date_utc}T`));
    if (dayCandles.length !== day.completeness.observed_interval_count
      || JSON.stringify(missingIntervals(dayCandles, day.date_utc)) !== JSON.stringify(day.completeness.missing_intervals_utc)) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_DAY_COVERAGE_MISMATCH");
    }
  }
  return { schema_version: value.schema_version, catalog_sha256: value.catalog_sha256, catalog, candles };
}

/** Classify a workspace dataset only after its catalog, source rows, and digests have been validated. */
/** @param {{candles: CatalogCandle[]} & Record<string, any>} dataset */
export function classifyVerifiedPublicMarketCatalog(dataset) {
  if (!isPlainRecord(dataset) || !Array.isArray(dataset.candles)) {
    throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_WORKSPACE_INVALID");
  }
  return dataset.candles.length === 0 ? { status: "empty", dataset } : { status: "ready", dataset };
}

/** @param {string} value */
async function digestText(value) {
  if (!globalThis.crypto?.subtle) throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_DIGEST_API_UNAVAILABLE");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** @param {unknown} value @param {{loading?:boolean}} [options] */
export async function resolvePublicMarketCatalogReadState(value, { loading = false } = {}) {
  if (loading) return { status: "loading" };
  if (value === null || value === undefined) return { status: "missing", reason: "SOURCE_NOT_CONFIGURED" };
  if (isPlainRecord(value) && value.status === "unknown") {
    return { status: "missing", reason: typeof value.reason_code === "string" ? value.reason_code : "SOURCE_NOT_CONFIGURED" };
  }
  if (isPlainRecord(value) && value.status === "error") {
    return { status: "error", reason: typeof value.reason_code === "string" ? value.reason_code : "PUBLIC_MARKET_CATALOG_READ_FAILED" };
  }
  try {
    if (!isPlainRecord(value) || typeof value.catalog_json !== "string"
      || await digestText(value.catalog_json) !== EXPECTED_CATALOG_SHA256) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_DIGEST_INVALID");
    }
    const dataset = validatePublicMarketCatalogWorkspace(value);
    const candles = /** @type {CatalogCandle[]} */ (dataset.candles);
    if (await digestCandles(candles) !== dataset.catalog.ingestion.normalized_candles_sha256) {
      throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_CANDLE_DIGEST_INVALID");
    }
    for (const day of dataset.catalog.days) {
      const dayCandles = candles.filter((candle) => candle.start_utc.startsWith(`${day.date_utc}T`));
      if (dayCandles.length > 0 && await digestCandles(dayCandles) !== day.ingestion.normalized_candles_sha256) {
        throw new PublicMarketCatalogContractError("PUBLIC_MARKET_CATALOG_DAY_DIGEST_INVALID");
      }
    }
    return classifyVerifiedPublicMarketCatalog(dataset);
  } catch (error) {
    return {
      status: "error",
      reason: error instanceof PublicMarketCatalogContractError ? error.code : "PUBLIC_MARKET_CATALOG_VALIDATION_ERROR",
    };
  }
}

export const PUBLIC_MARKET_CATALOG_LIMITS = Object.freeze({
  expectedCatalogSha256: EXPECTED_CATALOG_SHA256,
  maxDays: MAX_DAYS,
  rowsPerDay: ROWS_PER_DAY,
  maxArchiveBytes: MAX_ARCHIVE_BYTES,
  maxChecksumBytes: MAX_CHECKSUM_BYTES,
  maxNormalizedDayBytes: MAX_NORMALIZED_DAY_BYTES,
});
