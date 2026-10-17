import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { readPublicMarketCatalogAtRoot } from "../src/lib/public-market-catalog-adapter.js";
import { resolvePublicMarketCatalogReadState } from "../src/lib/public-market-catalog-contract.js";
import {
  createResearchDatasetProvenance,
  createResearchRun,
  createResearchRunV2,
  DEFAULT_RESEARCH_LAB_CONFIG,
  deriveSmaCrossoverSignals,
  RESEARCH_LAB_CLASSIFICATION,
  researchSha256,
  serializeResearchRunReportMarkdown,
  simulateSmaCrossover,
  validateResearchLabConfig,
  validateResearchRun,
} from "../src/lib/research-lab-model.js";
import { isAuthorizedResearchLabOrigin, readBoundedResearchLabJson, ResearchLabHttpError } from "../src/lib/research-lab-http.js";
import {
  createResearchLabBackupAtRoot,
  readResearchRunAtRoot,
  readResearchRunsAtRoot,
  ResearchLabStoreError,
  restoreResearchLabBackupAtRoot,
  saveResearchRunAtRoot,
  validateResearchLabBackup,
} from "../src/lib/research-lab-store.js";

const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const startMs = Date.parse("2026-01-01T00:00:00.000Z");
const intervalMs = 300_000;
const fixedResponse = await readPublicMarketCatalogAtRoot(REPOSITORY_ROOT);
const fixedReadState = await resolvePublicMarketCatalogReadState(fixedResponse);
const fixedDataset = fixedReadState.status === "ready" ? fixedReadState.dataset : null;
const fixedProvenance = fixedDataset ? createResearchDatasetProvenance(fixedResponse) : null;
const fixedRun = fixedDataset && fixedProvenance
  ? createResearchRun(fixedDataset.candles, fixedProvenance, DEFAULT_RESEARCH_LAB_CONFIG)
  : null;
const fixedV2Run = fixedDataset && fixedProvenance
  ? createResearchRunV2(fixedDataset.candles, fixedProvenance, DEFAULT_RESEARCH_LAB_CONFIG)
  : null;

function makeCandles(closes, opens = closes) {
  return closes.map((close, index) => {
    const open = opens[index];
    const time = startMs + index * intervalMs;
    const high = Math.max(open, close) + 0.25;
    const low = Math.min(open, close) - 0.25;
    return {
      source_open_time_ms: time,
      source_close_time_ms: time + intervalMs - 1,
      start_utc: new Date(time).toISOString(),
      source_close_utc: new Date(time + intervalMs - 1).toISOString(),
      end_utc_exclusive: new Date(time + intervalMs).toISOString(),
      open,
      high,
      low,
      close,
      volume: 1,
    };
  });
}

const crossoverCandles = makeCandles([5, 4, 3, 7, 8, 1, 2], [5, 4, 3, 7, 8, 8, 2]);
const smallConfig = {
  fast_period: 2,
  slow_period: 3,
  position_fraction: 0.1,
  fee_bps: 10,
  slippage_bps: 5,
  max_drawdown_fraction: 0.2,
};

test("fixed public catalog validates and creates a deterministic research manifest", (t) => {
  assert.equal(fixedReadState.status, "ready");
  if (!fixedDataset || !fixedProvenance || !fixedRun) return t.fail("Expected the pinned catalog and run to validate.");
  const second = createResearchRun(fixedDataset.candles, fixedProvenance, DEFAULT_RESEARCH_LAB_CONFIG);
  assert.equal(fixedProvenance.catalog_sha256, "a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28");
  assert.equal(fixedProvenance.normalized_candles_sha256, "ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0");
  assert.equal(fixedProvenance.observed_rows, 8_640);
  assert.equal(fixedRun.classification, RESEARCH_LAB_CLASSIFICATION);
  assert.equal(validateResearchRun(fixedRun), true);
  assert.equal(fixedRun.run_id, second.run_id);
  assert.equal(fixedRun.output_sha256, second.output_sha256);
  assert.equal(fixedRun.metrics.hypothetical_return_fraction, second.metrics.hypothetical_return_fraction);
  assert.ok(1 + fixedRun.parameter_sensitivity.filter((row) => row.status === "AVAILABLE").length + fixedRun.fee_slippage_sensitivity.length <= 25);
  assert.equal(fixedRun.fee_slippage_sensitivity.length, 9);
  assert.equal(fixedRun.time_segments[0].id, "EARLIER_IN_SAMPLE_EXPLORATORY");
  assert.equal(fixedRun.time_segments[1].id, "FORWARD_SEGMENT_UNSEALED");
  assert.equal(fixedRun.sample_assessment.forward_segment_status, "UNSEALED_NOT_INDEPENDENTLY_VALIDATED");
  assert.ok(fixedRun.fills.every((fill) => fill.signal_close_time_ms < fill.execution_open_time_ms));
  assert.ok(fixedRun.fills.every((fill) => fill.execution_delay_ms === 0));
  const inSample = fixedRun.time_segments[0].hypothetical_return_fraction;
  const forward = fixedRun.time_segments[1].hypothetical_return_fraction;
  assert.ok(Math.abs((1 + inSample) * (1 + forward) - (1 + fixedRun.metrics.hypothetical_return_fraction)) < 1e-8);
});

test("stored run validation rejects nested schema drift even when output digest is refreshed", (t) => {
  if (!fixedRun) return t.fail("Pinned source run is required for schema validation tests.");
  const withUnknownMetric = structuredClone(fixedRun);
  withUnknownMetric.metrics.unreviewed_value = 123;
  withUnknownMetric.output_sha256 = researchSha256(Object.fromEntries(
    Object.entries(withUnknownMetric).filter(([key]) => !["schema_version", "run_id", "output_sha256"].includes(key)),
  ));
  assert.equal(validateResearchRun(withUnknownMetric), false);

  const withUnknownProvenance = structuredClone(fixedRun);
  withUnknownProvenance.dataset_provenance.source_days[0].unapproved_field = "value";
  withUnknownProvenance.output_sha256 = researchSha256(Object.fromEntries(
    Object.entries(withUnknownProvenance).filter(([key]) => !["schema_version", "run_id", "output_sha256"].includes(key)),
  ));
  assert.equal(validateResearchRun(withUnknownProvenance), false);
});

test("V2 trace is deterministic, causally referenced, fill-correlated, and run-ID separated", (t) => {
  if (!fixedDataset || !fixedProvenance || !fixedRun || !fixedV2Run) return t.fail("Pinned source run is required for V2 trace tests.");
  const second = createResearchRunV2(fixedDataset.candles, fixedProvenance, DEFAULT_RESEARCH_LAB_CONFIG);
  assert.equal(fixedV2Run.schema_version, "qo.research-lab-run.v2");
  assert.equal(fixedV2Run.classification, RESEARCH_LAB_CLASSIFICATION);
  assert.equal(validateResearchRun(fixedV2Run), true);
  assert.equal(fixedV2Run.run_id, second.run_id);
  assert.equal(fixedV2Run.output_sha256, second.output_sha256);
  assert.notEqual(fixedV2Run.run_id, fixedRun.run_id);
  assert.deepEqual(fixedV2Run.metrics, fixedRun.metrics);
  assert.deepEqual(fixedV2Run.fills, fixedRun.fills);
  assert.deepEqual(fixedV2Run.risk_limit_event, fixedRun.risk_limit_event);
  assert.deepEqual(fixedV2Run.unfilled_signal, fixedRun.unfilled_signal);
  assert.equal(fixedV2Run.decision_trace.schema_version, "qo.research-lab-decision-trace.v1");
  assert.ok(fixedV2Run.decision_trace.events.length <= 8_641);
  assert.deepEqual(fixedV2Run.decision_trace.events.map((event) => event.sequence), fixedV2Run.decision_trace.events.map((_, index) => index + 1));
  assert.deepEqual(fixedV2Run.decision_trace.events, second.decision_trace.events);

  const linkedFillIndexes = new Set();
  for (const event of fixedV2Run.decision_trace.events) {
    const ref = event.source_candle;
    const sourceDay = fixedProvenance.source_days[ref.source_day_index];
    assert.equal(sourceDay.date_utc, ref.date_utc);
    assert.equal(ref.source_open_time_ms, Date.parse(`${ref.date_utc}T00:00:00.000Z`) + ref.row_index_in_partition * intervalMs);
    assert.equal(ref.source_close_time_ms, ref.source_open_time_ms + intervalMs - 1);
    assert.equal(event.decision_time_utc, new Date(ref.source_close_time_ms).toISOString());
    if (event.fill_index !== null) {
      assert.ok(!linkedFillIndexes.has(event.fill_index));
      linkedFillIndexes.add(event.fill_index);
      const fill = fixedV2Run.fills[event.fill_index];
      assert.equal(ref.source_open_time_ms, fill.signal_open_time_ms);
      assert.equal(event.execution_candle.source_open_time_ms, fill.execution_open_time_ms);
      assert.equal(event.disposition_time_utc, fill.execution_timestamp_utc);
    }
  }
  assert.equal(linkedFillIndexes.size, fixedV2Run.fills.length);
  assert.ok(Buffer.byteLength(JSON.stringify(fixedV2Run), "utf8") < 2 * 1024 * 1024);
});

test("V2 trace rejects refreshed-digest source-reference and fill-correlation tampering", (t) => {
  if (!fixedV2Run) return t.fail("Pinned V2 source run is required for negative controls.");
  for (const mutate of [
    (run) => { run.decision_trace.events[0].source_candle.row_index_in_partition += 1; },
    (run) => { run.decision_trace.events.find((event) => event.fill_index !== null).fill_index = 0xffff; },
    (run) => { run.decision_trace.events[0].unapproved_field = true; },
  ]) {
    const invalid = structuredClone(fixedV2Run);
    mutate(invalid);
    invalid.output_sha256 = researchSha256(Object.fromEntries(
      Object.entries(invalid).filter(([key]) => !["schema_version", "run_id", "output_sha256"].includes(key)),
    ));
    assert.equal(validateResearchRun(invalid), false);
    assert.throws(() => serializeResearchRunReportMarkdown(invalid), (error) => error.code === "RESEARCH_LAB_STORED_RUN_INVALID");
  }
});

test("Markdown run reports preserve validated provenance, simulation classification, and limits", (t) => {
  if (!fixedRun) return t.fail("Pinned source run is required for report serialization tests.");
  const report = serializeResearchRunReportMarkdown(fixedRun);
  assert.match(report, /Classification: `HYPOTHETICAL_OFFLINE_SIMULATION`/);
  assert.ok(report.includes(fixedRun.run_id));
  assert.ok(report.includes(fixedRun.output_sha256));
  assert.ok(report.includes(fixedRun.dataset_provenance.catalog_sha256));
  assert.ok(report.includes(fixedRun.dataset_provenance.normalized_candles_sha256));
  assert.match(report, /Source publication timestamp: UNKNOWN/);
  assert.match(report, /Run creation timestamp: UNKNOWN/);
  assert.match(report, /not realized PnL, an engine backtest, a live result/);
  assert.match(report, /not an independently validated out-of-sample result/);
  assert.match(report, /No export timestamp is included/);
  assert.ok(report.includes(`All ${fixedRun.fills.length} validated fills are listed.`));
  for (const day of fixedRun.dataset_provenance.source_days) {
    assert.ok(report.includes(day.archive_url));
    assert.ok(report.includes(day.archive_sha256));
    assert.ok(report.includes(day.checksum_url));
    assert.ok(report.includes(day.publisher_checksum_sha256));
    assert.ok(report.includes(day.checksum_file_sha256));
    assert.ok(report.includes(day.normalized_partition_path));
    assert.ok(report.includes(day.normalized_partition_sha256));
    assert.ok(report.includes(day.normalized_candles_sha256));
  }

  const changedRun = structuredClone(fixedRun);
  changedRun.metrics.ending_equity_usdt += 1;
  assert.throws(() => serializeResearchRunReportMarkdown(changedRun), (error) => error.code === "RESEARCH_LAB_STORED_RUN_INVALID");
});

test("V2 Markdown reports include deterministic explanations and exact decision provenance", (t) => {
  if (!fixedV2Run) return t.fail("Pinned V2 source run is required for report verification.");
  const report = serializeResearchRunReportMarkdown(fixedV2Run);
  assert.match(report, /## Decision trace/);
  assert.match(report, /HYPOTHETICAL_OFFLINE_SIMULATION/);
  assert.ok(report.includes("ordered events below are deterministic simulator decisions"));
  for (const event of fixedV2Run.decision_trace.events) {
    const sourceDay = fixedV2Run.dataset_provenance.source_days[event.source_candle.source_day_index];
    assert.ok(report.includes(sourceDay.normalized_partition_path));
    assert.ok(report.includes(sourceDay.normalized_partition_sha256));
    assert.ok(report.includes(String(event.source_candle.source_open_time_ms)));
    assert.ok(report.includes(String(event.source_candle.source_close_time_ms)));
    assert.ok(report.includes(event.reason_code.replaceAll("_", "\\_")));
  }
  assert.equal(serializeResearchRunReportMarkdown(fixedRun).includes("## Decision trace"), false);
});

test("SMA signals use completed closes and do not move when later candles change", () => {
  const initialPrefix = crossoverCandles.slice(0, 4);
  const laterChanged = [...initialPrefix, ...makeCandles([50, 1, 70], [90, 20, 100]).map((candle, index) => ({
    ...candle,
    source_open_time_ms: startMs + (index + 4) * intervalMs,
    source_close_time_ms: startMs + (index + 5) * intervalMs - 1,
    start_utc: new Date(startMs + (index + 4) * intervalMs).toISOString(),
    source_close_utc: new Date(startMs + (index + 5) * intervalMs - 1).toISOString(),
    end_utc_exclusive: new Date(startMs + (index + 5) * intervalMs).toISOString(),
  }))];
  const originalSignal = deriveSmaCrossoverSignals(initialPrefix, { fast_period: 2, slow_period: 3 });
  const changedSignals = deriveSmaCrossoverSignals(laterChanged, { fast_period: 2, slow_period: 3 });
  assert.deepEqual(originalSignal, [changedSignals[0]]);
  assert.equal(originalSignal[0].signal_index, 3);
  assert.equal(originalSignal[0].action, "ENTER_LONG");
});

test("fills happen at the next candle open with adverse slippage and fees", () => {
  const result = simulateSmaCrossover(crossoverCandles, smallConfig);
  assert.equal(result.fills.length, 2);
  const [entry, exit] = result.fills;
  assert.equal(entry.side, "BUY");
  assert.equal(entry.reason, "SMA_CROSSOVER_UP");
  assert.equal(entry.signal_timestamp_utc, crossoverCandles[3].source_close_utc);
  assert.equal(entry.execution_timestamp_utc, crossoverCandles[4].start_utc);
  assert.equal(entry.signal_close_time_ms + 1, entry.execution_open_time_ms);
  assert.ok(entry.hypothetical_fill_price > entry.observed_open_price);
  assert.ok(exit.hypothetical_fill_price < exit.observed_open_price);
  assert.equal(exit.reason, "SMA_CROSSOVER_DOWN");
  assert.equal(entry.quantity, exit.quantity);
  assert.ok(entry.fee_usdt > 0 && exit.fee_usdt > 0);
  assert.ok(result.metrics.total_fees_usdt > 0);
  assert.ok(result.metrics.final_cash_usdt >= 0);
  assert.equal(result.metrics.open_position_at_period_end, false);
});

test("decision trace explains candidates, records risk dispositions, and leaves final actions unfilled", () => {
  const riskConfig = { ...smallConfig, position_fraction: 0.25, max_drawdown_fraction: 0.02 };
  const riskCandles = makeCandles([5, 4, 3, 7, 8, 1, 2], [5, 4, 3, 7, 8, 8, 2]);
  const riskTrace = simulateSmaCrossover(riskCandles, riskConfig, { includeDecisionTrace: true }).decisionTrace;
  assert.equal(riskTrace[0].event_type, "CROSSOVER_CANDIDATE");
  const riskEvent = riskTrace.find((event) => event.event_type === "RISK_TRIGGER");
  assert.ok(riskEvent);
  assert.equal(riskEvent.decision_reason_code, "DRAWDOWN_TRIGGERED");
  assert.equal(riskEvent.risk_disposition, "TRIGGERED_AND_HALTED");
  assert.ok(riskEvent.risk_observation.observed_drawdown_fraction >= riskConfig.max_drawdown_fraction);
  const haltedCandidate = riskTrace.find((event) => event.decision_reason_code === "RISK_LIMIT_HALTED");
  assert.ok(haltedCandidate);
  assert.equal(haltedCandidate.disposition, "SUPPRESSED");

  const finalTrace = simulateSmaCrossover(crossoverCandles.slice(0, 4), smallConfig, { includeDecisionTrace: true }).decisionTrace;
  assert.equal(finalTrace.at(-1).decision_reason_code, "ENTRY_QUEUED");
  assert.equal(finalTrace.at(-1).disposition, "UNFILLED");
  assert.equal(finalTrace.at(-1).unfilled_status, "NO_NEXT_OBSERVED_CANDLE");
  assert.equal(finalTrace.at(-1).execution_candle_index, null);
});

test("decision trace for an observed prefix is unchanged when later candles change", () => {
  const prefix = crossoverCandles.slice(0, 4);
  const changedSuffix = makeCandles([50, 1, 70], [90, 20, 100]).map((candle, index) => ({
    ...candle,
    source_open_time_ms: startMs + (index + 4) * intervalMs,
    source_close_time_ms: startMs + (index + 5) * intervalMs - 1,
    start_utc: new Date(startMs + (index + 4) * intervalMs).toISOString(),
    source_close_utc: new Date(startMs + (index + 5) * intervalMs - 1).toISOString(),
    end_utc_exclusive: new Date(startMs + (index + 5) * intervalMs).toISOString(),
  }));
  const originalTrace = simulateSmaCrossover(prefix, smallConfig, { includeDecisionTrace: true }).decisionTrace;
  const changedTrace = simulateSmaCrossover([...prefix, ...changedSuffix], smallConfig, { includeDecisionTrace: true }).decisionTrace;
  const decisionFields = (event) => Object.fromEntries(Object.entries(event).filter(([key]) => ![
    "disposition", "disposition_time_utc", "fill_index", "execution_candle", "execution_candle_index", "unfilled_status",
  ].includes(key)));
  assert.deepEqual(decisionFields(originalTrace[0]), decisionFields(changedTrace[0]));
  assert.equal(originalTrace[0].source_candle_index, 3);
  assert.equal(originalTrace[0].decision_reason_code, "ENTRY_QUEUED");
});

test("final-candle crossover is explicitly left unfilled", () => {
  const result = simulateSmaCrossover(crossoverCandles.slice(0, 4), smallConfig);
  assert.equal(result.fills.length, 0);
  assert.equal(result.unfilledSignal.status, "NO_NEXT_OBSERVED_CANDLE");
  assert.equal(result.unfilledSignal.signal_close_time_ms, crossoverCandles[3].source_close_time_ms);
});

test("drawdown stop schedules a full exit at the next observed open and is not a loss cap", () => {
  const riskConfig = { ...smallConfig, position_fraction: 0.25, max_drawdown_fraction: 0.02 };
  const riskCandles = makeCandles([5, 4, 3, 7, 8, 1, 2], [5, 4, 3, 7, 8, 8, 2]);
  const result = simulateSmaCrossover(riskCandles, riskConfig);
  assert.equal(result.riskLimitEvent.status, "TRIGGERED");
  const flatten = result.fills.find((fill) => fill.reason === "MAX_DRAWDOWN_LIMIT");
  assert.ok(flatten);
  assert.equal(flatten.signal_timestamp_utc, riskCandles[5].source_close_utc);
  assert.equal(flatten.execution_timestamp_utc, riskCandles[6].start_utc);
  assert.ok(result.metrics.max_drawdown_fraction > riskConfig.max_drawdown_fraction);
  assert.equal(result.metrics.open_position_at_period_end, false);
});

test("maximum drawdown retains the peak that preceded its trough after later recovery highs", () => {
  const recoveryCandles = makeCandles([5, 4, 3, 7, 8, 1, 1, 2, 3, 10, 20, 30, 40, 50, 60]);
  const result = simulateSmaCrossover(recoveryCandles, {
    ...smallConfig,
    position_fraction: 0.25,
    fee_bps: 0,
    slippage_bps: 0,
    max_drawdown_fraction: 0.5,
  });
  assert.ok(result.metrics.ending_equity_usdt > result.metrics.initial_equity_usdt);
  assert.ok(Date.parse(result.metrics.max_drawdown_peak_timestamp_utc) < Date.parse(result.metrics.max_drawdown_trough_timestamp_utc));
  assert.equal(result.metrics.max_drawdown_peak_timestamp_utc, recoveryCandles[0].start_utc);
});

test("period-end holding stays marked without an invented liquidation", () => {
  const openAtEnd = makeCandles([5, 4, 3, 7, 8], [5, 4, 3, 7, 8]);
  const result = simulateSmaCrossover(openAtEnd, smallConfig);
  assert.equal(result.fills.length, 1);
  assert.equal(result.fills[0].side, "BUY");
  assert.equal(result.metrics.open_position_at_period_end, true);
  assert.ok(result.metrics.final_position_value_usdt > 0);
  assert.equal(result.metrics.exit_count, 0);
  assert.equal(result.unfilledSignal, null);
});

test("invalid, gapped, and out-of-range inputs fail instead of becoming zero results", () => {
  assert.throws(() => validateResearchLabConfig({ ...smallConfig, position_fraction: 0.3 }), (error) => error.code === "RESEARCH_LAB_CONFIG_OUT_OF_RANGE");
  assert.throws(() => simulateSmaCrossover([], smallConfig), (error) => error.code === "RESEARCH_LAB_CANDLE_COUNT_INVALID");
  const gapped = crossoverCandles.map((candle, index) => index < 4 ? candle : {
    ...candle,
    source_open_time_ms: candle.source_open_time_ms + intervalMs,
    source_close_time_ms: candle.source_close_time_ms + intervalMs,
    start_utc: new Date(candle.source_open_time_ms + intervalMs).toISOString(),
    source_close_utc: new Date(candle.source_close_time_ms + intervalMs).toISOString(),
    end_utc_exclusive: new Date(candle.source_open_time_ms + intervalMs * 2).toISOString(),
  });
  assert.throws(() => simulateSmaCrossover(gapped, smallConfig), (error) => error.code === "RESEARCH_LAB_CANDLE_TIME_OR_VALUE_INVALID");
  const malformed = crossoverCandles.map((candle, index) => index === 2 ? { ...candle, close: Number.NaN } : candle);
  assert.throws(() => simulateSmaCrossover(malformed, smallConfig), (error) => error.code === "RESEARCH_LAB_CANDLE_INVALID");
});

test("changed catalog data and unapproved provenance remain rejected", async () => {
  const changed = {
    ...fixedResponse,
    candles: fixedResponse.candles.map((candle, index) => index === 0
      ? { ...candle, close: candle.close + 0.1, high: Math.max(candle.high, candle.close + 0.1) }
      : candle),
  };
  const changedState = await resolvePublicMarketCatalogReadState(changed);
  assert.equal(changedState.status, "error");
  assert.equal(changedState.reason, "PUBLIC_MARKET_CATALOG_CANDLE_DIGEST_INVALID");
  assert.throws(() => createResearchRun(changed.candles, fixedProvenance, DEFAULT_RESEARCH_LAB_CONFIG), (error) => error.code === "RESEARCH_LAB_DATASET_CANDLE_DIGEST_INVALID");
  assert.throws(() => createResearchDatasetProvenance({ ...fixedResponse, catalog_sha256: "0".repeat(64) }), (error) => error.code === "RESEARCH_LAB_DATASET_NOT_ADMITTED");
  assert.throws(() => createResearchDatasetProvenance({ ...fixedResponse, catalog_json: "{" }), (error) => error.code === "RESEARCH_LAB_DATASET_NOT_ADMITTED");
});

test("same-origin writes are restricted to loopback and bounded JSON", async () => {
  const allowed = new Request("http://127.0.0.1:3003/api/research-lab", { method: "POST", headers: { host: "127.0.0.1:3003", origin: "http://127.0.0.1:3003" } });
  const missing = new Request("http://127.0.0.1:3003/api/research-lab", { method: "POST" });
  const crossOrigin = new Request("http://127.0.0.1:3003/api/research-lab", { method: "POST", headers: { host: "127.0.0.1:3003", origin: "http://attacker.example" } });
  const mismatchedHost = new Request("http://localhost:3003/api/research-lab", { method: "POST", headers: { host: "127.0.0.1:3003", origin: "http://localhost:3003" } });
  const nonLoopbackHost = new Request("http://example.com/api/research-lab", { method: "POST", headers: { host: "example.com", origin: "http://example.com" } });
  const authorityInjection = new Request("http://127.0.0.1:3003/api/research-lab", { method: "POST", headers: { host: "user@127.0.0.1:3003", origin: "http://127.0.0.1:3003" } });
  assert.equal(isAuthorizedResearchLabOrigin(allowed), true);
  assert.equal(isAuthorizedResearchLabOrigin(missing), false);
  assert.equal(isAuthorizedResearchLabOrigin(crossOrigin), false);
  assert.equal(isAuthorizedResearchLabOrigin(mismatchedHost), false);
  assert.equal(isAuthorizedResearchLabOrigin(nonLoopbackHost), false);
  assert.equal(isAuthorizedResearchLabOrigin(authorityInjection), false);
  const body = new Request("http://127.0.0.1:3003/api/research-lab", {
    method: "POST",
    headers: { "content-type": "application/json", "content-length": "7" },
    body: "{\"x\":1}",
  });
  assert.deepEqual(await readBoundedResearchLabJson(body, 10), { x: 1 });
  const wrongType = new Request("http://127.0.0.1:3003/api/research-lab", { method: "POST", body: "{}" });
  await assert.rejects(readBoundedResearchLabJson(wrongType, 10), (error) => error instanceof ResearchLabHttpError && error.status === 415);
  const oversized = new Request("http://127.0.0.1:3003/api/research-lab", {
    method: "POST",
    headers: { "content-type": "application/json", "content-length": "11" },
    body: "{\"x\":1234}",
  });
  await assert.rejects(readBoundedResearchLabJson(oversized, 10), (error) => error instanceof ResearchLabHttpError && error.status === 413);
});

test("run store is isolated, bounded, idempotent, and verifies bytes on read", async (t) => {
  if (!fixedRun) return t.fail("Pinned source run is required for store tests.");
  const root = await mkdtemp(join(tmpdir(), "qo-research-lab-store-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const firstSave = await saveResearchRunAtRoot(root, fixedRun);
  const repeatedSave = await saveResearchRunAtRoot(root, fixedRun);
  assert.equal(firstSave.created, true);
  assert.equal(repeatedSave.created, false);
  assert.equal(firstSave.run_id, fixedRun.run_id);
  assert.deepEqual(await readResearchRunAtRoot(root, fixedRun.run_id), fixedRun);
  const index = await readResearchRunsAtRoot(root);
  assert.equal(index.status, "available");
  assert.equal(index.runs.length, 1);
  assert.equal(index.runs[0].output_sha256, fixedRun.output_sha256);

  const path = join(root, ".qo-runtime", "research-lab", "runs", `${fixedRun.run_id}.json`);
  const corrupted = JSON.parse(await readFile(path, "utf8"));
  corrupted.metrics.ending_equity_usdt += 1;
  await writeFile(path, JSON.stringify(corrupted));
  await assert.rejects(readResearchRunAtRoot(root, fixedRun.run_id), (error) => error instanceof ResearchLabStoreError && error.code === "RESEARCH_LAB_RUN_INTEGRITY_INVALID");
});

test("empty and malformed local run stores remain distinct", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "qo-research-lab-empty-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  assert.deepEqual(await readResearchRunsAtRoot(root), { status: "empty", runs: [], total_bytes: 0 });
  const directory = join(root, ".qo-runtime", "research-lab", "runs");
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, `${"a".repeat(64)}.json`), "{broken");
  await assert.rejects(readResearchRunsAtRoot(root), (error) => error instanceof ResearchLabStoreError && error.code === "RESEARCH_LAB_RUN_JSON_INVALID");
});

test("Research Lab backup validates the whole bundle before a bounded idempotent restore", async (t) => {
  if (!fixedRun) return t.fail("Pinned source run is required for backup tests.");
  const root = await mkdtemp(join(tmpdir(), "qo-research-lab-backup-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const emptyBackup = await createResearchLabBackupAtRoot(root);
  assert.deepEqual(emptyBackup, { schema_version: "qo.research-lab-backup.v1", runs: [] });

  const invalidRun = structuredClone(fixedRun);
  invalidRun.metrics.unreviewed_field = 1;
  const invalidBundle = { schema_version: "qo.research-lab-backup.v1", runs: [fixedRun, invalidRun] };
  assert.throws(() => validateResearchLabBackup(invalidBundle), (error) => error.code === "RESEARCH_LAB_BACKUP_INVALID");
  await assert.rejects(restoreResearchLabBackupAtRoot(root, invalidBundle), (error) => error.code === "RESEARCH_LAB_BACKUP_INVALID");
  assert.deepEqual(await readResearchRunsAtRoot(root), { status: "empty", runs: [], total_bytes: 0 });

  const backup = { schema_version: "qo.research-lab-backup.v1", runs: [fixedRun] };
  const restored = await restoreResearchLabBackupAtRoot(root, backup);
  assert.deepEqual(restored.restored_run_ids, [fixedRun.run_id]);
  assert.deepEqual(restored.already_present_run_ids, []);
  const repeated = await restoreResearchLabBackupAtRoot(root, backup);
  assert.deepEqual(repeated.restored_run_ids, []);
  assert.deepEqual(repeated.already_present_run_ids, [fixedRun.run_id]);
  assert.deepEqual(await createResearchLabBackupAtRoot(root), backup);

  assert.throws(() => validateResearchLabBackup({ ...backup, unexpected: true }), (error) => error.code === "RESEARCH_LAB_BACKUP_INVALID");
  assert.throws(() => validateResearchLabBackup({ schema_version: "qo.research-lab-backup.v1", runs: [fixedRun, fixedRun] }), (error) => error.code === "RESEARCH_LAB_BACKUP_INVALID");
});

test("V2 backup round-trips mixed V1 and V2 manifests while V1 bundles remain V1-only", async (t) => {
  if (!fixedRun || !fixedV2Run) return t.fail("Pinned V1 and V2 runs are required for mixed backup verification.");
  const mixed = { schema_version: "qo.research-lab-backup.v2", runs: [fixedRun, fixedV2Run] };
  assert.throws(
    () => validateResearchLabBackup({ schema_version: "qo.research-lab-backup.v1", runs: [fixedV2Run] }),
    (error) => error.code === "RESEARCH_LAB_BACKUP_INVALID",
  );
  assert.deepEqual(validateResearchLabBackup(mixed).runs.map((run) => run.schema_version), [fixedRun.schema_version, fixedV2Run.schema_version]);

  const root = await mkdtemp(join(tmpdir(), "qo-research-lab-mixed-backup-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const restored = await restoreResearchLabBackupAtRoot(root, mixed);
  assert.deepEqual(new Set(restored.restored_run_ids), new Set([fixedRun.run_id, fixedV2Run.run_id]));
  assert.deepEqual(await readResearchRunAtRoot(root, fixedRun.run_id), fixedRun);
  assert.deepEqual(await readResearchRunAtRoot(root, fixedV2Run.run_id), fixedV2Run);
  const exported = await createResearchLabBackupAtRoot(root);
  assert.equal(exported.schema_version, "qo.research-lab-backup.v2");
  assert.deepEqual(new Set(exported.runs.map((run) => run.schema_version)), new Set([fixedRun.schema_version, fixedV2Run.schema_version]));
});

test("Research Lab restore rejects a divergent existing ID without overwriting its bytes", async (t) => {
  if (!fixedRun) return t.fail("Pinned source run is required for backup tests.");
  const root = await mkdtemp(join(tmpdir(), "qo-research-lab-restore-conflict-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const directory = join(root, ".qo-runtime", "research-lab", "runs");
  await mkdir(directory, { recursive: true });
  const path = join(directory, `${fixedRun.run_id}.json`);
  const existingBytes = Buffer.from(JSON.stringify(fixedRun, null, 2));
  await writeFile(path, existingBytes);
  await assert.rejects(
    restoreResearchLabBackupAtRoot(root, { schema_version: "qo.research-lab-backup.v1", runs: [fixedRun] }),
    (error) => error instanceof ResearchLabStoreError && error.code === "RESEARCH_LAB_BACKUP_ID_CONFLICT",
  );
  assert.deepEqual(await readFile(path), existingBytes);
});

test("oversized saved run files are rejected before parsing", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "qo-research-lab-oversize-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const directory = join(root, ".qo-runtime", "research-lab", "runs");
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, `${"c".repeat(64)}.json`), Buffer.alloc(2 * 1024 * 1024 + 1, 0x20));
  await assert.rejects(readResearchRunsAtRoot(root), (error) => error instanceof ResearchLabStoreError && error.code === "RESEARCH_LAB_RUN_SIZE_INVALID");
});

test("store refuses unsafe run-file symlinks", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "qo-research-lab-link-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const directory = join(root, ".qo-runtime", "research-lab", "runs");
  await mkdir(directory, { recursive: true });
  const name = `${"b".repeat(64)}.json`;
  const target = join(root, "outside.json");
  await writeFile(target, "{}");
  try {
    await symlink(target, join(directory, name), "file");
  } catch (error) {
    if (["EPERM", "EACCES", "UNKNOWN"].includes(error.code)) return t.skip("This Windows account cannot create a symlink in the temporary test directory.");
    throw error;
  }
  await assert.rejects(readResearchRunsAtRoot(root), (error) => error instanceof ResearchLabStoreError && error.code === "RESEARCH_LAB_STORE_UNSAFE_PATH");
});
