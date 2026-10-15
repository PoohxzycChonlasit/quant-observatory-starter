import assert from "node:assert/strict";
import test from "node:test";
import {
  APPROVED_REPLAY_SOURCE_PATHS,
  REPLAY_LIMITS,
  ReplayContractError,
  createReplayWorkspace,
  selectVisibleReplayFrame,
  validateReplayDataset,
  validateReplayWorkspace,
} from "../src/lib/replay-contract.js";

const SOURCE_SHA = "a".repeat(64);
const FIXTURE_PATH = "tests/fixtures/replay-dataset.json";
const VALIDATION_OPTIONS = {
  capturedSourceSha256: SOURCE_SHA,
  capturedSourceByteLength: 1024,
  sourcePathAllowlist: { futures: [FIXTURE_PATH], polymarket: [], ov1: [] },
};

// Values below are in-memory validator fixtures only; they are never rendered or treated as market evidence.
function replayFixture() {
  return {
    schema_version: "qo.replay-dataset.v1",
    project_id: "futures",
    engine_id: "adaptive-multi-regime-crypto-futures",
    run_id: "test-run-1",
    strategy_id: "test-strategy",
    strategy_version: "test-version-1",
    dataset_id: "test-dataset-1",
    source_mode: "BACKTEST",
    evaluation_window: {
      start_utc: "2026-01-01T00:00:00.000Z",
      end_utc: "2026-01-01T00:03:00.000Z",
    },
    source_timezone: "UTC",
    source_timestamp_utc: null,
    ingested_at_utc: "2026-10-16T04:00:00.000Z",
    resolution: "1m",
    source_artifact: {
      repository_id: "adaptive-futures",
      revision_sha: "b".repeat(40),
      relative_path: FIXTURE_PATH,
      source_sha256: SOURCE_SHA,
    },
    simulation: {
      configuration_id: null,
      configuration_sha256: null,
      fill_assumptions: null,
    },
    candles: [
      { time_utc: "2026-01-01T00:01:00.000Z", open: 10, high: 12, low: 9, close: 11, volume: 3 },
      { time_utc: "2026-01-01T00:02:00.000Z", open: 11, high: 13, low: 10, close: 12, volume: null },
    ],
    events: [
      {
        event_id: "test-event-1",
        kind: "DECISION",
        time_utc: "2026-01-01T00:00:30.000Z",
        sequence: 1,
        associated_candle_time_utc: "2026-01-01T00:01:00.000Z",
        source_reference: "source-row-1",
      },
    ],
  };
}

function assertCode(action, code) {
  assert.throws(action, (error) => error instanceof ReplayContractError && error.code === code);
}

test("empty replay workspace preserves all projects as UNKNOWN and disables playback", () => {
  const workspace = validateReplayWorkspace(createReplayWorkspace());
  assert.equal(workspace.availability, "UNKNOWN");
  assert.deepEqual(workspace.projects.map(({ project_id }) => project_id), ["futures", "polymarket", "ov1"]);
  assert.ok(workspace.projects.every(({ data_availability }) => data_availability === "UNKNOWN"));
  assert.deepEqual(workspace.datasets, []);
  assert.equal(workspace.selected_dataset_id, null);
  assert.equal(workspace.selected_time_utc, null);
  assert.equal(workspace.controls_enabled, false);

  assertCode(() => validateReplayWorkspace({ ...workspace, controls_enabled: true }), "REPLAY_WORKSPACE_INVALID");
  assertCode(() => validateReplayWorkspace({ ...workspace, datasets: [{ run_id: "unverified" }] }), "REPLAY_WORKSPACE_INVALID");
});

test("approved path validation accepts an injected test allowlist and preserves provenance without metrics", () => {
  const dataset = validateReplayDataset(replayFixture(), VALIDATION_OPTIONS);
  assert.equal(dataset.source_artifact.relative_path, FIXTURE_PATH);
  assert.equal(dataset.source_artifact.source_sha256, SOURCE_SHA);
  assert.equal(dataset.source_timestamp_utc, null);
  assert.equal(dataset.simulation.fill_assumptions, null);
  assert.equal(Object.hasOwn(dataset, "pnl"), false);
  assert.deepEqual(APPROVED_REPLAY_SOURCE_PATHS, { futures: [], polymarket: [], ov1: [] });
  assertCode(() => validateReplayDataset(replayFixture(), {
    ...VALIDATION_OPTIONS,
    sourcePathAllowlist: APPROVED_REPLAY_SOURCE_PATHS,
  }), "REPLAY_SOURCE_PATH_NOT_ALLOWLISTED");
});

test("rejects malformed identity, unsupported schema and source-mode values", () => {
  const unsupportedVersion = replayFixture();
  unsupportedVersion.schema_version = "qo.replay-dataset.v2";
  assertCode(() => validateReplayDataset(unsupportedVersion, VALIDATION_OPTIONS), "REPLAY_DATASET_SCHEMA_INVALID");

  const wrongEngine = replayFixture();
  wrongEngine.engine_id = "polymarket-ev-inventory";
  assertCode(() => validateReplayDataset(wrongEngine, VALIDATION_OPTIONS), "REPLAY_IDENTITY_INVALID");

  const unknownMode = replayFixture();
  unknownMode.source_mode = "UNKNOWN";
  assertCode(() => validateReplayDataset(unknownMode, VALIDATION_OPTIONS), "REPLAY_IDENTITY_INVALID");

  const liveMode = replayFixture();
  liveMode.source_mode = "LIVE";
  assert.equal(validateReplayDataset(liveMode, VALIDATION_OPTIONS).source_mode, "LIVE");
});

test("rejects unsafe and non-allowlisted paths and changed source bytes", () => {
  const unsafePath = replayFixture();
  unsafePath.source_artifact.relative_path = "C:/restricted/outcomes.json";
  assertCode(() => validateReplayDataset(unsafePath, VALIDATION_OPTIONS), "REPLAY_SOURCE_PROVENANCE_INVALID");

  const changedPath = replayFixture();
  changedPath.source_artifact.relative_path = "tests/fixtures/other.json";
  assertCode(() => validateReplayDataset(changedPath, VALIDATION_OPTIONS), "REPLAY_SOURCE_PATH_NOT_ALLOWLISTED");

  assertCode(() => validateReplayDataset(replayFixture(), {
    ...VALIDATION_OPTIONS,
    capturedSourceSha256: "c".repeat(64),
  }), "REPLAY_SOURCE_HASH_MISMATCH");
});

test("rejects missing and malformed source timestamps, timezone, and evaluation windows", () => {
  const missingField = replayFixture();
  delete missingField.source_timezone;
  assertCode(() => validateReplayDataset(missingField, VALIDATION_OPTIONS), "REPLAY_DATASET_SCHEMA_INVALID");

  const impossibleSourceTime = replayFixture();
  impossibleSourceTime.source_timestamp_utc = "2026-02-30T00:00:00.000Z";
  assertCode(() => validateReplayDataset(impossibleSourceTime, VALIDATION_OPTIONS), "REPLAY_TIME_METADATA_INVALID");

  const badTimezone = replayFixture();
  badTimezone.source_timezone = "Not/A_Timezone";
  assertCode(() => validateReplayDataset(badTimezone, VALIDATION_OPTIONS), "REPLAY_TIME_METADATA_INVALID");

  const coercedResolution = replayFixture();
  coercedResolution.resolution = ["1m"];
  assertCode(() => validateReplayDataset(coercedResolution, VALIDATION_OPTIONS), "REPLAY_TIME_METADATA_INVALID");

  const reversedWindow = replayFixture();
  reversedWindow.evaluation_window.start_utc = "2026-01-01T00:03:00.000Z";
  assertCode(() => validateReplayDataset(reversedWindow, VALIDATION_OPTIONS), "REPLAY_WINDOW_INVALID");
});

test("rejects duplicate or out-of-order candle timestamps and invalid price values", () => {
  const duplicate = replayFixture();
  duplicate.candles[1].time_utc = duplicate.candles[0].time_utc;
  assertCode(() => validateReplayDataset(duplicate, VALIDATION_OPTIONS), "REPLAY_CANDLE_TIMESTAMP_DUPLICATE");

  const outOfOrder = replayFixture();
  [outOfOrder.candles[0], outOfOrder.candles[1]] = [outOfOrder.candles[1], outOfOrder.candles[0]];
  assertCode(() => validateReplayDataset(outOfOrder, VALIDATION_OPTIONS), "REPLAY_CANDLE_ORDER_INVALID");

  const invalidPrice = replayFixture();
  invalidPrice.candles[0].high = Number.NaN;
  assertCode(() => validateReplayDataset(invalidPrice, VALIDATION_OPTIONS), "REPLAY_CANDLE_VALUE_INVALID");

  const impossibleCandle = replayFixture();
  impossibleCandle.candles[0].low = 11;
  assertCode(() => validateReplayDataset(impossibleCandle, VALIDATION_OPTIONS), "REPLAY_CANDLE_VALUE_INVALID");
});

test("rejects duplicate, out-of-order, and inconsistently associated event references", () => {
  const duplicate = replayFixture();
  duplicate.events.push({ ...duplicate.events[0] });
  assertCode(() => validateReplayDataset(duplicate, VALIDATION_OPTIONS), "REPLAY_EVENT_ID_DUPLICATE");

  const outOfOrder = replayFixture();
  outOfOrder.events.push({
    ...outOfOrder.events[0],
    event_id: "test-event-2",
    time_utc: "2026-01-01T00:00:20.000Z",
    sequence: 2,
  });
  assertCode(() => validateReplayDataset(outOfOrder, VALIDATION_OPTIONS), "REPLAY_EVENT_ORDER_INVALID");

  const wrongAssociation = replayFixture();
  wrongAssociation.events[0].associated_candle_time_utc = "2026-01-01T00:02:00.000Z";
  assertCode(() => validateReplayDataset(wrongAssociation, VALIDATION_OPTIONS), "REPLAY_EVENT_ASSOCIATION_INVALID");

  const eventAtExclusiveClose = replayFixture();
  eventAtExclusiveClose.events[0].time_utc = "2026-01-01T00:01:00.000Z";
  eventAtExclusiveClose.events[0].associated_candle_time_utc = "2026-01-01T00:01:00.000Z";
  assertCode(() => validateReplayDataset(eventAtExclusiveClose, VALIDATION_OPTIONS), "REPLAY_EVENT_ASSOCIATION_INVALID");

  const eventBeforeInterval = replayFixture();
  eventBeforeInterval.events[0].time_utc = "2026-01-01T00:00:00.000Z";
  eventBeforeInterval.events[0].associated_candle_time_utc = "2026-01-01T00:02:00.000Z";
  assertCode(() => validateReplayDataset(eventBeforeInterval, VALIDATION_OPTIONS), "REPLAY_EVENT_ASSOCIATION_INVALID");

  const badReference = replayFixture();
  badReference.events[0].source_reference = "../private/outcome";
  assertCode(() => validateReplayDataset(badReference, VALIDATION_OPTIONS), "REPLAY_EVENT_INVALID");
});

test("event associations use the declared duration even across candle gaps and at the last candle", () => {
  const gap = replayFixture();
  gap.candles[1].time_utc = "2026-01-01T00:05:00.000Z";
  gap.evaluation_window.end_utc = "2026-01-01T00:06:00.000Z";
  gap.events[0].time_utc = "2026-01-01T00:03:00.000Z";
  assertCode(() => validateReplayDataset(gap, VALIDATION_OPTIONS), "REPLAY_EVENT_ASSOCIATION_INVALID");

  const lastCandleOnly = replayFixture();
  lastCandleOnly.candles = [lastCandleOnly.candles[0]];
  lastCandleOnly.events[0].time_utc = "2026-01-01T00:03:00.000Z";
  assertCode(() => validateReplayDataset(lastCandleOnly, VALIDATION_OPTIONS), "REPLAY_EVENT_ASSOCIATION_INVALID");

  const eventMisassignedAcrossGap = replayFixture();
  eventMisassignedAcrossGap.candles[1].time_utc = "2026-01-01T00:05:00.000Z";
  eventMisassignedAcrossGap.evaluation_window.end_utc = "2026-01-01T00:06:00.000Z";
  eventMisassignedAcrossGap.events[0].time_utc = "2026-01-01T00:03:00.000Z";
  eventMisassignedAcrossGap.events[0].associated_candle_time_utc = "2026-01-01T00:05:00.000Z";
  assertCode(() => validateReplayDataset(eventMisassignedAcrossGap, VALIDATION_OPTIONS), "REPLAY_EVENT_ASSOCIATION_INVALID");
});

test("all supported resolutions use exact half-open candle intervals", () => {
  const durations = new Map([
    ["1m", 60_000], ["5m", 300_000], ["15m", 900_000], ["30m", 1_800_000],
    ["1h", 3_600_000], ["4h", 14_400_000], ["1d", 86_400_000],
  ]);
  const closeMs = Date.parse("2026-01-02T00:00:00.000Z");

  for (const [resolution, durationMs] of durations) {
    const raw = replayFixture();
    const close = new Date(closeMs).toISOString();
    const intervalStartMs = closeMs - durationMs;
    raw.resolution = resolution;
    raw.evaluation_window = {
      start_utc: new Date(intervalStartMs - 1).toISOString(),
      end_utc: new Date(closeMs + 1).toISOString(),
    };
    raw.candles = [{ ...raw.candles[0], time_utc: close }];
    raw.events[0].associated_candle_time_utc = close;
    raw.events[0].time_utc = new Date(intervalStartMs).toISOString();
    assert.doesNotThrow(() => validateReplayDataset(raw, VALIDATION_OPTIONS), `${resolution} interval start must be included`);

    raw.events[0].time_utc = new Date(intervalStartMs - 1).toISOString();
    assertCode(() => validateReplayDataset(raw, VALIDATION_OPTIONS), "REPLAY_EVENT_ASSOCIATION_INVALID");

    raw.events[0].time_utc = close;
    assertCode(() => validateReplayDataset(raw, VALIDATION_OPTIONS), "REPLAY_EVENT_ASSOCIATION_INVALID");
  }
});

test("applies source byte and record-count limits before playback", () => {
  assertCode(() => validateReplayDataset(replayFixture(), {
    ...VALIDATION_OPTIONS,
    capturedSourceByteLength: REPLAY_LIMITS.maxSourceBytes + 1,
  }), "REPLAY_SOURCE_SIZE_INVALID");

  const tooManyCandles = replayFixture();
  tooManyCandles.candles = Array(REPLAY_LIMITS.maxCandles + 1).fill(tooManyCandles.candles[0]);
  assertCode(() => validateReplayDataset(tooManyCandles, VALIDATION_OPTIONS), "REPLAY_RECORD_LIMIT_INVALID");

  const tooManyEvents = replayFixture();
  tooManyEvents.events = Array(REPLAY_LIMITS.maxEvents + 1).fill(tooManyEvents.events[0]);
  assertCode(() => validateReplayDataset(tooManyEvents, VALIDATION_OPTIONS), "REPLAY_RECORD_LIMIT_INVALID");

  const tooManyCombinedRecords = replayFixture();
  tooManyCombinedRecords.candles = Array(REPLAY_LIMITS.maxCandles).fill(tooManyCombinedRecords.candles[0]);
  tooManyCombinedRecords.events = Array(REPLAY_LIMITS.maxTotalRecords - REPLAY_LIMITS.maxCandles + 1).fill(tooManyCombinedRecords.events[0]);
  assertCode(() => validateReplayDataset(tooManyCombinedRecords, VALIDATION_OPTIONS), "REPLAY_RECORD_LIMIT_INVALID");

  const exactLimits = replayFixture();
  const baseTimeMs = Date.parse("2026-01-01T00:00:00.000Z");
  exactLimits.evaluation_window.end_utc = new Date(baseTimeMs + REPLAY_LIMITS.maxCandles * 60_000 + 1).toISOString();
  const candleTemplate = replayFixture().candles[0];
  exactLimits.candles = Array.from({ length: REPLAY_LIMITS.maxCandles }, (_, index) => ({
    ...candleTemplate,
    time_utc: new Date(baseTimeMs + (index + 1) * 60_000).toISOString(),
  }));
  exactLimits.events = Array.from({ length: REPLAY_LIMITS.maxTotalRecords - REPLAY_LIMITS.maxCandles }, (_, index) => ({
    event_id: `max-event-${index}`,
    kind: "NOTE",
    time_utc: new Date(baseTimeMs + index).toISOString(),
    sequence: 0,
    associated_candle_time_utc: null,
    source_reference: "source-row",
  }));
  assert.equal(validateReplayDataset(exactLimits, {
    ...VALIDATION_OPTIONS,
    capturedSourceByteLength: REPLAY_LIMITS.maxSourceBytes,
  }).candles.length + exactLimits.events.length, REPLAY_LIMITS.maxTotalRecords);
});

test("playback reveals OHLC only at candle close and respects event-time boundaries", () => {
  const raw = replayFixture();
  raw.events.push({
    event_id: "test-event-2",
    kind: "FILL",
    time_utc: "2026-01-01T00:01:00.000Z",
    sequence: 1,
    associated_candle_time_utc: "2026-01-01T00:02:00.000Z",
    source_reference: "source-row-2",
  });
  raw.events.push({
    event_id: "test-event-3",
    kind: "NOTE",
    time_utc: "2026-01-01T00:01:30.000Z",
    sequence: 1,
    associated_candle_time_utc: "2026-01-01T00:02:00.000Z",
    source_reference: "source-row-3",
  });
  const dataset = validateReplayDataset(raw, VALIDATION_OPTIONS);
  const beforeClose = selectVisibleReplayFrame(dataset, "2026-01-01T00:00:45.000Z");
  assert.deepEqual(beforeClose.candles, []);
  assert.equal(beforeClose.events.length, 1);
  assert.equal(beforeClose.events[0].event_id, dataset.events[0].event_id);
  assert.equal(beforeClose.events[0].associated_candle_time_utc, null);
  assert.equal(beforeClose.events[0].association_visibility, "DEFERRED");

  const exactClose = selectVisibleReplayFrame(dataset, "2026-01-01T00:01:00.000Z");
  assert.deepEqual(exactClose.candles, [dataset.candles[0]]);
  assert.deepEqual(exactClose.events.map(({ event_id, associated_candle_time_utc, association_visibility }) => ({ event_id, associated_candle_time_utc, association_visibility })), [
    { event_id: dataset.events[0].event_id, associated_candle_time_utc: dataset.candles[0].time_utc, association_visibility: "VISIBLE" },
    { event_id: dataset.events[1].event_id, associated_candle_time_utc: null, association_visibility: "DEFERRED" },
  ]);

  const lastClose = selectVisibleReplayFrame(dataset, "2026-01-01T00:02:00.000Z");
  assert.deepEqual(lastClose.candles, dataset.candles);
  assert.deepEqual(lastClose.events.map(({ event_id, associated_candle_time_utc, association_visibility }) => ({ event_id, associated_candle_time_utc, association_visibility })), [
    { event_id: dataset.events[0].event_id, associated_candle_time_utc: dataset.candles[0].time_utc, association_visibility: "VISIBLE" },
    { event_id: dataset.events[1].event_id, associated_candle_time_utc: dataset.candles[1].time_utc, association_visibility: "VISIBLE" },
    { event_id: dataset.events[2].event_id, associated_candle_time_utc: dataset.candles[1].time_utc, association_visibility: "VISIBLE" },
  ]);
  assert.equal(Object.hasOwn(beforeClose, "future_event_count"), false);
  assert.equal(Object.hasOwn(exactClose, "future_event_count"), false);
  assertCode(() => selectVisibleReplayFrame(dataset, "2026-02-30T00:00:00.000Z"), "REPLAY_CURSOR_INVALID");
});

test("same-time events require strictly increasing source sequence", () => {
  const accepted = replayFixture();
  accepted.events.push({ ...accepted.events[0], event_id: "same-time-2", sequence: 2 });
  assert.equal(validateReplayDataset(accepted, VALIDATION_OPTIONS).events.length, 2);

  const duplicateSequence = replayFixture();
  duplicateSequence.events.push({ ...duplicateSequence.events[0], event_id: "same-time-2", sequence: 1 });
  assertCode(() => validateReplayDataset(duplicateSequence, VALIDATION_OPTIONS), "REPLAY_EVENT_ORDER_INVALID");
});

test("frame projection distinguishes an unassociated event from a deferred association", () => {
  const raw = replayFixture();
  raw.events[0].associated_candle_time_utc = null;
  const dataset = validateReplayDataset(raw, VALIDATION_OPTIONS);
  const frame = selectVisibleReplayFrame(dataset, "2026-01-01T00:00:30.000Z");
  assert.equal(frame.events[0].associated_candle_time_utc, null);
  assert.equal(frame.events[0].association_visibility, "NOT_ASSOCIATED");
});
