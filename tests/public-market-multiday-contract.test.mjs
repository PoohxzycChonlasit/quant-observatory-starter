import assert from "node:assert/strict";
import test from "node:test";
import dataset from "../src/data/public-market/btcusdt-5m-2026-09-30--2026-10-02.json" with { type: "json" };
import {
  createPublicMarketMultidayFrame,
  PublicMarketMultidayContractError,
  resolvePublicMarketMultidayReadState,
  validatePublicMarketMultidayDataset,
} from "../src/lib/public-market-multiday-contract.js";
import {
  MARKET_CHART_WINDOW_ROWS,
  marketChartCenterX,
  selectMarketChartWindow,
} from "../src/lib/market-chart-window.js";

const copy = () => structuredClone(dataset);

test("three pinned UTC source days validate with exact rows and source-time semantics", () => {
  const valid = validatePublicMarketMultidayDataset(dataset);
  assert.equal(valid.schema_version, "qo.public-market-multiday.v1");
  assert.deepEqual(valid.days.map((day) => day.date_utc), ["2026-09-30", "2026-10-01", "2026-10-02"]);
  assert.deepEqual(valid.days.map((day) => day.completeness.observed_interval_count), [288, 288, 288]);
  assert.deepEqual(valid.days.map((day) => day.completeness.complete), [true, true, true]);
  assert.equal(valid.candles.length, 864);
  assert.equal(valid.completeness.expected_interval_count, 864);
  assert.equal(valid.completeness.missing_intervals_utc.length, 0);
  assert.equal(valid.candles[287].source_close_time_ms, valid.candles[287].source_open_time_ms + 299_999);
  assert.equal(valid.candles[287].end_utc_exclusive, "2026-10-01T00:00:00.000Z");
  assert.equal(valid.candles[288].start_utc, "2026-10-01T00:00:00.000Z");
  assert.equal(valid.candles[288].source_open_time_ms - valid.candles[287].source_open_time_ms, 300_000);
});

test("read state distinguishes loading, missing, ready, and malformed source data", async () => {
  assert.deepEqual(await resolvePublicMarketMultidayReadState(undefined, { loading: true }), { status: "loading" });
  assert.deepEqual(await resolvePublicMarketMultidayReadState(null), { status: "missing", reason: "SOURCE_NOT_CONFIGURED" });
  assert.equal((await resolvePublicMarketMultidayReadState(dataset)).status, "ready");

  const malformed = copy();
  malformed.days[0].source.archive_url = "https://other.invalid/source.zip";
  assert.deepEqual(await resolvePublicMarketMultidayReadState(malformed), {
    status: "error",
    reason: "PUBLIC_MARKET_MULTIDAY_PROVENANCE_INVALID",
  });
});

test("fixed per-day URLs, raw hashes, checksum evidence, and capture timestamps reject changes", () => {
  for (const mutate of [
    (value) => { value.days[0].source.archive_url += "?redirect=1"; },
    (value) => { value.days[1].source.archive_sha256 = "f".repeat(64); },
    (value) => { value.days[2].source.checksum_file_sha256 = "0".repeat(64); },
    (value) => { value.days[2].source.redirects_followed = true; },
    (value) => { value.days[0].acquisition.archive_captured_at_utc = "2026-10-16T00:00:00.000Z"; },
  ]) {
    const changed = copy();
    mutate(changed);
    assert.throws(() => validatePublicMarketMultidayDataset(changed), PublicMarketMultidayContractError);
  }
  assert.equal(dataset.days[1].acquisition.capture_time_for_accepted_v1_archive, "UNKNOWN");
  assert.equal(dataset.days[1].acquisition.archive_captured_at_utc, null);
});

test("normalized digest changes and missing rows fail closed rather than fabricating coverage", async () => {
  const changed = copy();
  changed.candles[0].volume += 1;
  assert.deepEqual(await resolvePublicMarketMultidayReadState(changed), {
    status: "error",
    reason: "PUBLIC_MARKET_MULTIDAY_CANDLE_DIGEST_INVALID",
  });

  const missing = copy();
  missing.candles.splice(287, 1);
  assert.throws(() => validatePublicMarketMultidayDataset(missing), /ROW_LIMIT_INVALID/);
});

test("cursors at both sides of UTC midnight and the final candle expose prefixes only", () => {
  for (const index of [287, 288, 863]) {
    const frame = createPublicMarketMultidayFrame(dataset.candles, index);
    assert.equal(frame.cursor_index, index);
    assert.equal(frame.visible_candles.length, index + 1);
    assert.equal(frame.current_candle, dataset.candles[index]);
    assert.equal(frame.visible_candles.at(-1).source_open_time_ms, dataset.candles[index].source_open_time_ms);
    assert.equal(frame.visible_candles.includes(dataset.candles[index + 1]), false);
    assert.equal(Object.hasOwn(frame, "future_candles"), false);
    assert.equal(frame.at_end, index === 863);
  }
  for (const index of [-1, 0.5, 864]) {
    assert.throws(() => createPublicMarketMultidayFrame(dataset.candles, index), PublicMarketMultidayContractError);
  }
});

test("chart window stays at 288 source-time slots and leaves missing slots blank", () => {
  const prefix = dataset.candles.slice(0, 864);
  const finalWindow = selectMarketChartWindow(prefix, prefix.at(-1).source_open_time_ms, prefix[0].source_open_time_ms);
  assert.equal(finalWindow.slot_count, MARKET_CHART_WINDOW_ROWS);
  assert.equal(finalWindow.candles.length, MARKET_CHART_WINDOW_ROWS);
  assert.equal(finalWindow.candles.at(-1), prefix.at(-1));

  const gapped = [prefix[286], prefix[287], prefix[289]];
  const gappedWindow = selectMarketChartWindow(gapped, prefix[289].source_open_time_ms, prefix[286].source_open_time_ms);
  assert.equal(gappedWindow.slot_count, 4);
  assert.equal(gappedWindow.candles.length, 3);
  assert.equal(marketChartCenterX(gappedWindow.candles[2].source_open_time_ms, gappedWindow, 960)
    - marketChartCenterX(gappedWindow.candles[1].source_open_time_ms, gappedWindow, 960), 480);
  assert.ok(gappedWindow.candles.every((candle) => candle.source_open_time_ms <= gappedWindow.end_time_ms));
});
