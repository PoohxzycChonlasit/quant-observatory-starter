import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  APPROVED_ENGINE_EVIDENCE_SOURCE_PATHS,
  EMPTY_ENGINE_EVIDENCE_APPROVAL_MANIFEST,
  ENGINE_EVIDENCE_APPROVAL_SCHEMA,
  ENGINE_EVIDENCE_BUNDLE_SCHEMA,
  ENGINE_EVIDENCE_CAMPAIGN_ID,
  EngineEvidenceContractError,
  getEngineEvidenceApprovalScopeSha256,
  validateEngineEvidenceApprovalManifest,
  validateEngineEvidenceBundle,
} from "../src/lib/engine-evidence-contract.js";

const SOURCE_PATH = "evidence/engine-export.json";
const SOURCE_HASH = "b".repeat(64);
const CAPTURE_OPTIONS = {
  capturedSourceSha256: SOURCE_HASH,
  capturedSourceByteLength: 1234,
  sourcePathAllowlist: { futures: [SOURCE_PATH] },
};

function evidenceRef(locator) {
  return {
    source_artifact_path: SOURCE_PATH,
    source_artifact_sha256: SOURCE_HASH,
    locator,
  };
}

function record(recordId, recordType, sequence, sourceTimestamp, payload, locator = `record:${sequence}`) {
  return {
    record_id: recordId,
    record_type: recordType,
    sequence,
    source_timestamp_utc: sourceTimestamp,
    observed_at_utc: "2026-10-16T10:01:00.000Z",
    evidence_refs: [evidenceRef(locator)],
    payload,
  };
}

function validBundle() {
  return {
    schema_version: ENGINE_EVIDENCE_BUNDLE_SCHEMA,
    bundle_id: "bundle-001",
    project_id: "futures",
    engine_id: "adaptive-multi-regime-crypto-futures",
    source_identity: { status: "KNOWN", repository_id: "adaptive-futures" },
    source_status: "AVAILABLE",
    source_artifact: {
      revision_sha: "a".repeat(40),
      relative_path: SOURCE_PATH,
      sha256: SOURCE_HASH,
      byte_length: 1234,
    },
    source_timestamp_utc: "2026-10-16T10:00:00.000Z",
    observed_at_utc: "2026-10-16T10:01:00.000Z",
    ingested_at_utc: "2026-10-16T10:02:00.000Z",
    freshness: { status: "FRESH", rule_id: "source-hour-v1", max_age_seconds: 3600 },
    reason_code: null,
    records: [
      record("strategy-record", "STRATEGY_CONFIGURATION", 0, "2026-10-16T10:00:10.000Z", {
        strategy_id: "sma-cross", version: "v1", configuration_id: "default", configuration_sha256: "c".repeat(64),
      }),
      record("dataset-record", "DATASET", 1, "2026-10-16T10:00:20.000Z", {
        dataset_id: "dataset-001", source_reference: "bars-2026-10", content_sha256: "d".repeat(64),
      }),
      record("run-record", "RESEARCH_RUN", 2, "2026-10-16T10:00:30.000Z", {
        run_id: "run-001", state: "COMPLETED", mode: "RESEARCH", dataset_ids: ["dataset-001"], strategy_id: "sma-cross",
      }),
      record("decision-record", "DECISION", 3, "2026-10-16T10:00:40.000Z", {
        run_id: "run-001", strategy_id: "sma-cross", decision: "HOLD", reason_code: "NO_SIGNAL",
      }),
      record("risk-record", "RISK_GATE", 4, "2026-10-16T10:00:41.000Z", {
        run_id: "run-001", gate_id: "max-loss", outcome: "PASS", rule_id: "risk-v1", reason_code: null,
      }),
      record("incident-record", "INCIDENT", 5, "2026-10-16T10:00:42.000Z", {
        incident_id: "incident-001", severity: "WARNING", state: "ACKNOWLEDGED",
        first_seen_utc: "2026-10-16T10:00:30.000Z", last_seen_utc: "2026-10-16T10:00:42.000Z",
      }),
      record("heartbeat-record", "RUNTIME_HEARTBEAT", 6, "2026-10-16T10:00:43.000Z", {
        runtime_state: "RUNNING", heartbeat_at_utc: "2026-10-16T10:00:43.000Z",
      }),
      record("agent-record", "AGENT_EXECUTION_RECEIPT", 7, "2026-10-16T10:00:44.000Z", {
        execution_id: "execution-001", task_id: "task-001", state: "COMPLETED",
        started_at_utc: "2026-10-16T10:00:30.000Z", completed_at_utc: "2026-10-16T10:00:44.000Z",
      }),
      record("telemetry-record", "RESOURCE_TELEMETRY", 8, "2026-10-16T10:00:45.000Z", {
        metric_code: "CPU_PERCENT", value: 24.5, unit: "percent",
        window_start_utc: "2026-10-16T10:00:00.000Z", window_end_utc: "2026-10-16T10:01:00.000Z",
      }),
    ],
  };
}

function unknownBundle(projectId = "futures") {
  const engineId = projectId === "futures" ? "adaptive-multi-regime-crypto-futures" : "ov1-adaptive-volatility-quant";
  return {
    schema_version: ENGINE_EVIDENCE_BUNDLE_SCHEMA,
    bundle_id: `unknown-${projectId}`,
    project_id: projectId,
    engine_id: engineId,
    source_identity: projectId === "ov1" ? { status: "UNKNOWN", repository_id: null } : { status: "KNOWN", repository_id: "adaptive-futures" },
    source_status: "UNKNOWN",
    source_artifact: null,
    source_timestamp_utc: null,
    observed_at_utc: null,
    ingested_at_utc: null,
    freshness: { status: "UNKNOWN", rule_id: null, max_age_seconds: null },
    reason_code: projectId === "ov1" ? "SOURCE_IDENTITY_UNKNOWN" : "SOURCE_NOT_FOUND",
    records: [],
  };
}

function approvalRequest() {
  return {
    request_id: "request-001",
    project_id: "futures",
    engine_id: "adaptive-multi-regime-crypto-futures",
    repository_id: "adaptive-futures",
    source_artifact: { revision_sha: "a".repeat(40), relative_path: SOURCE_PATH, sha256: SOURCE_HASH },
    schema_version: ENGINE_EVIDENCE_BUNDLE_SCHEMA,
    max_source_bytes: 1024 * 1024,
    max_records: 1000,
    permission: "READ_ONLY",
    request_status: "REQUESTED",
    owner_authorization: null,
  };
}

function approvalManifest(entry = approvalRequest()) {
  return {
    schema_version: ENGINE_EVIDENCE_APPROVAL_SCHEMA,
    campaign_id: ENGINE_EVIDENCE_CAMPAIGN_ID,
    entries: [entry],
  };
}

function assertContractError(callback, code) {
  assert.throws(callback, (error) => error instanceof EngineEvidenceContractError && error.code === code);
}

test("source-neutral evidence bundle validates every typed, source-referenced record", () => {
  const bundle = validBundle();
  assert.equal(validateEngineEvidenceBundle(bundle, CAPTURE_OPTIONS), bundle);
  assert.deepEqual(Object.keys(bundle.records.at(-1).payload), [
    "metric_code", "value", "unit", "window_start_utc", "window_end_utc",
  ]);
});

test("production source path admission stays empty and a structurally valid bundle needs captured bytes and an allowlist", () => {
  assert.deepEqual(APPROVED_ENGINE_EVIDENCE_SOURCE_PATHS, { futures: [], polymarket: [], ov1: [] });
  const bundle = validBundle();
  assertContractError(() => validateEngineEvidenceBundle(bundle, {
    capturedSourceSha256: SOURCE_HASH,
    capturedSourceByteLength: 1234,
  }), "ENGINE_EVIDENCE_SOURCE_PATH_NOT_ALLOWLISTED");
  assertContractError(() => validateEngineEvidenceBundle(bundle, {
    ...CAPTURE_OPTIONS,
    capturedSourceSha256: "e".repeat(64),
  }), "ENGINE_EVIDENCE_SOURCE_HASH_MISMATCH");
  assertContractError(() => validateEngineEvidenceBundle(bundle, {
    ...CAPTURE_OPTIONS,
    capturedSourceByteLength: 1233,
  }), "ENGINE_EVIDENCE_SOURCE_SIZE_MISMATCH");
});

test("UNKNOWN, BLOCKED, ERROR and explicit EMPTY stay distinct", () => {
  assert.equal(validateEngineEvidenceBundle(unknownBundle()).source_status, "UNKNOWN");
  assert.equal(validateEngineEvidenceBundle(unknownBundle("ov1")).source_identity.status, "UNKNOWN");

  for (const sourceStatus of ["BLOCKED", "ERROR"]) {
    const bundle = unknownBundle();
    bundle.source_status = sourceStatus;
    bundle.reason_code = sourceStatus === "BLOCKED" ? "SOURCE_ACCESS_BLOCKED" : "ADAPTER_ERROR";
    assert.equal(validateEngineEvidenceBundle(bundle).source_status, sourceStatus);
  }

  const empty = validBundle();
  empty.source_status = "EMPTY";
  empty.records = [];
  assert.equal(validateEngineEvidenceBundle(empty, CAPTURE_OPTIONS).source_status, "EMPTY");
  const fabricatedEmpty = unknownBundle();
  fabricatedEmpty.source_status = "EMPTY";
  fabricatedEmpty.reason_code = null;
  assertContractError(() => validateEngineEvidenceBundle(fabricatedEmpty), "ENGINE_EVIDENCE_ARTIFACT_REQUIRED");
});

test("schema, identity and payloads reject unsupported or additional fields", () => {
  const wrongSchema = validBundle();
  wrongSchema.schema_version = "qo.engine-evidence-bundle.v2";
  assertContractError(() => validateEngineEvidenceBundle(wrongSchema, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_SCHEMA_INVALID");

  const wrongIdentity = validBundle();
  wrongIdentity.engine_id = "other-engine";
  assertContractError(() => validateEngineEvidenceBundle(wrongIdentity, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_IDENTITY_INVALID");

  const extraEnvelope = validBundle();
  extraEnvelope.live_status = "RUNNING";
  assertContractError(() => validateEngineEvidenceBundle(extraEnvelope, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_SCHEMA_INVALID");

  const extraPayload = validBundle();
  extraPayload.records[3].payload.order_id = "must-not-be-in-schema";
  assertContractError(() => validateEngineEvidenceBundle(extraPayload, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_DECISION_PAYLOAD_INVALID");
});

test("source provenance rejects unsafe paths, changed digest, changed length and mismatched evidence pointers", () => {
  const unsafe = validBundle();
  unsafe.source_artifact.relative_path = "../private/export.json";
  assertContractError(() => validateEngineEvidenceBundle(unsafe, {
    ...CAPTURE_OPTIONS,
    sourcePathAllowlist: { futures: ["../private/export.json"] },
  }), "ENGINE_EVIDENCE_ARTIFACT_INVALID");

  const mismatchedRef = validBundle();
  mismatchedRef.records[0].evidence_refs[0].source_artifact_sha256 = "f".repeat(64);
  assertContractError(() => validateEngineEvidenceBundle(mismatchedRef, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_REF_PROVENANCE_INVALID");

  const duplicateRef = validBundle();
  duplicateRef.records[0].evidence_refs.push({ ...duplicateRef.records[0].evidence_refs[0] });
  assertContractError(() => validateEngineEvidenceBundle(duplicateRef, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_REF_DUPLICATE");
});

test("artifact, record and pointer-count bounds fail before a bundle can be accepted", () => {
  const oversizedArtifact = validBundle();
  oversizedArtifact.source_artifact.byte_length = 5 * 1024 * 1024 + 1;
  assertContractError(() => validateEngineEvidenceBundle(oversizedArtifact, {
    ...CAPTURE_OPTIONS,
    capturedSourceByteLength: 5 * 1024 * 1024 + 1,
  }), "ENGINE_EVIDENCE_ARTIFACT_INVALID");

  const tooManyRecords = validBundle();
  tooManyRecords.records = Array(25_001).fill({});
  assertContractError(() => validateEngineEvidenceBundle(tooManyRecords, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_RECORD_LIMIT_INVALID");

  const tooManyRefs = validBundle();
  tooManyRefs.records[0].evidence_refs = Array.from({ length: 9 }, (_, index) => evidenceRef(`record:${index}`));
  assertContractError(() => validateEngineEvidenceBundle(tooManyRefs, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_REFS_INVALID");
});

test("freshness needs a source timestamp and is checked against an explicit rule", () => {
  const noSourceTime = validBundle();
  noSourceTime.source_timestamp_utc = null;
  noSourceTime.freshness = { status: "FRESH", rule_id: "source-hour-v1", max_age_seconds: 3600 };
  assertContractError(() => validateEngineEvidenceBundle(noSourceTime, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_FRESHNESS_INVALID");

  const noRule = validBundle();
  noRule.freshness = { status: "UNKNOWN", rule_id: null, max_age_seconds: null };
  assert.equal(validateEngineEvidenceBundle(noRule, CAPTURE_OPTIONS).freshness.status, "UNKNOWN");

  const stale = validBundle();
  stale.observed_at_utc = "2026-10-16T10:02:00.000Z";
  stale.freshness = { status: "STALE", rule_id: "source-minute-v1", max_age_seconds: 60 };
  assert.equal(validateEngineEvidenceBundle(stale, CAPTURE_OPTIONS).freshness.status, "STALE");

  stale.freshness.status = "FRESH";
  assertContractError(() => validateEngineEvidenceBundle(stale, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_FRESHNESS_MISMATCH");
});

test("records reject duplicate IDs, duplicate domain identities, broken ordering and future observations", () => {
  const duplicateRecord = validBundle();
  duplicateRecord.records[1].record_id = duplicateRecord.records[0].record_id;
  assertContractError(() => validateEngineEvidenceBundle(duplicateRecord, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_RECORD_ID_DUPLICATE");

  const duplicateDataset = validBundle();
  duplicateDataset.records.push(record("dataset-record-2", "DATASET", 9, "2026-10-16T10:00:46.000Z", {
    dataset_id: "dataset-001", source_reference: "other", content_sha256: null,
  }));
  assertContractError(() => validateEngineEvidenceBundle(duplicateDataset, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_DATASET_ID_DUPLICATE");

  const brokenSequence = validBundle();
  brokenSequence.records[1].sequence = 0;
  assertContractError(() => validateEngineEvidenceBundle(brokenSequence, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_RECORD_ID_OR_ORDER_INVALID");

  const backwardsObserved = validBundle();
  backwardsObserved.records[1].observed_at_utc = "2026-10-16T10:00:59.000Z";
  assertContractError(() => validateEngineEvidenceBundle(backwardsObserved, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_RECORD_OBSERVATION_ORDER_INVALID");

  const futureSourceTime = validBundle();
  futureSourceTime.records[0].source_timestamp_utc = "2026-10-16T10:01:01.000Z";
  assertContractError(() => validateEngineEvidenceBundle(futureSourceTime, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_RECORD_TIME_ORDER_INVALID");
});

test("run, dataset and strategy cross-references must resolve inside the same bundle", () => {
  const brokenDatasetRef = validBundle();
  brokenDatasetRef.records[2].payload.dataset_ids = ["missing-dataset"];
  assertContractError(() => validateEngineEvidenceBundle(brokenDatasetRef, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_RUN_REFERENCE_INVALID");

  const brokenRunRef = validBundle();
  brokenRunRef.records[3].payload.run_id = "missing-run";
  assertContractError(() => validateEngineEvidenceBundle(brokenRunRef, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_EVENT_RUN_REFERENCE_INVALID");

  const brokenStrategyRef = validBundle();
  brokenStrategyRef.records[2].payload.strategy_id = "missing-strategy";
  assertContractError(() => validateEngineEvidenceBundle(brokenStrategyRef, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_RUN_REFERENCE_INVALID");
});

test("heartbeat, incident, receipt and telemetry values are bounded and internally consistent", () => {
  const badHeartbeat = validBundle();
  badHeartbeat.records[6].payload.heartbeat_at_utc = null;
  assertContractError(() => validateEngineEvidenceBundle(badHeartbeat, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_HEARTBEAT_TIME_REQUIRED");

  const badIncident = validBundle();
  badIncident.records[5].payload.first_seen_utc = "2026-10-16T10:00:50.000Z";
  assertContractError(() => validateEngineEvidenceBundle(badIncident, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_INCIDENT_ORDER_INVALID");

  const badReceipt = validBundle();
  badReceipt.records[7].payload.completed_at_utc = null;
  assertContractError(() => validateEngineEvidenceBundle(badReceipt, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_RECEIPT_TIME_REQUIRED");

  const badMetricUnit = validBundle();
  badMetricUnit.records[8].payload.unit = "tokens";
  assertContractError(() => validateEngineEvidenceBundle(badMetricUnit, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_TELEMETRY_VALUE_INVALID");

  const impossibleCpu = validBundle();
  impossibleCpu.records[8].payload.value = 100.1;
  assertContractError(() => validateEngineEvidenceBundle(impossibleCpu, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_TELEMETRY_VALUE_INVALID");

  const futureHeartbeat = validBundle();
  futureHeartbeat.records[6].payload.heartbeat_at_utc = "2099-01-01T00:00:00.000Z";
  assertContractError(() => validateEngineEvidenceBundle(futureHeartbeat, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_HEARTBEAT_TIME_AFTER_OBSERVATION");

  const futureIncident = validBundle();
  futureIncident.records[5].payload.last_seen_utc = "2099-01-01T00:00:00.000Z";
  assertContractError(() => validateEngineEvidenceBundle(futureIncident, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_INCIDENT_TIME_AFTER_OBSERVATION");

  const futureReceipt = validBundle();
  futureReceipt.records[7].payload.completed_at_utc = "2099-01-01T00:00:00.000Z";
  assertContractError(() => validateEngineEvidenceBundle(futureReceipt, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_RECEIPT_TIME_AFTER_OBSERVATION");

  const futureTelemetry = validBundle();
  futureTelemetry.records[8].payload.window_end_utc = "2099-01-01T00:00:00.000Z";
  assertContractError(() => validateEngineEvidenceBundle(futureTelemetry, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_TELEMETRY_TIME_AFTER_OBSERVATION");
});

test("ingestion time cannot precede source observation", () => {
  const bundle = validBundle();
  bundle.ingested_at_utc = "2020-01-01T00:00:00.000Z";
  assertContractError(() => validateEngineEvidenceBundle(bundle, CAPTURE_OPTIONS), "ENGINE_EVIDENCE_INGESTION_ORDER_INVALID");
});

test("approval manifest is exact, bounded, scope-bound and never supplies a production path allowlist", async () => {
  const diskManifest = JSON.parse(await readFile("missions/QO-AC001/source-approval-manifest.json", "utf8"));
  assert.deepEqual(validateEngineEvidenceApprovalManifest(diskManifest), diskManifest);
  assert.deepEqual(diskManifest, EMPTY_ENGINE_EVIDENCE_APPROVAL_MANIFEST);
  assert.deepEqual(APPROVED_ENGINE_EVIDENCE_SOURCE_PATHS, { futures: [], polymarket: [], ov1: [] });

  const requested = approvalManifest();
  assert.deepEqual(validateEngineEvidenceApprovalManifest(requested), requested);

  const extraKey = approvalManifest();
  extraKey.entries[0].write_enabled = true;
  assertContractError(() => validateEngineEvidenceApprovalManifest(extraKey), "ENGINE_EVIDENCE_APPROVAL_ENTRY_INVALID");

  const unsafePath = approvalManifest();
  unsafePath.entries[0].source_artifact.relative_path = "C:/engine/secret.json";
  assertContractError(() => validateEngineEvidenceApprovalManifest(unsafePath), "ENGINE_EVIDENCE_APPROVAL_ARTIFACT_INVALID");

  const duplicate = approvalManifest();
  duplicate.entries.push({ ...duplicate.entries[0], request_id: "request-002" });
  assertContractError(() => validateEngineEvidenceApprovalManifest(duplicate), "ENGINE_EVIDENCE_APPROVAL_SCOPE_DUPLICATE");

  const unboundAuthorization = approvalManifest();
  const entry = unboundAuthorization.entries[0];
  entry.request_status = "OWNER_AUTHORIZATION_RECORDED";
  entry.owner_authorization = {
    instruction_reference: "owner-instruction-001",
    recorded_at_utc: "2026-10-16T10:00:00.000Z",
    scope_sha256: "f".repeat(64),
  };
  assertContractError(() => validateEngineEvidenceApprovalManifest(unboundAuthorization), "ENGINE_EVIDENCE_OWNER_AUTHORIZATION_INVALID");

  entry.owner_authorization.scope_sha256 = getEngineEvidenceApprovalScopeSha256(entry);
  assert.deepEqual(validateEngineEvidenceApprovalManifest(unboundAuthorization), unboundAuthorization);
  const candidate = validBundle();
  assertContractError(() => validateEngineEvidenceBundle(candidate, {
    capturedSourceSha256: SOURCE_HASH,
    capturedSourceByteLength: 1234,
  }), "ENGINE_EVIDENCE_SOURCE_PATH_NOT_ALLOWLISTED");
});

test("manifest rejects source identity mismatches and does not let unknown OV1 identity record approval", () => {
  const wrongRepository = approvalManifest();
  wrongRepository.entries[0].repository_id = "different-repository";
  assertContractError(() => validateEngineEvidenceApprovalManifest(wrongRepository), "ENGINE_EVIDENCE_APPROVAL_ENTRY_INVALID");

  const ov1 = approvalRequest();
  ov1.project_id = "ov1";
  ov1.engine_id = "ov1-adaptive-volatility-quant";
  ov1.repository_id = null;
  ov1.request_status = "OWNER_AUTHORIZATION_RECORDED";
  ov1.owner_authorization = {
    instruction_reference: "owner-instruction-002",
    recorded_at_utc: "2026-10-16T10:00:00.000Z",
    scope_sha256: getEngineEvidenceApprovalScopeSha256(ov1),
  };
  assertContractError(() => validateEngineEvidenceApprovalManifest(approvalManifest(ov1)), "ENGINE_EVIDENCE_OWNER_IDENTITY_UNKNOWN");
});
