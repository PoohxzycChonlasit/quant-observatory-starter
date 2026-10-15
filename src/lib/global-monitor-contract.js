const SCHEMA_VERSION = "qo.global-monitor.v1";
const RESULT_STATUSES = new Set(["VERIFIED", "UNKNOWN", "STALE", "BLOCKED", "ERROR"]);
const SOURCE_STATUSES = new Set(["VERIFIED", "UNKNOWN", "BLOCKED", "ERROR"]);
const WORKFLOW_STATES = new Set(["CLOSED", "IN_PROGRESS", "BLOCKED", "OPEN", "UNKNOWN"]);
const RESEARCH_STATES = new Set(["PASS", "PARTIAL", "BLOCKED", "STALE", "UNKNOWN"]);
const FRESHNESS_STATES = new Set(["FRESH", "STALE", "UNKNOWN"]);
const RUNTIME_STATES = new Set(["RUNNING", "STOPPED", "UNKNOWN"]);
const DOCUMENTED_STATES = new Set(["BOOTSTRAP_ONLY", "UNKNOWN"]);
/** @typedef {"futures" | "polymarket" | "ov1"} ProjectId */
/** @type {ProjectId[]} */
const PROJECT_IDS = ["futures", "polymarket", "ov1"];
/** @type {Record<ProjectId, string | null>} */
const REPOSITORY_IDS = {
  futures: "adaptive-futures",
  polymarket: "polymarket-v2",
  ov1: null,
};
const APPROVED_EVIDENCE = {
  futures: new Map([["docs/ai_os/CURRENT_LOOP.md", "workflow_status"]]),
  polymarket: new Map([
    ["README.md", "project_status"],
    ["schemas/run_manifest.schema.json", "schema_contract"],
    ["schemas/event.schema.json", "schema_contract"],
  ]),
  ov1: new Map(),
};
const REASON_CODES = new Set([
  "NO_APPROVED_STATUS_ARTIFACT",
  "SOURCE_IDENTITY_UNKNOWN",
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
  "ROUTE_ERROR",
]);

const ENGINE_KEYS = [
  "project_id",
  "status",
  "source_validation_status",
  "documented_project_state",
  "workflow_state",
  "workflow_task_id",
  "research_status",
  "freshness_status",
  "runtime_status",
  "source_timestamp_utc",
  "observed_at_utc",
  "repository",
  "evidence_refs",
  "reason_code",
];
const REPOSITORY_KEYS = ["source_id", "branch", "head"];
const EVIDENCE_KEYS = ["role", "path", "sha256"];
const RESPONSE_KEYS = ["schema_version", "checked_at_utc", "projects"];

export class GlobalMonitorContractError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "GlobalMonitorContractError";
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
export function isCanonicalMonitorUtc(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  try {
    return new Date(value).toISOString() === value;
  } catch {
    return false;
  }
}

/** @param {unknown} value @param {ProjectId} projectId */
function validateRepository(value, projectId) {
  if (value === null) return null;
  if (!isPlainRecord(value) || !hasExactKeys(value, REPOSITORY_KEYS)) {
    throw new GlobalMonitorContractError("REPOSITORY_INVALID");
  }
  if (typeof value.source_id !== "string"
    || value.source_id !== REPOSITORY_IDS[/** @type {keyof typeof REPOSITORY_IDS} */ (projectId)]
    || value.branch !== "main"
    || typeof value.head !== "string"
    || !/^[0-9a-f]{40,64}$/i.test(value.head)) {
    throw new GlobalMonitorContractError("REPOSITORY_INVALID");
  }
  return /** @type {{ source_id: string, branch: "main", head: string }} */ (value);
}

/** @param {unknown} value @param {ProjectId} projectId @param {ReturnType<typeof validateRepository>} repository */
function validateEvidenceRefs(value, projectId, repository) {
  if (!Array.isArray(value) || value.length > 8) {
    throw new GlobalMonitorContractError("EVIDENCE_INVALID");
  }
  const seen = new Set();
  const allowlist = APPROVED_EVIDENCE[/** @type {keyof typeof APPROVED_EVIDENCE} */ (projectId)];
  for (const item of value) {
    if (!isPlainRecord(item) || !hasExactKeys(item, EVIDENCE_KEYS)) {
      throw new GlobalMonitorContractError("EVIDENCE_INVALID");
    }
    if (typeof item.path !== "string"
      || item.path.startsWith("/")
      || item.path.includes("\\")
      || item.path.split("/").some((part) => part === ".." || part === ".")
      || !allowlist.has(item.path)
      || allowlist.get(item.path) !== item.role
      || seen.has(item.path)
      || typeof item.sha256 !== "string"
      || !/^[0-9a-f]{64}$/.test(item.sha256)) {
      throw new GlobalMonitorContractError("EVIDENCE_INVALID");
    }
    seen.add(item.path);
  }
  if (value.length > 0 && repository === null) {
    throw new GlobalMonitorContractError("EVIDENCE_INVALID");
  }
  if (projectId === "ov1" && value.length !== 0) {
    throw new GlobalMonitorContractError("EVIDENCE_INVALID");
  }
  return /** @type {Array<{ role: string, path: string, sha256: string }>} */ (value);
}

/** @param {unknown} value @returns {GlobalEngineMonitorStatus} */
export function validateEngineMonitorStatus(value) {
  if (!isPlainRecord(value) || !hasExactKeys(value, ENGINE_KEYS)) {
    throw new GlobalMonitorContractError("ENGINE_RESPONSE_INVALID");
  }
  if (typeof value.project_id !== "string" || !PROJECT_IDS.some((candidate) => candidate === value.project_id)) {
    throw new GlobalMonitorContractError("PROJECT_ID_INVALID");
  }
  const projectId = /** @type {ProjectId} */ (value.project_id);
  if (typeof value.status !== "string" || !RESULT_STATUSES.has(value.status)
    || typeof value.source_validation_status !== "string" || !SOURCE_STATUSES.has(value.source_validation_status)
    || typeof value.documented_project_state !== "string" || !DOCUMENTED_STATES.has(value.documented_project_state)
    || typeof value.workflow_state !== "string" || !WORKFLOW_STATES.has(value.workflow_state)
    || typeof value.research_status !== "string" || !RESEARCH_STATES.has(value.research_status)
    || typeof value.freshness_status !== "string" || !FRESHNESS_STATES.has(value.freshness_status)
    || typeof value.runtime_status !== "string" || !RUNTIME_STATES.has(value.runtime_status)) {
    throw new GlobalMonitorContractError("ENGINE_RESPONSE_INVALID");
  }
  const repository = validateRepository(value.repository, projectId);
  const evidenceRefs = validateEvidenceRefs(value.evidence_refs, projectId, repository);
  if (value.source_timestamp_utc !== null && !isCanonicalMonitorUtc(value.source_timestamp_utc)) {
    throw new GlobalMonitorContractError("TIMESTAMP_INVALID");
  }
  if (value.observed_at_utc !== null && !isCanonicalMonitorUtc(value.observed_at_utc)) {
    throw new GlobalMonitorContractError("TIMESTAMP_INVALID");
  }
  if (value.source_timestamp_utc === null && value.freshness_status !== "UNKNOWN") {
    throw new GlobalMonitorContractError("FRESHNESS_INVALID");
  }
  if (value.workflow_task_id !== null
    && (typeof value.workflow_task_id !== "string" || !/^[A-Z][A-Z0-9_]{5,119}$/.test(value.workflow_task_id))) {
    throw new GlobalMonitorContractError("WORKFLOW_ID_INVALID");
  }
  if ((projectId !== "futures" && value.workflow_task_id !== null)
    || (projectId === "futures" && value.workflow_state !== "UNKNOWN" && value.workflow_task_id === null)) {
    throw new GlobalMonitorContractError("WORKFLOW_ID_INVALID");
  }
  if (value.status === "VERIFIED"
    && (value.source_validation_status !== "VERIFIED"
      || (value.workflow_state === "UNKNOWN" && value.research_status === "UNKNOWN"))) {
    throw new GlobalMonitorContractError("CLAIM_UNSUPPORTED");
  }
  if (value.status === "STALE"
    && (value.source_validation_status !== "VERIFIED"
      || value.source_timestamp_utc === null
      || value.freshness_status !== "STALE")) {
    throw new GlobalMonitorContractError("CLAIM_UNSUPPORTED");
  }
  if (value.status === "BLOCKED" && value.source_validation_status !== "BLOCKED") {
    throw new GlobalMonitorContractError("CLAIM_UNSUPPORTED");
  }
  if (value.status === "ERROR" && value.source_validation_status !== "ERROR") {
    throw new GlobalMonitorContractError("CLAIM_UNSUPPORTED");
  }
  if (value.documented_project_state === "BOOTSTRAP_ONLY" && projectId !== "polymarket") {
    throw new GlobalMonitorContractError("PROJECT_STATE_UNSUPPORTED");
  }
  if (value.source_validation_status === "VERIFIED"
    && (repository === null || evidenceRefs.length === 0 || value.observed_at_utc === null)) {
    throw new GlobalMonitorContractError("PROVENANCE_MISSING");
  }
  if (value.reason_code !== null
    && (typeof value.reason_code !== "string" || !REASON_CODES.has(value.reason_code))) {
    throw new GlobalMonitorContractError("REASON_CODE_INVALID");
  }
  if ((value.status === "UNKNOWN" || value.status === "BLOCKED" || value.status === "ERROR")
    && value.reason_code === null) {
    throw new GlobalMonitorContractError("REASON_CODE_INVALID");
  }
  if (projectId === "ov1"
    && (value.status !== "UNKNOWN"
      || value.source_validation_status !== "UNKNOWN"
      || repository !== null
      || evidenceRefs.length !== 0
      || value.observed_at_utc !== null
      || value.reason_code !== "SOURCE_IDENTITY_UNKNOWN")) {
    throw new GlobalMonitorContractError("OV1_SOURCE_UNVERIFIED");
  }
  if (projectId === "polymarket"
    && value.status === "UNKNOWN"
    && value.source_validation_status === "VERIFIED"
    && (value.workflow_state !== "UNKNOWN"
      || value.research_status !== "UNKNOWN"
      || value.reason_code !== "NO_APPROVED_STATUS_ARTIFACT")) {
    throw new GlobalMonitorContractError("POLYMARKET_STATUS_UNSUPPORTED");
  }
  return /** @type {GlobalEngineMonitorStatus} */ (value);
}

/**
 * @typedef {Object} GlobalEngineMonitorStatus
 * @property {"futures" | "polymarket" | "ov1"} project_id
 * @property {"VERIFIED" | "UNKNOWN" | "STALE" | "BLOCKED" | "ERROR"} status
 * @property {"VERIFIED" | "UNKNOWN" | "BLOCKED" | "ERROR"} source_validation_status
 * @property {"BOOTSTRAP_ONLY" | "UNKNOWN"} documented_project_state
 * @property {"CLOSED" | "IN_PROGRESS" | "BLOCKED" | "OPEN" | "UNKNOWN"} workflow_state
 * @property {string | null} workflow_task_id
 * @property {"PASS" | "PARTIAL" | "BLOCKED" | "STALE" | "UNKNOWN"} research_status
 * @property {"FRESH" | "STALE" | "UNKNOWN"} freshness_status
 * @property {"RUNNING" | "STOPPED" | "UNKNOWN"} runtime_status
 * @property {string | null} source_timestamp_utc
 * @property {string | null} observed_at_utc
 * @property {{ source_id: string, branch: "main", head: string } | null} repository
 * @property {Array<{ role: string, path: string, sha256: string }>} evidence_refs
 * @property {string | null} reason_code
 */

/**
 * @typedef {Object} GlobalMonitorResponse
 * @property {"qo.global-monitor.v1"} schema_version
 * @property {string | null} checked_at_utc
 * @property {GlobalEngineMonitorStatus[]} projects
 */

/** @param {unknown} value @returns {GlobalMonitorResponse} */
export function validateGlobalMonitorResponse(value) {
  if (!isPlainRecord(value) || !hasExactKeys(value, RESPONSE_KEYS) || value.schema_version !== SCHEMA_VERSION) {
    throw new GlobalMonitorContractError("RESPONSE_INVALID");
  }
  if (value.checked_at_utc !== null && !isCanonicalMonitorUtc(value.checked_at_utc)) {
    throw new GlobalMonitorContractError("TIMESTAMP_INVALID");
  }
  if (!Array.isArray(value.projects) || value.projects.length !== PROJECT_IDS.length) {
    throw new GlobalMonitorContractError("PROJECT_SET_INVALID");
  }
  const projects = value.projects.map(validateEngineMonitorStatus);
  const ids = projects.map((project) => project.project_id);
  if (new Set(ids).size !== PROJECT_IDS.length || PROJECT_IDS.some((id) => !ids.includes(id))) {
    throw new GlobalMonitorContractError("PROJECT_SET_INVALID");
  }
  if (value.checked_at_utc === null && projects.some((project) => (
    project.observed_at_utc !== null
    || (project.status !== "ERROR" && !(project.project_id === "ov1" && project.status === "UNKNOWN"))
  ))) {
    throw new GlobalMonitorContractError("GLOBAL_ERROR_INVALID");
  }
  return /** @type {GlobalMonitorResponse} */ (value);
}

/** @param {GlobalEngineMonitorStatus[]} projects @param {string} checkedAtUtc @returns {GlobalMonitorResponse} */
export function createGlobalMonitorResponse(projects, checkedAtUtc) {
  return validateGlobalMonitorResponse({
    schema_version: SCHEMA_VERSION,
    checked_at_utc: checkedAtUtc,
    projects,
  });
}

/** @param {ProjectId} projectId @returns {GlobalEngineMonitorStatus} */
function globalErrorProject(projectId) {
  if (projectId === "ov1") {
    return {
      project_id: "ov1",
      status: "UNKNOWN",
      source_validation_status: "UNKNOWN",
      documented_project_state: "UNKNOWN",
      workflow_state: "UNKNOWN",
      workflow_task_id: null,
      research_status: "UNKNOWN",
      freshness_status: "UNKNOWN",
      runtime_status: "UNKNOWN",
      source_timestamp_utc: null,
      observed_at_utc: null,
      repository: null,
      evidence_refs: [],
      reason_code: "SOURCE_IDENTITY_UNKNOWN",
    };
  }
  return {
    project_id: projectId,
    status: "ERROR",
    source_validation_status: "ERROR",
    documented_project_state: "UNKNOWN",
    workflow_state: "UNKNOWN",
    workflow_task_id: null,
    research_status: "UNKNOWN",
    freshness_status: "UNKNOWN",
    runtime_status: "UNKNOWN",
    source_timestamp_utc: null,
    observed_at_utc: null,
    repository: null,
    evidence_refs: [],
    reason_code: "ROUTE_ERROR",
  };
}

/** @returns {GlobalMonitorResponse} */
export function createGlobalMonitorErrorResponse() {
  return validateGlobalMonitorResponse({
    schema_version: SCHEMA_VERSION,
    checked_at_utc: null,
    projects: PROJECT_IDS.map(globalErrorProject),
  });
}

export const GLOBAL_MONITOR = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  projectIds: Object.freeze([...PROJECT_IDS]),
});
