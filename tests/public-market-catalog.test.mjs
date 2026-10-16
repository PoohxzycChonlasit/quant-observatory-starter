import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  PublicMarketCatalogContractError,
  PUBLIC_MARKET_CATALOG_LIMITS,
  classifyVerifiedPublicMarketCatalog,
  resolvePublicMarketCatalogReadState,
  validatePublicMarketCatalog,
  validatePublicMarketCatalogWorkspace,
} from "../src/lib/public-market-catalog-contract.js";
import {
  PublicMarketCatalogAdapterError,
  readPublicMarketCatalogAtRoot,
} from "../src/lib/public-market-catalog-adapter.js";
import { calculateMarketAnalytics } from "../src/lib/market-analytics.js";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("fixed catalog reader returns the admitted source and all 30 validated daily partitions", async () => {
  const workspace = await readPublicMarketCatalogAtRoot(repositoryRoot);
  const state = await resolvePublicMarketCatalogReadState(workspace);
  assert.equal(state.status, "ready");
  assert.equal(state.dataset.catalog.days.length, 30);
  assert.equal(state.dataset.candles.length, 8_640);
  assert.equal(state.dataset.catalog.source_status, "AVAILABLE");
  assert.equal(state.dataset.catalog.completeness.missing_interval_count, 0);
  assert.equal(state.dataset.catalog_sha256, PUBLIC_MARKET_CATALOG_LIMITS.expectedCatalogSha256);
  assert.equal(state.dataset.candles[0].start_utc, "2026-09-15T00:00:00.000Z");
  assert.equal(state.dataset.candles.at(-1).start_utc, "2026-10-14T23:55:00.000Z");
  assert.equal(state.dataset.catalog.days.find((day) => day.date_utc === "2026-10-01").acquisition.capture_time_for_accepted_v1_archive, "UNKNOWN");
  const analytics = calculateMarketAnalytics(state.dataset.candles);
  assert.equal(analytics.length, 8_640);
  assert.equal(analytics.at(-1).source_open_time_ms, state.dataset.candles.at(-1).source_open_time_ms);
});

test("late analytics cursors remain prefix-only across the 2,000-row boundary", async () => {
  const workspace = await readPublicMarketCatalogAtRoot(repositoryRoot);
  const state = await resolvePublicMarketCatalogReadState(workspace);
  assert.equal(state.status, "ready");
  const candles = state.dataset.candles;
  const cursorIndex = 4_321;
  const prefix = candles.slice(0, cursorIndex + 1);
  const baseline = calculateMarketAnalytics(prefix);
  const changedFuture = candles.map((candle, index) => index > cursorIndex
    ? { ...candle, close: candle.close * 1.1, high: candle.high * 1.1, volume: candle.volume * 3 }
    : candle);
  const afterFutureMutation = calculateMarketAnalytics(changedFuture).slice(0, cursorIndex + 1);
  const replayPrefix = calculateMarketAnalytics(changedFuture.slice(0, cursorIndex + 1));
  assert.deepEqual(afterFutureMutation, baseline);
  assert.deepEqual(replayPrefix, baseline);
  assert.equal(baseline.at(-1).source_open_time_ms, candles[cursorIndex].source_open_time_ms);
});

test("catalog reader distinguishes missing files and rejects changed source bytes", async () => {
  const missingRoot = await mkdtemp(resolve(tmpdir(), "qo-market-missing-"));
  const missingPartitionRoot = await mkdtemp(resolve(tmpdir(), "qo-market-partition-missing-"));
  const changedRoot = await mkdtemp(resolve(tmpdir(), "qo-market-changed-"));
  try {
    await assert.rejects(readPublicMarketCatalogAtRoot(missingRoot), (error) => (
      error instanceof PublicMarketCatalogAdapterError && error.code === "PUBLIC_MARKET_CATALOG_MISSING"
    ));

    const missingDataDir = resolve(missingPartitionRoot, "missions/QO-AC001/data");
    await mkdir(missingDataDir, { recursive: true });
    await copyFile(resolve(repositoryRoot, "missions/QO-AC001/data/catalog.json"), resolve(missingDataDir, "catalog.json"));
    await assert.rejects(readPublicMarketCatalogAtRoot(missingPartitionRoot), (error) => (
      error instanceof PublicMarketCatalogAdapterError && error.code === "PUBLIC_MARKET_CATALOG_PARTITION_MISSING"
    ));

    const dataDir = resolve(changedRoot, "missions/QO-AC001/data");
    const normalizedDir = resolve(dataDir, "normalized");
    await mkdir(normalizedDir, { recursive: true });
    await copyFile(resolve(repositoryRoot, "missions/QO-AC001/data/catalog.json"), resolve(dataDir, "catalog.json"));
    await writeFile(resolve(normalizedDir, "2026-09-15.json"), "{}\n", "utf8");
    await assert.rejects(readPublicMarketCatalogAtRoot(changedRoot), (error) => (
      error instanceof PublicMarketCatalogAdapterError && error.code === "PUBLIC_MARKET_CATALOG_DAY_FILE_DIGEST_INVALID"
    ));
  } finally {
    await rm(missingRoot, { recursive: true, force: true });
    await rm(missingPartitionRoot, { recursive: true, force: true });
    await rm(changedRoot, { recursive: true, force: true });
  }
});

test("catalog contract preserves explicit unknown/error states and rejects malformed metadata", async () => {
  assert.deepEqual(await resolvePublicMarketCatalogReadState(undefined, { loading: true }), { status: "loading" });
  assert.deepEqual(await resolvePublicMarketCatalogReadState({ status: "unknown", reason_code: "SOURCE_MISSING" }), {
    status: "missing", reason: "SOURCE_MISSING",
  });
  assert.deepEqual(await resolvePublicMarketCatalogReadState({ status: "error", reason_code: "SOURCE_CHANGED" }), {
    status: "error", reason: "SOURCE_CHANGED",
  });
  assert.throws(() => validatePublicMarketCatalogWorkspace({
    schema_version: "qo.public-market-catalog-workspace.v1",
    catalog_sha256: PUBLIC_MARKET_CATALOG_LIMITS.expectedCatalogSha256,
    catalog_json: "{",
    candles: [],
  }), (error) => error instanceof PublicMarketCatalogContractError && error.code === "PUBLIC_MARKET_CATALOG_JSON_INVALID");
});

test("validated zero-row catalogs retain an empty state instead of becoming missing", () => {
  const emptyDataset = { catalog: { source_status: "PARTIAL", completeness: { observed_interval_count: 0 } }, candles: [] };
  assert.deepEqual(classifyVerifiedPublicMarketCatalog(emptyDataset), { status: "empty", dataset: emptyDataset });
});

test("catalog contract retains MISSING, UNKNOWN, BLOCKED, and ERROR day states", async () => {
  const workspace = await readPublicMarketCatalogAtRoot(repositoryRoot);
  const original = JSON.parse(workspace.catalog_json);
  for (const status of ["MISSING", "UNKNOWN", "BLOCKED", "ERROR"]) {
    const catalog = structuredClone(original);
    const day = catalog.days[0];
    day.status = status;
    day.reason_code = `SOURCE_${status}`;
    for (const key of ["archive_sha256", "official_sha256", "checksum_file_sha256", "csv_sha256", "archive_bytes", "checksum_file_bytes", "csv_bytes", "csv_member", "archive_last_modified_header", "archive_last_modified_utc", "checksum_last_modified_header", "checksum_last_modified_utc", "metadata_observed_at_utc", "archive_etag", "checksum_etag", "archive_http_date", "checksum_http_date", "archive_http_status", "checksum_http_status", "archive_effective_url", "checksum_effective_url", "archive_response_sha256", "checksum_response_sha256", "raw_archive_path", "raw_checksum_path"]) {
      day.source[key] = null;
    }
    day.source.checksum_verified = false;
    day.acquisition = {
      source_origin: "NOT_AVAILABLE",
      archive_captured_at_utc: null,
      checksum_captured_at_utc: null,
      archive_attempt_count: null,
      checksum_attempt_count: null,
      capture_time_for_accepted_v1_archive: null,
    };
    day.completeness = {
      expected_interval_count: 288,
      observed_interval_count: 0,
      missing_intervals_utc: Array.from({ length: 288 }, (_, index) => new Date(Date.parse(`${day.date_utc}T00:00:00.000Z`) + index * 300_000).toISOString()),
      duplicate_count: 0,
      ordered: true,
      complete: false,
    };
    day.ingestion.normalized_candles_sha256 = null;
    day.ingestion.day_data_path = null;
    day.ingestion.day_data_sha256 = null;
    catalog.source_status = "PARTIAL";
    catalog.completeness.observed_interval_count -= 288;
    catalog.completeness.missing_day_dates_utc = [day.date_utc];
    catalog.completeness.incomplete_day_dates_utc = [day.date_utc];
    catalog.completeness.missing_interval_count = 288;
    catalog.completeness.complete = false;
    assert.equal(validatePublicMarketCatalog(catalog).days[0].status, status);
  }
  const staleCatalog = structuredClone(original);
  staleCatalog.days[0].status = "STALE";
  assert.throws(() => validatePublicMarketCatalog(staleCatalog), (error) => (
    error instanceof PublicMarketCatalogContractError && error.code === "PUBLIC_MARKET_CATALOG_DAY_STATUS_INVALID"
  ));
});

test("browser validation rejects changed normalized rows and changed catalog metadata", async () => {
  const workspace = await readPublicMarketCatalogAtRoot(repositoryRoot);
  const changedCandle = structuredClone(workspace);
  changedCandle.candles[0].volume += 1;
  assert.deepEqual(await resolvePublicMarketCatalogReadState(changedCandle), {
    status: "error", reason: "PUBLIC_MARKET_CATALOG_CANDLE_DIGEST_INVALID",
  });

  const changedCatalog = { ...workspace, catalog_json: workspace.catalog_json.replace('"source_status": "AVAILABLE"', '"source_status": "PARTIAL"') };
  assert.deepEqual(await resolvePublicMarketCatalogReadState(changedCatalog), {
    status: "error", reason: "PUBLIC_MARKET_CATALOG_DIGEST_INVALID",
  });
});
