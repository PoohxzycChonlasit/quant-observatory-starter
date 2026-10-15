/** @typedef {"futures" | "polymarket" | "ov1"} ProjectId */
const PROJECT_IDS = /** @type {ProjectId[]} */ (["futures", "polymarket", "ov1"]);
/** @type {Record<ProjectId, string>} */
const SOURCE_REASON_CODES = {
  futures: "NO_APPROVED_METRIC_OR_EVENT_INSTANCE",
  polymarket: "NO_APPROVED_RUN_OR_EVENT_INSTANCE",
  ov1: "SOURCE_IDENTITY_UNKNOWN",
};
const ANALYTICS_SCHEMA = "qo.analytics-workspace.v1";
const JOURNAL_SCHEMA = "qo.journal-workspace.v1";
const PROJECT_KEYS = ["project_id", "source_status", "source_validation_status", "reason_code"];

/** @typedef {{ project_id: ProjectId, source_status: string, source_validation_status: string, reason_code: string }} AvailabilityProject */
/** @typedef {{ schema_version: "qo.analytics-workspace.v1", status: "UNKNOWN", reason_code: "NO_ELIGIBLE_ANALYTICS_SOURCE", projects: AvailabilityProject[], metrics: [], series: [], comparisons: [] }} AnalyticsWorkspace */
/** @typedef {{ schema_version: "qo.journal-workspace.v1", record_state: "EMPTY", reason_code: "NO_ELIGIBLE_JOURNAL_SOURCE", explanation: string, projects: AvailabilityProject[], rows: [] }} JournalWorkspace */

/** @param {Record<string, unknown>} value @param {string[]} keys */
function hasExactKeys(value, keys) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

/** @typedef {{ project_id: "futures" | "polymarket" | "ov1", status: string, source_validation_status: string }} MonitorProject */

/** @param {MonitorProject[] | null} monitorProjects */
function projectAvailability(monitorProjects) {
  const monitored = new Map((monitorProjects ?? []).map((project) => [project.project_id, project]));
  return PROJECT_IDS.map((projectId) => {
    const current = monitored.get(projectId);
    return {
      project_id: projectId,
      source_status: current?.status ?? "UNKNOWN",
      source_validation_status: current?.source_validation_status ?? "UNKNOWN",
      reason_code: SOURCE_REASON_CODES[projectId],
    };
  });
}

/** @param {MonitorProject[] | null} monitorProjects @returns {AnalyticsWorkspace} */
export function createAnalyticsWorkspace(monitorProjects) {
  return /** @type {AnalyticsWorkspace} */ ({
    schema_version: ANALYTICS_SCHEMA,
    status: "UNKNOWN",
    reason_code: "NO_ELIGIBLE_ANALYTICS_SOURCE",
    projects: projectAvailability(monitorProjects),
    metrics: [],
    series: [],
    comparisons: [],
  });
}

/** @param {MonitorProject[] | null} monitorProjects @returns {JournalWorkspace} */
export function createJournalWorkspace(monitorProjects) {
  return /** @type {JournalWorkspace} */ ({
    schema_version: JOURNAL_SCHEMA,
    record_state: "EMPTY",
    reason_code: "NO_ELIGIBLE_JOURNAL_SOURCE",
    explanation: "No eligible source-backed trade journal records are connected. This does not establish that any engine had no trades.",
    projects: projectAvailability(monitorProjects),
    rows: [],
  });
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** @param {unknown} value */
export function validateAnalyticsWorkspace(value) {
  if (!isPlainRecord(value)
    || !hasExactKeys(value, ["schema_version", "status", "reason_code", "projects", "metrics", "series", "comparisons"])
    || value.schema_version !== ANALYTICS_SCHEMA
    || value.status !== "UNKNOWN"
    || value.reason_code !== "NO_ELIGIBLE_ANALYTICS_SOURCE"
    || !Array.isArray(value.projects)
    || value.projects.length !== PROJECT_IDS.length
    || !Array.isArray(value.metrics) || value.metrics.length !== 0
    || !Array.isArray(value.series) || value.series.length !== 0
    || !Array.isArray(value.comparisons) || value.comparisons.length !== 0) {
    throw new Error("ANALYTICS_WORKSPACE_INVALID");
  }
  for (const [index, projectId] of PROJECT_IDS.entries()) {
    const project = value.projects[index];
    if (!isPlainRecord(project) || !hasExactKeys(project, PROJECT_KEYS)
      || project.project_id !== projectId
      || typeof project.source_status !== "string"
      || !["VERIFIED", "UNKNOWN", "STALE", "BLOCKED", "ERROR"].includes(project.source_status)
      || typeof project.source_validation_status !== "string"
      || !["VERIFIED", "UNKNOWN", "BLOCKED", "ERROR"].includes(project.source_validation_status)
      || typeof project.reason_code !== "string"
      || project.reason_code !== SOURCE_REASON_CODES[projectId]) {
      throw new Error("ANALYTICS_WORKSPACE_INVALID");
    }
  }
  return /** @type {AnalyticsWorkspace} */ (value);
}

/** @param {unknown} value */
export function validateJournalWorkspace(value) {
  if (!isPlainRecord(value)
    || !hasExactKeys(value, ["schema_version", "record_state", "reason_code", "explanation", "projects", "rows"])
    || value.schema_version !== JOURNAL_SCHEMA
    || value.record_state !== "EMPTY"
    || value.reason_code !== "NO_ELIGIBLE_JOURNAL_SOURCE"
    || value.explanation !== "No eligible source-backed trade journal records are connected. This does not establish that any engine had no trades."
    || !Array.isArray(value.projects)
    || value.projects.length !== PROJECT_IDS.length
    || !Array.isArray(value.rows) || value.rows.length !== 0) {
    throw new Error("JOURNAL_WORKSPACE_INVALID");
  }
  for (const [index, projectId] of PROJECT_IDS.entries()) {
    const project = value.projects[index];
    if (!isPlainRecord(project) || !hasExactKeys(project, PROJECT_KEYS)
      || project.project_id !== projectId
      || typeof project.source_status !== "string"
      || !["VERIFIED", "UNKNOWN", "STALE", "BLOCKED", "ERROR"].includes(project.source_status)
      || typeof project.source_validation_status !== "string"
      || !["VERIFIED", "UNKNOWN", "BLOCKED", "ERROR"].includes(project.source_validation_status)
      || typeof project.reason_code !== "string"
      || project.reason_code !== SOURCE_REASON_CODES[projectId]) {
      throw new Error("JOURNAL_WORKSPACE_INVALID");
    }
  }
  return /** @type {JournalWorkspace} */ (value);
}
