import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  createPublicMarketFrame,
  PublicMarketContractError,
  resolvePublicMarketReadState,
  validatePublicMarketDataset,
} from "../src/lib/public-market-contract.js";

const dataPath = new URL("../src/data/public-market/btcusdt-5m-2026-10-01.json", import.meta.url);
const sourceDocument = JSON.parse(await readFile(dataPath, "utf8"));
const copy = () => structuredClone(sourceDocument);

test("the captured official source validates as 288 complete public market candles", () => {
  const dataset = validatePublicMarketDataset(sourceDocument);
  assert.equal(dataset.schema_version, "qo.public-market-candles.v1");
  assert.equal(dataset.dataset_kind, "PUBLIC_HISTORICAL_MARKET");
  assert.equal(dataset.market.symbol, "BTCUSDT");
  assert.equal(dataset.candles.length, 288);
  assert.equal(dataset.completeness.complete, true);
  assert.equal(dataset.source.checksum_verified, true);
  assert.equal(dataset.source.archive_sha256, "10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e");
});

test("the market-only contract remains distinct from strategy Replay V1", () => {
  const replayLike = { ...copy(), schema_version: "qo.replay-dataset.v1" };
  assert.throws(() => validatePublicMarketDataset(replayLike), /PUBLIC_MARKET_DOCUMENT_INVALID/);
});

test("read state preserves loading, missing, and malformed-source error", async () => {
  assert.deepEqual(await resolvePublicMarketReadState(undefined, { loading: true }), { status: "loading" });
  assert.deepEqual(await resolvePublicMarketReadState(null), { status: "missing", reason: "SOURCE_NOT_CONFIGURED" });
  const malformed = copy();
  malformed.source.archive_url = "https://example.invalid/data.zip";
  assert.deepEqual(await resolvePublicMarketReadState(malformed), {
    status: "error",
    reason: "PUBLIC_MARKET_PROVENANCE_INVALID",
  });
});

test("available state requires the pinned normalized candle digest", async () => {
  assert.equal((await resolvePublicMarketReadState(sourceDocument)).status, "ready");

  const changedCandles = copy();
  changedCandles.candles[0].volume += 1;
  assert.deepEqual(await resolvePublicMarketReadState(changedCandles), {
    status: "error",
    reason: "PUBLIC_MARKET_CANDLE_DIGEST_INVALID",
  });

  const changedClaim = copy();
  changedClaim.ingestion.normalized_candles_sha256 = "f".repeat(64);
  assert.throws(() => validatePublicMarketDataset(changedClaim), /PUBLIC_MARKET_INGESTION_INVALID/);
});

test("official digest, allowlisted host, and no-redirect provenance are bound", () => {
  for (const mutate of [
    (dataset) => { dataset.source.archive_sha256 = "f".repeat(64); },
    (dataset) => { dataset.source.host = "other.example"; },
    (dataset) => { dataset.source.redirects_followed = true; },
    (dataset) => { dataset.source.checksum_verified = false; },
  ]) {
    const dataset = copy();
    mutate(dataset);
    assert.throws(() => validatePublicMarketDataset(dataset), /PUBLIC_MARKET_PROVENANCE_INVALID/);
  }
});

test("timestamp conversion preserves the inclusive source close and normalizes a half-open interval", () => {
  const first = sourceDocument.candles[0];
  assert.equal(first.source_close_time_ms, first.source_open_time_ms + 299_999);
  assert.equal(Date.parse(first.end_utc_exclusive), first.source_open_time_ms + 300_000);
  assert.notEqual(first.source_close_time_ms, Date.parse(first.end_utc_exclusive));
});

test("missing intervals are reported explicitly and do not create candles", () => {
  const incomplete = copy();
  incomplete.candles.splice(1, 1);
  incomplete.completeness.observed_interval_count = incomplete.candles.length;
  incomplete.completeness.missing_intervals_utc = ["2026-10-01T00:05:00.000Z"];
  incomplete.completeness.complete = false;
  const validated = validatePublicMarketDataset(incomplete);
  assert.equal(validated.candles.length, 287);
  assert.deepEqual(validated.completeness.missing_intervals_utc, ["2026-10-01T00:05:00.000Z"]);
  assert.equal(validated.completeness.complete, false);
});

test("duplicate, out-of-order, invalid OHLC, and false completeness are rejected", () => {
  const duplicate = copy();
  duplicate.candles[1] = structuredClone(duplicate.candles[0]);
  assert.throws(() => validatePublicMarketDataset(duplicate), /PUBLIC_MARKET_CANDLE_TIME_INVALID/);

  const unordered = copy();
  [unordered.candles[0], unordered.candles[1]] = [unordered.candles[1], unordered.candles[0]];
  assert.throws(() => validatePublicMarketDataset(unordered), /PUBLIC_MARKET_CANDLE_TIME_INVALID/);

  const malformedOhlc = copy();
  malformedOhlc.candles[0].high = malformedOhlc.candles[0].low - 1;
  assert.throws(() => validatePublicMarketDataset(malformedOhlc), /PUBLIC_MARKET_CANDLE_VALUE_INVALID/);

  const incorrectMissingList = copy();
  incorrectMissingList.completeness.missing_intervals_utc = ["2026-10-01T00:05:00.000Z"];
  assert.throws(() => validatePublicMarketDataset(incorrectMissingList), /PUBLIC_MARKET_COMPLETENESS_INVALID/);
});

test("playback exposes only the candle prefix through its cursor", () => {
  const candles = sourceDocument.candles;
  const firstFrame = createPublicMarketFrame(candles, 0);
  assert.equal(firstFrame.visible_candles.length, 1);
  assert.equal(firstFrame.current_candle, candles[0]);
  assert.equal(firstFrame.at_end, false);
  assert.equal(Object.hasOwn(firstFrame, "future_candles"), false);

  const middleFrame = createPublicMarketFrame(candles, 40);
  assert.equal(middleFrame.visible_candles.length, 41);
  assert.equal(middleFrame.visible_candles.at(-1), candles[40]);
  assert.equal(middleFrame.visible_candles.includes(candles[41]), false);

  const finalFrame = createPublicMarketFrame(candles, candles.length - 1);
  assert.equal(finalFrame.at_end, true);
  assert.equal(finalFrame.current_candle, candles.at(-1));
});

test("playback cursor rejects empty, fractional, negative, and past-end indexes", () => {
  for (const [candles, index] of [[[], 0], [sourceDocument.candles, -1], [sourceDocument.candles, 0.5], [sourceDocument.candles, 288]]) {
    assert.throws(() => createPublicMarketFrame(candles, index), PublicMarketContractError);
  }
});
