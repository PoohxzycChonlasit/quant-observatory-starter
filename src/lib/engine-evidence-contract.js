import { createHash } from "node:crypto";

export const ENGINE_EVIDENCE_BUNDLE_SCHEMA = "qo.engine-evidence-bundle.v1";
export const ENGINE_EVIDENCE_APPROVAL_SCHEMA = "qo.engine-evidence-approval-manifest.v1";
export const ENGINE_EVIDENCE_CAMPAIGN_ID = "QO-AUTONOMOUS-COMPLETION-001";

/** @typedef {"futures" | "polymarket" | "ov1"} EngineEvidenceProjectId */

const PROJECTS = Object.freeze({
  futures: Object.freeze({ engine_id: "adaptive-multi-regime-crypto-futures", repository_id: "adaptive-futures" }),
  polymarket: Object.freeze({ engine_id: "polymarket-ev-inventory", repository_id: "polymarket-v2" }),
  ov1: Object.freeze({ engine_id: "ov1-adaptive-volatility-quant", repository_id: null }),
});

/** No source-neutral engine evidence artifact is currently approved for ingestion. */
export const APPROVED_ENGINE_EVIDENCE_SOURCE_PATHS = Object.freeze({
  futures: Object.freeze([]),
  polymarket: Object.freeze([]),
  ov1: Object.freeze([]),
});

export const ENGINE_EVIDENCE_LIMITS = Object.freeze({
  maxSourceBytes: 5 * 1024 * 1024,
  maxRecords: 25_000,
  maxEvidenceRefsPerRecord: 8,
  maxIdentifierLength: 128,
  maxReasonCodeLength: 128,
  maxManifestEntries: 32,
  maxTelemetryValue: 1e15,
});

const BUNDLE_KEYS = [
  "schema_version", "bundle_id", "project_id", "engine_id", "source_identity", "source_status",
  "source_artifact", "source_timestamp_utc", "observed_at_utc", "ingested_at_utc", "freshness",
  "reason_code", "records",
];
const SOURCE_IDENTITY_KEYS = ["status", "repository_id"];
const SOURCE_ARTIFACT_KEYS = ["revision_sha", "relative_path", "sha256", "byte_length"];
const FRESHNESS_KEYS = ["status", "rule_id", "max_age_seconds"];
const COMMON_RECORD_KEYS = ["record_id", "record_type", "sequence", "source_timestamp_utc", "observed_at_utc", "evidence_refs", "payload"];
const EVIDENCE_REF_KEYS = ["source_artifact_path", "source_artifact_sha256", "locator"];
const APPROVAL_MANIFEST_KEYS = ["schema_version", "campaign_id", "entries"];
const APPROVAL_ENTRY_KEYS = [
  "request_id", "project_id", "engine_id", "repository_id", "source_artifact", "schema_version",
  "max_source_bytes", "max_records", "permission", "request_status", "owner_authorization",
];
const APPROVAL_ARTIFACT_KEYS = ["revision_sha", "relative_path", "sha256"];
const OWNER_AUTHORIZATION_KEYS = ["instruction_reference", "recorded_at_utc", "scope_sha256"];
const SOURCE_STATUSES = new Set(["AVAILABLE", "EMPTY", "UNKNOWN", "BLOCKED", "ERROR"]);
const FRESHNESS_STATUSES = new Set(["FRESH", "STALE", "UNKNOWN"]);
const RECORD_TYPES = new Set([
  "DATASET", "RESEARCH_RUN", "STRATEGY_CONFIGURATION", "DECISION", "RISK_GATE", "INCIDENT",
  "RUNTIME_HEARTBEAT", "AGENT_EXECUTION_RECEIPT", "RESOURCE_TELEMETRY",
]);

/** @typedef {{ schema_version: "qo.engine-evidence-bundle.v1", bundle_id: string, project_id: EngineEvidenceProjectId, engine_id: string, source_identity: { status: "KNOWN" | "UNKNOWN", repository_id: string | null }, source_status: "AVAILABLE" | "EMPTY" | "UNKNOWN" | "BLOCKED" | "ERROR", source_artifact: { revision_sha: string, relative_path: string, sha256: string, byte_length: number } | null, source_timestamp_utc: string | null, observed_at_utc: string | null, ingested_at_utc: string | null, freshness: { status: "FRESH" | "STALE" | "UNKNOWN", rule_id: string | null, max_age_seconds: number | null }, reason_code: string | null, records: Array<Record<string, unknown>> }} EngineEvidenceBundle */

export class EngineEvidenceContractError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "EngineEvidenceContractError";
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
function isRevision(value) {
  return typeof value === "string" && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(value);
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

/** @param {unknown} value @param {number} [maxLength] */
function isIdentifier(value, maxLength = ENGINE_EVIDENCE_LIMITS.maxIdentifierLength) {
  return typeof value === "string" && value.length > 0 && value.length <= maxLength
    && /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(value);
}

/** @param {unknown} value */
function isReasonCode(value) {
  return typeof value === "string" && value.length > 0
    && value.length <= ENGINE_EVIDENCE_LIMITS.maxReasonCodeLength
    && /^[A-Z][A-Z0-9_]*$/.test(value);
}

/** @param {unknown} value */
function isSafeRelativePath(value) {
  if (typeof value !== "string" || value.length < 1 || value.length > 512
    || value.startsWith("/") || value.includes("\\") || value.includes(":")
    || /[\u0000-\u001f\u007f]/.test(value)) return false;
  return value.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

/** @param {unknown} value */
function isEvidenceLocator(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 256
    && !/[\u0000-\u001f\u007f]/.test(value);
}

/** @param {unknown} value @param {string[]} expectedKeys @param {string} errorCode @returns {asserts value is Record<string, any>} */
function requireRecord(value, expectedKeys, errorCode) {
  if (!isPlainRecord(value) || !hasExactKeys(value, expectedKeys)) {
    throw new EngineEvidenceContractError(errorCode);
  }
}

/** @param {unknown} value @param {string} code */
function requireUtc(value, code) {
  if (!isCanonicalUtc(value)) throw new EngineEvidenceContractError(code);
}

/** @param {unknown} value @param {string} code */
function requireNullableUtc(value, code) {
  if (value !== null && !isCanonicalUtc(value)) throw new EngineEvidenceContractError(code);
}

/** @param {unknown} value @param {string} code */
function requireIdentifier(value, code) {
  if (!isIdentifier(value)) throw new EngineEvidenceContractError(code);
}

/** @param {unknown} value @param {string} code */
function requireNullableIdentifier(value, code) {
  if (value !== null && !isIdentifier(value)) throw new EngineEvidenceContractError(code);
}

/** @param {unknown} projectId @returns {EngineEvidenceProjectId} */
function requireProject(projectId) {
  if (typeof projectId !== "string" || !Object.hasOwn(PROJECTS, projectId)) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_PROJECT_INVALID");
  }
  return /** @type {EngineEvidenceProjectId} */ (projectId);
}

/** @param {Record<string, unknown>} payload @param {string[]} keys @param {string} code */
function requirePayload(payload, keys, code) {
  if (!isPlainRecord(payload) || !hasExactKeys(payload, keys)) {
    throw new EngineEvidenceContractError(code);
  }
}

/** @param {unknown} value @param {string} observedAtUtc */
function validateRecordPayload(value, observedAtUtc) {
  const payload = /** @type {Record<string, any>} */ (value);
  switch (payload.record_type) {
    case "DATASET": {
      requirePayload(payload.payload, ["dataset_id", "source_reference", "content_sha256"], "ENGINE_EVIDENCE_DATASET_PAYLOAD_INVALID");
      requireIdentifier(payload.payload.dataset_id, "ENGINE_EVIDENCE_DATASET_ID_INVALID");
      requireIdentifier(payload.payload.source_reference, "ENGINE_EVIDENCE_DATASET_REFERENCE_INVALID");
      if (payload.payload.content_sha256 !== null && !isDigest(payload.payload.content_sha256)) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_DATASET_DIGEST_INVALID");
      }
      break;
    }
    case "RESEARCH_RUN": {
      requirePayload(payload.payload, ["run_id", "state", "mode", "dataset_ids", "strategy_id"], "ENGINE_EVIDENCE_RUN_PAYLOAD_INVALID");
      requireIdentifier(payload.payload.run_id, "ENGINE_EVIDENCE_RUN_ID_INVALID");
      if (!["COMPLETED", "FAILED", "IN_PROGRESS", "UNKNOWN"].includes(payload.payload.state)
        || !["RESEARCH", "BACKTEST", "REPLAY", "SYNTHETIC", "UNKNOWN"].includes(payload.payload.mode)
        || !Array.isArray(payload.payload.dataset_ids) || payload.payload.dataset_ids.length > 64
        || !(/** @type {unknown[]} */ (payload.payload.dataset_ids)).every((id) => isIdentifier(id))
        || new Set(payload.payload.dataset_ids).size !== payload.payload.dataset_ids.length) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RUN_VALUES_INVALID");
      }
      requireNullableIdentifier(payload.payload.strategy_id, "ENGINE_EVIDENCE_RUN_STRATEGY_INVALID");
      break;
    }
    case "STRATEGY_CONFIGURATION": {
      requirePayload(payload.payload, ["strategy_id", "version", "configuration_id", "configuration_sha256"], "ENGINE_EVIDENCE_STRATEGY_PAYLOAD_INVALID");
      requireIdentifier(payload.payload.strategy_id, "ENGINE_EVIDENCE_STRATEGY_ID_INVALID");
      requireIdentifier(payload.payload.version, "ENGINE_EVIDENCE_STRATEGY_VERSION_INVALID");
      requireIdentifier(payload.payload.configuration_id, "ENGINE_EVIDENCE_CONFIGURATION_ID_INVALID");
      if (!isDigest(payload.payload.configuration_sha256)) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_CONFIGURATION_DIGEST_INVALID");
      }
      break;
    }
    case "DECISION": {
      requirePayload(payload.payload, ["run_id", "strategy_id", "decision", "reason_code"], "ENGINE_EVIDENCE_DECISION_PAYLOAD_INVALID");
      requireNullableIdentifier(payload.payload.run_id, "ENGINE_EVIDENCE_DECISION_RUN_INVALID");
      requireNullableIdentifier(payload.payload.strategy_id, "ENGINE_EVIDENCE_DECISION_STRATEGY_INVALID");
      if (!["ALLOW", "DENY", "HOLD", "UNKNOWN"].includes(payload.payload.decision)
        || !(payload.payload.reason_code === null || isReasonCode(payload.payload.reason_code))) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_DECISION_VALUES_INVALID");
      }
      break;
    }
    case "RISK_GATE": {
      requirePayload(payload.payload, ["run_id", "gate_id", "outcome", "rule_id", "reason_code"], "ENGINE_EVIDENCE_RISK_PAYLOAD_INVALID");
      requireNullableIdentifier(payload.payload.run_id, "ENGINE_EVIDENCE_RISK_RUN_INVALID");
      requireIdentifier(payload.payload.gate_id, "ENGINE_EVIDENCE_RISK_GATE_ID_INVALID");
      requireIdentifier(payload.payload.rule_id, "ENGINE_EVIDENCE_RISK_RULE_ID_INVALID");
      if (!["PASS", "BLOCK", "UNKNOWN"].includes(payload.payload.outcome)
        || !(payload.payload.reason_code === null || isReasonCode(payload.payload.reason_code))) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RISK_VALUES_INVALID");
      }
      break;
    }
    case "INCIDENT": {
      requirePayload(payload.payload, ["incident_id", "severity", "state", "first_seen_utc", "last_seen_utc"], "ENGINE_EVIDENCE_INCIDENT_PAYLOAD_INVALID");
      requireIdentifier(payload.payload.incident_id, "ENGINE_EVIDENCE_INCIDENT_ID_INVALID");
      if (!["INFO", "WARNING", "ERROR", "CRITICAL", "UNKNOWN"].includes(payload.payload.severity)
        || !["OPEN", "ACKNOWLEDGED", "RESOLVED", "UNKNOWN"].includes(payload.payload.state)) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_INCIDENT_VALUES_INVALID");
      }
      requireNullableUtc(payload.payload.first_seen_utc, "ENGINE_EVIDENCE_INCIDENT_TIME_INVALID");
      requireNullableUtc(payload.payload.last_seen_utc, "ENGINE_EVIDENCE_INCIDENT_TIME_INVALID");
      if (payload.payload.first_seen_utc !== null && payload.payload.last_seen_utc !== null
        && payload.payload.first_seen_utc > payload.payload.last_seen_utc) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_INCIDENT_ORDER_INVALID");
      }
      if ((payload.payload.first_seen_utc !== null && payload.payload.first_seen_utc > observedAtUtc)
        || (payload.payload.last_seen_utc !== null && payload.payload.last_seen_utc > observedAtUtc)) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_INCIDENT_TIME_AFTER_OBSERVATION");
      }
      break;
    }
    case "RUNTIME_HEARTBEAT": {
      requirePayload(payload.payload, ["runtime_state", "heartbeat_at_utc"], "ENGINE_EVIDENCE_HEARTBEAT_PAYLOAD_INVALID");
      if (!["RUNNING", "STOPPED", "UNKNOWN"].includes(payload.payload.runtime_state)) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_HEARTBEAT_STATE_INVALID");
      }
      requireNullableUtc(payload.payload.heartbeat_at_utc, "ENGINE_EVIDENCE_HEARTBEAT_TIME_INVALID");
      if (payload.payload.runtime_state !== "UNKNOWN" && payload.payload.heartbeat_at_utc === null) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_HEARTBEAT_TIME_REQUIRED");
      }
      if (payload.payload.heartbeat_at_utc !== null && payload.payload.heartbeat_at_utc > observedAtUtc) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_HEARTBEAT_TIME_AFTER_OBSERVATION");
      }
      break;
    }
    case "AGENT_EXECUTION_RECEIPT": {
      requirePayload(payload.payload, ["execution_id", "task_id", "state", "started_at_utc", "completed_at_utc"], "ENGINE_EVIDENCE_RECEIPT_PAYLOAD_INVALID");
      requireIdentifier(payload.payload.execution_id, "ENGINE_EVIDENCE_RECEIPT_ID_INVALID");
      requireIdentifier(payload.payload.task_id, "ENGINE_EVIDENCE_RECEIPT_TASK_INVALID");
      if (!["QUEUED", "RUNNING", "COMPLETED", "FAILED", "UNKNOWN"].includes(payload.payload.state)) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECEIPT_STATE_INVALID");
      }
      requireNullableUtc(payload.payload.started_at_utc, "ENGINE_EVIDENCE_RECEIPT_TIME_INVALID");
      requireNullableUtc(payload.payload.completed_at_utc, "ENGINE_EVIDENCE_RECEIPT_TIME_INVALID");
      if (["COMPLETED", "FAILED"].includes(payload.payload.state)
        && (payload.payload.started_at_utc === null || payload.payload.completed_at_utc === null)) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECEIPT_TIME_REQUIRED");
      }
      if (payload.payload.started_at_utc !== null && payload.payload.completed_at_utc !== null
        && payload.payload.started_at_utc > payload.payload.completed_at_utc) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECEIPT_ORDER_INVALID");
      }
      if ((payload.payload.started_at_utc !== null && payload.payload.started_at_utc > observedAtUtc)
        || (payload.payload.completed_at_utc !== null && payload.payload.completed_at_utc > observedAtUtc)) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECEIPT_TIME_AFTER_OBSERVATION");
      }
      break;
    }
    case "RESOURCE_TELEMETRY": {
      requirePayload(payload.payload, ["metric_code", "value", "unit", "window_start_utc", "window_end_utc"], "ENGINE_EVIDENCE_TELEMETRY_PAYLOAD_INVALID");
      /** @type {Readonly<Record<string, string>>} */
      const units = Object.freeze({
        CPU_PERCENT: "percent",
        MEMORY_BYTES: "bytes",
        TOKEN_INPUT: "tokens",
        TOKEN_OUTPUT: "tokens",
        TOKEN_TOTAL: "tokens",
        CPU_MILLISECONDS: "milliseconds",
      });
      if (!Object.hasOwn(units, payload.payload.metric_code)
        || payload.payload.unit !== units[payload.payload.metric_code]
        || typeof payload.payload.value !== "number" || !Number.isFinite(payload.payload.value)
        || payload.payload.value < 0 || payload.payload.value > ENGINE_EVIDENCE_LIMITS.maxTelemetryValue
        || (payload.payload.metric_code === "CPU_PERCENT" && payload.payload.value > 100)
        || (payload.payload.metric_code.startsWith("TOKEN_") && !Number.isSafeInteger(payload.payload.value))) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_TELEMETRY_VALUE_INVALID");
      }
      requireUtc(payload.payload.window_start_utc, "ENGINE_EVIDENCE_TELEMETRY_TIME_INVALID");
      requireUtc(payload.payload.window_end_utc, "ENGINE_EVIDENCE_TELEMETRY_TIME_INVALID");
      if (payload.payload.window_start_utc > payload.payload.window_end_utc) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_TELEMETRY_ORDER_INVALID");
      }
      if (payload.payload.window_end_utc > observedAtUtc) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_TELEMETRY_TIME_AFTER_OBSERVATION");
      }
      break;
    }
    default:
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECORD_TYPE_INVALID");
  }

}

/** @param {unknown} value @param {EngineEvidenceProjectId} projectId @param {string} artifactPath @param {string} artifactSha256 */
function validateEvidenceRefs(value, projectId, artifactPath, artifactSha256) {
  if (!Array.isArray(value) || value.length < 1 || value.length > ENGINE_EVIDENCE_LIMITS.maxEvidenceRefsPerRecord) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_REFS_INVALID");
  }
  const refs = new Set();
  for (const ref of value) {
    requireRecord(ref, EVIDENCE_REF_KEYS, "ENGINE_EVIDENCE_REF_INVALID");
    if (ref.source_artifact_path !== artifactPath || ref.source_artifact_sha256 !== artifactSha256
      || !isEvidenceLocator(ref.locator)) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_REF_PROVENANCE_INVALID");
    }
    const identity = `${projectId}:${ref.source_artifact_path}:${ref.source_artifact_sha256}:${ref.locator}`;
    if (refs.has(identity)) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_REF_DUPLICATE");
    refs.add(identity);
  }
}

/** @typedef {{ capturedSourceSha256?: string, capturedSourceByteLength?: number, sourcePathAllowlist?: Partial<Record<EngineEvidenceProjectId, readonly string[]>> }} EngineEvidenceValidationOptions */

/** Validate shape and captured bytes only. A passing result does not authenticate a source or grant permission to read it. */
/** @param {unknown} value @param {EngineEvidenceValidationOptions} [options] @returns {EngineEvidenceBundle} */
export function validateEngineEvidenceBundle(value, options = {}) {
  if (!isPlainRecord(options)) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_OPTIONS_INVALID");
  requireRecord(value, BUNDLE_KEYS, "ENGINE_EVIDENCE_SCHEMA_INVALID");
  if (value.schema_version !== ENGINE_EVIDENCE_BUNDLE_SCHEMA || !isIdentifier(value.bundle_id)) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_SCHEMA_INVALID");
  }
  const projectId = requireProject(value.project_id);
  const project = PROJECTS[projectId];
  if (value.engine_id !== project.engine_id) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_IDENTITY_INVALID");

  requireRecord(value.source_identity, SOURCE_IDENTITY_KEYS, "ENGINE_EVIDENCE_SOURCE_IDENTITY_INVALID");
  if (!new Set(["KNOWN", "UNKNOWN"]).has(value.source_identity.status)) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_SOURCE_IDENTITY_INVALID");
  }
  if (value.source_identity.status === "UNKNOWN") {
    if (value.source_identity.repository_id !== null || projectId !== "ov1") {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_SOURCE_IDENTITY_INVALID");
    }
  } else if (value.source_identity.repository_id !== project.repository_id || project.repository_id === null) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_SOURCE_IDENTITY_INVALID");
  }

  if (!SOURCE_STATUSES.has(value.source_status)) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_SOURCE_STATUS_INVALID");
  requireNullableUtc(value.source_timestamp_utc, "ENGINE_EVIDENCE_SOURCE_TIME_INVALID");
  requireNullableUtc(value.observed_at_utc, "ENGINE_EVIDENCE_OBSERVED_TIME_INVALID");
  requireNullableUtc(value.ingested_at_utc, "ENGINE_EVIDENCE_INGESTED_TIME_INVALID");
  if (value.observed_at_utc !== null && value.ingested_at_utc !== null
    && value.ingested_at_utc < value.observed_at_utc) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_INGESTION_ORDER_INVALID");
  }
  requireRecord(value.freshness, FRESHNESS_KEYS, "ENGINE_EVIDENCE_FRESHNESS_INVALID");
  if (!FRESHNESS_STATUSES.has(value.freshness.status)) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_FRESHNESS_INVALID");

  if (value.source_timestamp_utc === null) {
    if (value.freshness.status !== "UNKNOWN" || value.freshness.rule_id !== null || value.freshness.max_age_seconds !== null) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_FRESHNESS_INVALID");
    }
  } else if (value.freshness.status === "UNKNOWN") {
    if (value.freshness.rule_id !== null || value.freshness.max_age_seconds !== null) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_FRESHNESS_INVALID");
    }
  } else {
    requireUtc(value.observed_at_utc, "ENGINE_EVIDENCE_OBSERVED_TIME_REQUIRED");
    requireIdentifier(value.freshness.rule_id, "ENGINE_EVIDENCE_FRESHNESS_RULE_INVALID");
    if (!Number.isSafeInteger(value.freshness.max_age_seconds) || value.freshness.max_age_seconds < 1
      || value.freshness.max_age_seconds > 31_536_000
      || value.observed_at_utc < value.source_timestamp_utc) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_FRESHNESS_RULE_INVALID");
    }
    const ageSeconds = (Date.parse(value.observed_at_utc) - Date.parse(value.source_timestamp_utc)) / 1000;
    const expectedStatus = ageSeconds <= value.freshness.max_age_seconds ? "FRESH" : "STALE";
    if (value.freshness.status !== expectedStatus) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_FRESHNESS_MISMATCH");
  }

  if (!(value.reason_code === null || isReasonCode(value.reason_code))) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_REASON_INVALID");
  }
  if (!Array.isArray(value.records) || value.records.length > ENGINE_EVIDENCE_LIMITS.maxRecords) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECORD_LIMIT_INVALID");
  }
  if (value.source_status === "AVAILABLE" && value.records.length === 0) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_AVAILABLE_EMPTY");
  }
  if (value.source_status !== "AVAILABLE" && value.records.length !== 0) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECORDS_WITHOUT_AVAILABLE_SOURCE");
  }
  if (["UNKNOWN", "BLOCKED", "ERROR"].includes(value.source_status) !== (value.reason_code !== null)) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_REASON_REQUIRED");
  }

  let sourceArtifactPath = null;
  let sourceArtifactSha256 = null;
  if (value.source_artifact === null) {
    if (["AVAILABLE", "EMPTY"].includes(value.source_status)) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_ARTIFACT_REQUIRED");
    }
  } else {
    requireRecord(value.source_artifact, SOURCE_ARTIFACT_KEYS, "ENGINE_EVIDENCE_ARTIFACT_INVALID");
    const artifact = value.source_artifact;
    if (!isRevision(artifact.revision_sha) || !isSafeRelativePath(artifact.relative_path)
      || !isDigest(artifact.sha256) || !Number.isSafeInteger(artifact.byte_length)
      || artifact.byte_length < 1 || artifact.byte_length > ENGINE_EVIDENCE_LIMITS.maxSourceBytes) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_ARTIFACT_INVALID");
    }
    const allowlist = options.sourcePathAllowlist ?? APPROVED_ENGINE_EVIDENCE_SOURCE_PATHS;
    const paths = allowlist[projectId];
    if (!Array.isArray(paths) || !paths.includes(artifact.relative_path)) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_SOURCE_PATH_NOT_ALLOWLISTED");
    }
    if (options.capturedSourceSha256 !== artifact.sha256 || !isDigest(options.capturedSourceSha256)) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_SOURCE_HASH_MISMATCH");
    }
    if (options.capturedSourceByteLength !== artifact.byte_length) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_SOURCE_SIZE_MISMATCH");
    }
    sourceArtifactPath = artifact.relative_path;
    sourceArtifactSha256 = artifact.sha256;
  }

  if (["AVAILABLE", "EMPTY"].includes(value.source_status)) {
    if (value.source_identity.status !== "KNOWN" || !isCanonicalUtc(value.observed_at_utc)
      || !isCanonicalUtc(value.ingested_at_utc) || value.reason_code !== null) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_OBSERVATION_INVALID");
    }
  }
  if (value.source_status === "EMPTY" && value.records.length !== 0) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_EMPTY_STATUS_INVALID");
  }
  if (value.source_status === "UNKNOWN" && value.source_identity.status === "VERIFIED"
    && value.source_artifact !== null) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_UNKNOWN_STATUS_INVALID");
  }
  if (value.source_artifact !== null && value.source_status !== "AVAILABLE" && value.source_status !== "EMPTY") {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_ARTIFACT_STATUS_INVALID");
  }

  const recordIds = new Set();
  const datasets = new Set();
  const strategies = new Set();
  const strategyIds = new Set();
  const runs = new Map();
  let previousSequence = -1;
  let previousObservedAt = null;
  let previousSourceAt = null;
  for (const record of value.records) {
    requireRecord(record, COMMON_RECORD_KEYS, "ENGINE_EVIDENCE_RECORD_INVALID");
    if (!isIdentifier(record.record_id) || !RECORD_TYPES.has(record.record_type)
      || !Number.isSafeInteger(record.sequence) || record.sequence < 0
      || record.sequence <= previousSequence) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECORD_ID_OR_ORDER_INVALID");
    }
    requireNullableUtc(record.source_timestamp_utc, "ENGINE_EVIDENCE_RECORD_TIME_INVALID");
    requireUtc(record.observed_at_utc, "ENGINE_EVIDENCE_RECORD_OBSERVED_TIME_INVALID");
    if (record.observed_at_utc > value.observed_at_utc
      || (record.source_timestamp_utc !== null && record.source_timestamp_utc > record.observed_at_utc)) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECORD_TIME_ORDER_INVALID");
    }
    if (previousObservedAt !== null && record.observed_at_utc < previousObservedAt) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECORD_OBSERVATION_ORDER_INVALID");
    }
    if (record.source_timestamp_utc !== null && previousSourceAt !== null
      && record.source_timestamp_utc < previousSourceAt) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECORD_SOURCE_ORDER_INVALID");
    }
    if (recordIds.has(record.record_id)) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RECORD_ID_DUPLICATE");
    validateEvidenceRefs(record.evidence_refs, projectId, sourceArtifactPath, sourceArtifactSha256);
    validateRecordPayload(record, record.observed_at_utc);
    if (record.record_type === "DATASET") {
      if (datasets.has(record.payload.dataset_id)) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_DATASET_ID_DUPLICATE");
      datasets.add(record.payload.dataset_id);
    }
    if (record.record_type === "STRATEGY_CONFIGURATION") {
      const strategyVersion = `${record.payload.strategy_id}:${record.payload.version}:${record.payload.configuration_id}`;
      if (strategies.has(strategyVersion)) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_STRATEGY_DUPLICATE");
      strategies.add(strategyVersion);
      strategyIds.add(record.payload.strategy_id);
    }
    if (record.record_type === "RESEARCH_RUN") {
      if (runs.has(record.payload.run_id)) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RUN_ID_DUPLICATE");
      runs.set(record.payload.run_id, record.payload);
    }
    recordIds.add(record.record_id);
    previousSequence = record.sequence;
    previousObservedAt = record.observed_at_utc;
    if (record.source_timestamp_utc !== null) previousSourceAt = record.source_timestamp_utc;
  }

  if (value.source_status === "AVAILABLE") {
    for (const run of runs.values()) {
       if (!(/** @type {string[]} */ (run.dataset_ids)).every((id) => datasets.has(id))
        || (run.strategy_id !== null && !strategyIds.has(run.strategy_id))) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_RUN_REFERENCE_INVALID");
      }
    }
    for (const record of value.records) {
      const payload = record.payload;
      if (["DECISION", "RISK_GATE"].includes(record.record_type)
        && payload.run_id !== null && !runs.has(payload.run_id)) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_EVENT_RUN_REFERENCE_INVALID");
      }
      if (["DECISION"].includes(record.record_type)
        && payload.strategy_id !== null && !strategyIds.has(payload.strategy_id)) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_EVENT_STRATEGY_REFERENCE_INVALID");
      }
    }
  }

  return /** @type {EngineEvidenceBundle} */ (value);
}

/** Fields bound to a future authorization request; this digest does not authenticate the instruction. */
/** @param {Record<string, unknown>} entry */
export function getEngineEvidenceApprovalScopeSha256(entry) {
  const sourceArtifact = /** @type {Record<string, any>} */ (entry.source_artifact);
  const scope = {
    project_id: entry.project_id,
    engine_id: entry.engine_id,
    repository_id: entry.repository_id,
    source_artifact: {
      revision_sha: sourceArtifact.revision_sha,
      relative_path: sourceArtifact.relative_path,
      sha256: sourceArtifact.sha256,
    },
    schema_version: entry.schema_version,
    max_source_bytes: entry.max_source_bytes,
    max_records: entry.max_records,
    permission: entry.permission,
  };
  return createHash("sha256").update(JSON.stringify(scope), "utf8").digest("hex");
}

/** @param {unknown} value */
export function validateEngineEvidenceApprovalManifest(value) {
  requireRecord(value, APPROVAL_MANIFEST_KEYS, "ENGINE_EVIDENCE_APPROVAL_MANIFEST_INVALID");
  if (value.schema_version !== ENGINE_EVIDENCE_APPROVAL_SCHEMA
    || value.campaign_id !== ENGINE_EVIDENCE_CAMPAIGN_ID
    || !Array.isArray(value.entries) || value.entries.length > ENGINE_EVIDENCE_LIMITS.maxManifestEntries) {
    throw new EngineEvidenceContractError("ENGINE_EVIDENCE_APPROVAL_MANIFEST_INVALID");
  }
  const requestIds = new Set();
  const sourceScopes = new Set();
  for (const entry of value.entries) {
    requireRecord(entry, APPROVAL_ENTRY_KEYS, "ENGINE_EVIDENCE_APPROVAL_ENTRY_INVALID");
    const projectId = requireProject(entry.project_id);
    const project = PROJECTS[projectId];
    if (!isIdentifier(entry.request_id) || requestIds.has(entry.request_id)
      || entry.engine_id !== project.engine_id || entry.repository_id !== project.repository_id
      || entry.schema_version !== ENGINE_EVIDENCE_BUNDLE_SCHEMA
      || entry.permission !== "READ_ONLY"
      || !Number.isSafeInteger(entry.max_source_bytes) || entry.max_source_bytes < 1
      || entry.max_source_bytes > ENGINE_EVIDENCE_LIMITS.maxSourceBytes
      || !Number.isSafeInteger(entry.max_records) || entry.max_records < 1
      || entry.max_records > ENGINE_EVIDENCE_LIMITS.maxRecords) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_APPROVAL_ENTRY_INVALID");
    }
    requireRecord(entry.source_artifact, APPROVAL_ARTIFACT_KEYS, "ENGINE_EVIDENCE_APPROVAL_ARTIFACT_INVALID");
    if (!isRevision(entry.source_artifact.revision_sha) || !isSafeRelativePath(entry.source_artifact.relative_path)
      || !isDigest(entry.source_artifact.sha256)) {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_APPROVAL_ARTIFACT_INVALID");
    }
    const sourceScope = `${projectId}:${entry.repository_id}:${entry.source_artifact.revision_sha}:${entry.source_artifact.relative_path}`;
    if (sourceScopes.has(sourceScope)) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_APPROVAL_SCOPE_DUPLICATE");
    sourceScopes.add(sourceScope);
    requestIds.add(entry.request_id);

    if (entry.request_status === "REQUESTED") {
      if (entry.owner_authorization !== null) throw new EngineEvidenceContractError("ENGINE_EVIDENCE_APPROVAL_STATE_INVALID");
    } else if (entry.request_status === "OWNER_AUTHORIZATION_RECORDED") {
      if (projectId === "ov1" && project.repository_id === null) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_OWNER_IDENTITY_UNKNOWN");
      }
      requireRecord(entry.owner_authorization, OWNER_AUTHORIZATION_KEYS, "ENGINE_EVIDENCE_OWNER_AUTHORIZATION_INVALID");
      const authorization = entry.owner_authorization;
      if (!isIdentifier(authorization.instruction_reference) || !isCanonicalUtc(authorization.recorded_at_utc)
        || !isDigest(authorization.scope_sha256)
        || authorization.scope_sha256 !== getEngineEvidenceApprovalScopeSha256(entry)) {
        throw new EngineEvidenceContractError("ENGINE_EVIDENCE_OWNER_AUTHORIZATION_INVALID");
      }
    } else {
      throw new EngineEvidenceContractError("ENGINE_EVIDENCE_APPROVAL_STATE_INVALID");
    }
  }
  return value;
}

/** Empty production state. Entries are not generated from this manifest and never populate source allowlists. */
export const EMPTY_ENGINE_EVIDENCE_APPROVAL_MANIFEST = Object.freeze({
  schema_version: ENGINE_EVIDENCE_APPROVAL_SCHEMA,
  campaign_id: ENGINE_EVIDENCE_CAMPAIGN_ID,
  entries: Object.freeze([]),
});
