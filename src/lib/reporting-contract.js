import { isCanonicalMonitorUtc } from "./global-monitor-contract.js";

const REPORT_INDEX_SCHEMA = "qo.report-index.v1";
const REPORT_AVAILABILITY = new Set(["AVAILABLE", "UNKNOWN", "BLOCKED", "ERROR"]);
const SOURCE_VALIDATION = new Set(["VERIFIED", "UNKNOWN", "BLOCKED", "ERROR"]);
const DECLARED_MISSION_STATUS = new Set(["PASS", "PARTIAL", "BLOCKED", "FAIL", "NOT_RUN"]);
const REPORT_REASON_CODES = new Set([
  "REPORT_NOT_FOUND",
  "REPORT_UNSAFE_PATH",
  "REPORT_EMPTY",
  "REPORT_TOO_LARGE",
  "REPORT_INVALID_UTF8",
  "REPORT_STATUS_INVALID",
  "REPORT_CHANGED",
  "REPORT_READ_FAILED",
]);

/** @typedef {{ id: string, category: "mission" | "project", title: string, path: string, requireDeclaredStatus: boolean }} ReportDocument */
/** @typedef {"PASS" | "PARTIAL" | "BLOCKED" | "FAIL" | "NOT_RUN"} DeclaredMissionStatus */
/** @typedef {{ id: string, category: "mission" | "project", title: string, path: string, availability: "AVAILABLE" | "UNKNOWN" | "BLOCKED" | "ERROR", source_validation_status: "VERIFIED" | "UNKNOWN" | "BLOCKED" | "ERROR", declared_status: DeclaredMissionStatus | null, source_sha256: string | null, byte_length: number | null, source_timestamp_utc: null, downloadable: boolean, reason_code: string | null }} ReportRecord */
/** @typedef {{ schema_version: "qo.report-index.v1", checked_at_utc: string, reports: ReportRecord[] }} ReportIndex */

export const REPORT_DOCUMENTS = Object.freeze([
  Object.freeze({ id: "QO-M000", category: "mission", title: "Source Truth & Harness Reconciliation", path: "missions/QO-M000/MISSION_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-M010", category: "mission", title: "Next.js Foundation & Locked Design", path: "missions/QO-M010/MISSION_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-M020", category: "mission", title: "First Verified Data Integration", path: "missions/QO-M020/MISSION_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-M030", category: "mission", title: "Verified Three-Engine Monitoring", path: "missions/QO-M030/MISSION_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-M040", category: "mission", title: "Analytics, Trade Journal & Reports", path: "missions/QO-M040/MISSION_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-M050", category: "mission", title: "Incidents, Diagnostics & AI Mission Monitoring", path: "missions/QO-M050/MISSION_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-M060", category: "mission", title: "Verified Replay & Backtest Integration", path: "missions/QO-M060/MISSION_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-M070", category: "mission", title: "Monitoring Core Acceptance", path: "missions/QO-M070/MISSION_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-FW001", category: "mission", title: "Quant Observatory Full Web V1", path: "missions/QO-FW001/MISSION_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-AC001-M04", category: "mission", title: "QO-AC001 Mission 4 · Engine Evidence Readiness", path: "missions/QO-AC001/MISSION_REPORT.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "QO-AC001-M05", category: "mission", title: "QO-AC001 Mission 5 · Complete Workspace Integration", path: "missions/QO-AC001/WORKSPACE_INTEGRATION_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-AC001-M06", category: "mission", title: "QO-AC001 Mission 6 · Local Storage and Operations", path: "missions/QO-AC001/LOCAL_STORAGE_OPERATIONS_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-AC001-M07", category: "mission", title: "QO-AC001 Mission 7 · Reliability, Security and UX", path: "missions/QO-AC001/RELIABILITY_SECURITY_UX_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-AC001-M08", category: "mission", title: "QO-AC001 Mission 8 · End-to-End Acceptance Matrix", path: "missions/QO-AC001/E2E_ACCEPTANCE_MATRIX.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "QO-AC001-M09", category: "mission", title: "QO-AC001 Mission 9 · Release Candidate", path: "missions/QO-AC001/RELEASE_CANDIDATE_REPORT.md", requireDeclaredStatus: true }),
  Object.freeze({ id: "ac001-campaign-plan", category: "project", title: "QO-AC001 Campaign Plan", path: "missions/QO-AC001/CAMPAIGN_PLAN.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "ac001-progress", category: "project", title: "QO-AC001 Campaign Progress", path: "missions/QO-AC001/PROGRESS.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "ac001-feature-matrix", category: "project", title: "QO-AC001 Feature Completion Matrix", path: "missions/QO-AC001/FEATURE_COMPLETION_MATRIX.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "ac001-source-authorization", category: "project", title: "QO-AC001 Source Authorization Matrix", path: "missions/QO-AC001/SOURCE_AUTHORIZATION_MATRIX.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "ac001-security-review", category: "project", title: "QO-AC001 Security Review", path: "missions/QO-AC001/SECURITY_REVIEW.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "ac001-resource-reliability", category: "project", title: "QO-AC001 Resource and Reliability Report", path: "missions/QO-AC001/RESOURCE_RELIABILITY_REPORT.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "ac001-owner-handoff", category: "project", title: "QO-AC001 Owner Handoff", path: "missions/QO-AC001/OWNER_HANDOFF.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "ac001-data-catalog", category: "project", title: "QO-AC001 Data Catalog Report", path: "missions/QO-AC001/DATA_CATALOG_REPORT.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "ac001-market-analytics", category: "project", title: "QO-AC001 Market Analytics Report", path: "missions/QO-AC001/MARKET_ANALYTICS_REPORT.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "ac001-research-lab", category: "project", title: "QO-AC001 Research Lab Verification", path: "missions/QO-AC001/RESEARCH_LAB_VERIFICATION.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "ac001-research-lab-backup-contract", category: "project", title: "Research Lab Backup Contract v1", path: "docs/contracts/RESEARCH_LAB_BACKUP_V1.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "ac001-engine-evidence-request", category: "project", title: "QO-AC001 Engine Evidence Integration Request", path: "missions/QO-AC001/ENGINE_EVIDENCE_INTEGRATION_REQUEST.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "local-journal-notes-v1", category: "project", title: "Local Journal Notes Contract v1", path: "docs/contracts/LOCAL_JOURNAL_NOTES_V1.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "m070-core-acceptance", category: "project", title: "QO-M070 Core Acceptance", path: "missions/QO-M070/MONITORING_CORE_ACCEPTANCE.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "m070-ux-ui", category: "project", title: "QO-M070 UX/UI Verification", path: "missions/QO-M070/UX_UI_VERIFICATION.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "m070-performance", category: "project", title: "QO-M070 Performance Benchmark", path: "missions/QO-M070/PERFORMANCE_BENCHMARK.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "m070-security", category: "project", title: "QO-M070 Security & Reliability Review", path: "missions/QO-M070/SECURITY_RELIABILITY_REVIEW.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "m070-local-run", category: "project", title: "QO-M070 Local Run Guide", path: "missions/QO-M070/LOCAL_RUN_GUIDE.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "m060-source-eligibility", category: "project", title: "QO-M060 Source Eligibility Matrix", path: "missions/QO-M060/SOURCE_ELIGIBILITY_MATRIX.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "m060-replay-validation", category: "project", title: "QO-M060 Replay Validation Report", path: "missions/QO-M060/REPLAY_VALIDATION_REPORT.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "project-status", category: "project", title: "Current Project Status", path: "docs/PROJECT_STATUS.md", requireDeclaredStatus: false }),
  Object.freeze({ id: "integration-matrix", category: "project", title: "Integration Matrix", path: "docs/INTEGRATION_MATRIX.md", requireDeclaredStatus: false }),
]);

/** @type {Map<string, ReportDocument>} */
const REPORT_BY_ID = new Map(REPORT_DOCUMENTS.map((report) => [report.id, report]));
const INDEX_KEYS = ["schema_version", "checked_at_utc", "reports"];
const REPORT_KEYS = [
  "id",
  "category",
  "title",
  "path",
  "availability",
  "source_validation_status",
  "declared_status",
  "source_sha256",
  "byte_length",
  "source_timestamp_utc",
  "downloadable",
  "reason_code",
];

export class ReportingContractError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "ReportingContractError";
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

/** @param {unknown} value @returns {ReportIndex} */
export function validateReportIndex(value) {
  if (!isPlainRecord(value) || !hasExactKeys(value, INDEX_KEYS)
    || value.schema_version !== REPORT_INDEX_SCHEMA
    || !isCanonicalMonitorUtc(value.checked_at_utc)
    || !Array.isArray(value.reports)
    || value.reports.length !== REPORT_DOCUMENTS.length) {
    throw new ReportingContractError("REPORT_INDEX_INVALID");
  }

  const seen = new Set();
  for (const [index, report] of value.reports.entries()) {
    const expected = REPORT_DOCUMENTS[index];
    if (!isPlainRecord(report) || !hasExactKeys(report, REPORT_KEYS)
      || report.id !== expected.id
      || report.category !== expected.category
      || report.title !== expected.title
      || report.path !== expected.path
      || seen.has(report.id)
      || typeof report.availability !== "string" || !REPORT_AVAILABILITY.has(report.availability)
      || typeof report.source_validation_status !== "string" || !SOURCE_VALIDATION.has(report.source_validation_status)
      || !(report.declared_status === null || (typeof report.declared_status === "string" && DECLARED_MISSION_STATUS.has(report.declared_status)))
      || !(report.source_sha256 === null || (typeof report.source_sha256 === "string" && /^[0-9a-f]{64}$/.test(report.source_sha256)))
      || !(report.byte_length === null || (typeof report.byte_length === "number" && Number.isInteger(report.byte_length) && report.byte_length > 0 && report.byte_length <= 512 * 1024))
      || report.source_timestamp_utc !== null
      || typeof report.downloadable !== "boolean"
      || !(report.reason_code === null || (typeof report.reason_code === "string" && REPORT_REASON_CODES.has(report.reason_code)))) {
      throw new ReportingContractError("REPORT_RECORD_INVALID");
    }
    if (report.availability === "AVAILABLE") {
      if (report.source_validation_status !== "VERIFIED"
        || report.source_sha256 === null
        || report.byte_length === null
        || !report.downloadable
        || report.reason_code !== null
        || (expected.requireDeclaredStatus && report.declared_status === null)
        || (!expected.requireDeclaredStatus && report.declared_status !== null)) {
        throw new ReportingContractError("REPORT_RECORD_INVALID");
      }
    } else if (report.source_validation_status !== report.availability
      || report.declared_status !== null
      || report.source_sha256 !== null
      || report.byte_length !== null
      || report.downloadable
      || report.reason_code === null) {
      throw new ReportingContractError("REPORT_RECORD_INVALID");
    }
    seen.add(report.id);
  }

  return /** @type {ReportIndex} */ (value);
}

/** @param {string} id */
export function getReportDocument(id) {
  return REPORT_BY_ID.get(id) ?? null;
}

export const REPORTING_CONTRACT = Object.freeze({
  schemaVersion: REPORT_INDEX_SCHEMA,
  documentIds: Object.freeze(REPORT_DOCUMENTS.map(({ id }) => id)),
  maxBytes: 512 * 1024,
});
