const SCHEMA_VERSION = "qo.workflow-status.v1";
const RESPONSE_SCHEMA_VERSION = "qo.workflow-status-response.v1";
const SOURCE_PROJECT = "adaptive-futures";
const SOURCE_BRANCH = "main";
const SOURCE_ARTIFACT_PATH = "docs/ai_os/CURRENT_LOOP.md";
const WORKFLOW_STATES = new Set(["CLOSED", "IN_PROGRESS", "BLOCKED", "OPEN", "UNKNOWN"]);
const RESULT_STATES = new Set(["VERIFIED", "UNKNOWN", "STALE", "BLOCKED"]);
const FRESHNESS_STATES = new Set(["FRESH", "STALE", "UNKNOWN"]);
const FAILURE_CODES = new Set([
  "SOURCE_NOT_FOUND",
  "SOURCE_UNAVAILABLE",
  "SOURCE_UNSAFE",
  "SOURCE_NOT_CLEAN",
  "SOURCE_IDENTITY_INVALID",
  "SOURCE_UNTRACKED",
  "SOURCE_TOO_LARGE",
  "SOURCE_CHANGED",
  "SOURCE_SUBMODULES_PRESENT",
  "ARTIFACT_INVALID",
  "GIT_UNAVAILABLE",
  "ADAPTER_ERROR",
]);

const OBSERVATION_KEYS = [
  "schema_version",
  "source_project",
  "source_branch",
  "source_repo_sha",
  "source_artifact_path",
  "source_artifact_sha256",
  "task_id",
  "workflow_state",
  "source_timestamp_utc",
  "observed_at_utc",
  "ingested_at_utc",
  "truth_status",
  "freshness_status",
  "runtime_status",
];

const RESPONSE_KEYS = ["schema_version", "status", "observation", "reason_code"];

/**
 * @typedef {"VERIFIED" | "UNKNOWN" | "STALE" | "BLOCKED"} WorkflowResultStatus
 * @typedef {"FRESH" | "STALE" | "UNKNOWN"} WorkflowFreshnessStatus
 * @typedef {"SOURCE_NOT_FOUND" | "SOURCE_UNAVAILABLE" | "SOURCE_UNSAFE" | "SOURCE_NOT_CLEAN" | "SOURCE_IDENTITY_INVALID" | "SOURCE_UNTRACKED" | "SOURCE_TOO_LARGE" | "SOURCE_CHANGED" | "SOURCE_SUBMODULES_PRESENT" | "ARTIFACT_INVALID" | "GIT_UNAVAILABLE" | "ADAPTER_ERROR"} WorkflowFailureCode
 * @typedef {Object} WorkflowObservation
 * @property {"qo.workflow-status.v1"} schema_version
 * @property {"adaptive-futures"} source_project
 * @property {"main"} source_branch
 * @property {string} source_repo_sha
 * @property {"docs/ai_os/CURRENT_LOOP.md"} source_artifact_path
 * @property {string} source_artifact_sha256
 * @property {string} task_id
 * @property {"CLOSED" | "IN_PROGRESS" | "BLOCKED" | "OPEN" | "UNKNOWN"} workflow_state
 * @property {string | null} source_timestamp_utc
 * @property {string} observed_at_utc
 * @property {string} ingested_at_utc
 * @property {"VERIFIED" | "STALE"} truth_status
 * @property {WorkflowFreshnessStatus} freshness_status
 * @property {"UNKNOWN"} runtime_status
 * @typedef {Object} WorkflowStatusResponse
 * @property {"qo.workflow-status-response.v1"} schema_version
 * @property {WorkflowResultStatus} status
 * @property {WorkflowObservation | null} observation
 * @property {WorkflowFailureCode | null} reason_code
 */

export class WorkflowContractError extends Error {
  /** @param {WorkflowFailureCode | "RESPONSE_INVALID"} code */
  constructor(code) {
    super(code);
    this.name = "WorkflowContractError";
    this.code = code;
  }
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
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
function isCanonicalUtc(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  try {
    return new Date(value).toISOString() === value;
  } catch {
    return false;
  }
}

/** @param {string} sourceText @param {string} fieldName */
function readUniqueCodeField(sourceText, fieldName) {
  const prefix = `- \`${fieldName}\`: \``;
  const matches = sourceText.split(/\r?\n/).filter((line) => line.startsWith(prefix));
  if (matches.length !== 1 || !matches[0].endsWith("`")) {
    throw new WorkflowContractError("ARTIFACT_INVALID");
  }
  const value = matches[0].slice(prefix.length, -1);
  if (!value || value.includes("`") || /[\r\n]/.test(value)) {
    throw new WorkflowContractError("ARTIFACT_INVALID");
  }
  return value;
}

/**
 * Parse only the three allowlisted identity/state fields in the committed CURRENT_LOOP record.
 * No other markdown content is returned to the application.
 * @param {unknown} sourceText
 * @returns {{ taskId: string, workflowState: "CLOSED" | "IN_PROGRESS" | "BLOCKED" | "OPEN" | "UNKNOWN" }}
 */
export function parseCurrentLoopWorkflow(sourceText) {
  if (typeof sourceText !== "string" || sourceText.trim().length === 0) {
    throw new WorkflowContractError("SOURCE_NOT_FOUND");
  }
  if (new TextEncoder().encode(sourceText).byteLength > 64 * 1024) {
    throw new WorkflowContractError("SOURCE_TOO_LARGE");
  }

  const taskId = readUniqueCodeField(sourceText, "TASK_ID");
  const state = readUniqueCodeField(sourceText, "STATE");
  const taskStatus = readUniqueCodeField(sourceText, "TASK_STATUS");
  if (!/^[A-Z][A-Z0-9_]{5,119}$/.test(taskId)) {
    throw new WorkflowContractError("ARTIFACT_INVALID");
  }
  if (!WORKFLOW_STATES.has(state) || !WORKFLOW_STATES.has(taskStatus) || state !== taskStatus) {
    throw new WorkflowContractError("ARTIFACT_INVALID");
  }
  return { taskId, workflowState: /** @type {WorkflowObservation["workflow_state"]} */ (state) };
}

/**
 * @param {unknown} value
 * @returns {WorkflowObservation}
 */
export function validateWorkflowObservation(value) {
  if (!isPlainRecord(value) || !hasExactKeys(value, OBSERVATION_KEYS)) {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }

  if (value.schema_version !== SCHEMA_VERSION || value.source_project !== SOURCE_PROJECT || value.source_branch !== SOURCE_BRANCH || value.source_artifact_path !== SOURCE_ARTIFACT_PATH) {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  if (typeof value.source_repo_sha !== "string" || !/^[0-9a-f]{40,64}$/i.test(value.source_repo_sha)) {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  if (typeof value.source_artifact_sha256 !== "string" || !/^[0-9a-f]{64}$/.test(value.source_artifact_sha256)) {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  if (typeof value.task_id !== "string" || !/^[A-Z][A-Z0-9_]{5,119}$/.test(value.task_id) || typeof value.workflow_state !== "string" || !WORKFLOW_STATES.has(value.workflow_state)) {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  if (value.source_timestamp_utc !== null && !isCanonicalUtc(value.source_timestamp_utc)) {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  if (!isCanonicalUtc(value.observed_at_utc) || !isCanonicalUtc(value.ingested_at_utc)) {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  if (value.truth_status !== "VERIFIED" && value.truth_status !== "STALE") {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  if (typeof value.freshness_status !== "string" || !FRESHNESS_STATES.has(value.freshness_status) || value.runtime_status !== "UNKNOWN") {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  if (value.source_timestamp_utc === null && value.freshness_status !== "UNKNOWN") {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  if (value.truth_status === "STALE" && value.freshness_status !== "STALE") {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  return /** @type {WorkflowObservation} */ (value);
}

/**
 * @param {unknown} value
 * @returns {WorkflowStatusResponse}
 */
export function validateWorkflowResponse(value) {
  if (!isPlainRecord(value) || !hasExactKeys(value, RESPONSE_KEYS) || value.schema_version !== RESPONSE_SCHEMA_VERSION || typeof value.status !== "string" || !RESULT_STATES.has(value.status)) {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }

  if (value.status === "VERIFIED" || value.status === "STALE") {
    const observation = validateWorkflowObservation(value.observation);
    if (value.reason_code !== null || (value.status === "VERIFIED" && observation.truth_status !== "VERIFIED") || (value.status === "STALE" && (observation.truth_status !== "STALE" || observation.freshness_status !== "STALE"))) {
      throw new WorkflowContractError("RESPONSE_INVALID");
    }
    return /** @type {WorkflowStatusResponse} */ (value);
  }

  if (value.observation !== null || typeof value.reason_code !== "string" || !FAILURE_CODES.has(value.reason_code)) {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  if (value.status === "UNKNOWN" && value.reason_code !== "SOURCE_NOT_FOUND" && value.reason_code !== "SOURCE_UNAVAILABLE") {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  if (value.status === "BLOCKED" && (value.reason_code === "SOURCE_NOT_FOUND" || value.reason_code === "SOURCE_UNAVAILABLE")) {
    throw new WorkflowContractError("RESPONSE_INVALID");
  }
  return /** @type {WorkflowStatusResponse} */ (value);
}

/**
 * @param {"UNKNOWN" | "BLOCKED"} status
 * @param {string} reasonCode
 * @returns {WorkflowStatusResponse}
 */
export function createWorkflowFailureResponse(status, reasonCode) {
  const safeReasonCode = FAILURE_CODES.has(reasonCode) ? reasonCode : "ADAPTER_ERROR";
  return validateWorkflowResponse({
    schema_version: RESPONSE_SCHEMA_VERSION,
    status,
    observation: null,
    reason_code: safeReasonCode,
  });
}

export const WORKFLOW_SOURCE = Object.freeze({
  project: SOURCE_PROJECT,
  branch: SOURCE_BRANCH,
  artifactPath: SOURCE_ARTIFACT_PATH,
  observationSchemaVersion: SCHEMA_VERSION,
  responseSchemaVersion: RESPONSE_SCHEMA_VERSION,
});
