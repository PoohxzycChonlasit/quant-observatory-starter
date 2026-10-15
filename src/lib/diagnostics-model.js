/** @type {Readonly<Record<string, string>>} */
const PROJECT_LABELS = Object.freeze({
  futures: "Futures",
  polymarket: "Polymarket",
  ov1: "OV1 Options",
});

const STATUS_REASON = Object.freeze({
  BLOCKED: "SOURCE_VALIDATION_BLOCKED",
  ERROR: "SOURCE_VALIDATION_ERROR",
  STALE: "SOURCE_FRESHNESS_VIOLATION",
});

const STATUS_SEVERITY = Object.freeze({
  BLOCKED: "HIGH",
  ERROR: "HIGH",
  STALE: "MEDIUM",
});

/** @typedef {{ role: string, path: string, sha256: string }} IncidentEvidenceReference */
/** @typedef {Object} Incident
 * @property {string} id
 * @property {string} reason_code
 * @property {string} severity
 * @property {string | null} project_id
 * @property {string | null} project_name
 * @property {string} source
 * @property {string} condition_status
 * @property {string | null} observed_at_utc
 * @property {string | null} source_timestamp_utc
 * @property {{ source_id: string, branch: string, head: string } | null} repository
 * @property {IncidentEvidenceReference[]} evidence_refs
 * @property {string | null} report_id
 * @property {string | null} evidence_path
 * @property {string | null} evidence_sha256
 * @property {string} summary
 * @property {false} acknowledgement_changes_condition
 */
/** @typedef {Object} Alert
 * @property {string} id
 * @property {string} rule_id
 * @property {string} severity
 * @property {string} source
 * @property {string | null} project_id
 * @property {string | null} detected_at_utc
 * @property {string} reason_code
 * @property {IncidentEvidenceReference[]} evidence_refs
 * @property {string | null} report_id
 * @property {string | null} acknowledged_at_utc
 * @property {string} condition_status
 */

/** @param {unknown} value */
function isTimestamp(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  try {
    return new Date(value).toISOString() === value;
  } catch {
    return false;
  }
}

/** @param {unknown} value */
function stableDigest(value) {
  const input = JSON.stringify(value);
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < input.length; index += 1) {
    const code = input.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193) >>> 0;
    second = Math.imul(second ^ code, 0x85ebca6b) >>> 0;
  }
  return `${first.toString(16).padStart(8, "0")}${second.toString(16).padStart(8, "0")}`;
}

/** @param {unknown} identity */
function incidentId(identity) {
  return `inc-${stableDigest(identity)}`;
}

/** @param {unknown} projectId @returns {string} */
function projectName(projectId) {
  return typeof projectId === "string" ? (PROJECT_LABELS[projectId] ?? projectId) : "Unknown project";
}

/**
 * @param {Record<string, any>} input
 * @returns {Incident}
 */
function createIncident(input) {
  const {
    reason_code,
    severity,
    project_id = null,
    project_name = null,
    source,
    condition_status,
    observed_at_utc = null,
    source_timestamp_utc = null,
    repository = null,
    evidence_refs = [],
    report_id = null,
    evidence_path = null,
    evidence_sha256 = null,
    summary,
  } = input;
  const normalizedRefs = [...evidence_refs]
    .map(({ role, path, sha256 }) => ({ role, path, sha256 }))
    .sort((left, right) => left.path.localeCompare(right.path));
  const identity = {
    reason_code,
    project_id,
    source,
    condition_status,
    repository: repository ? { source_id: repository.source_id, head: repository.head } : null,
    evidence_refs: normalizedRefs.map(({ path, sha256 }) => ({ path, sha256 })),
    report_id,
    evidence_path,
    evidence_sha256,
  };
  return {
    id: incidentId(identity),
    reason_code,
    severity,
    project_id,
    project_name,
    source,
    condition_status,
    observed_at_utc: isTimestamp(observed_at_utc) ? observed_at_utc : null,
    source_timestamp_utc: isTimestamp(source_timestamp_utc) ? source_timestamp_utc : null,
    repository,
    evidence_refs: normalizedRefs,
    report_id,
    evidence_path,
    evidence_sha256,
    summary,
    acknowledgement_changes_condition: false,
  };
}

/** @param {Record<string, any>} project @param {unknown} checkedAt */
function sourceIncident(project, checkedAt) {
  const status = project?.source_validation_status;
  const freshnessStatus = project?.status === "STALE" ? "STALE" : null;
  const condition = status === "BLOCKED" || status === "ERROR" ? status : freshnessStatus;
  if (!condition) return null;
  if (condition === "STALE" && !isTimestamp(project.source_timestamp_utc)) return null;

  const reasonCode = condition === "STALE"
    ? STATUS_REASON.STALE
    : (project.reason_code ?? (condition === "BLOCKED" ? STATUS_REASON.BLOCKED : STATUS_REASON.ERROR));
  return createIncident({
    reason_code: reasonCode,
    severity: condition === "STALE" ? STATUS_SEVERITY.STALE : "HIGH",
    project_id: project.project_id,
    project_name: projectName(project.project_id),
    source: `Global Monitor · ${project.repository?.source_id ?? project.project_id}`,
    condition_status: condition,
    observed_at_utc: checkedAt ?? project.observed_at_utc,
    source_timestamp_utc: project.source_timestamp_utc,
    repository: project.repository,
    evidence_refs: project.evidence_refs ?? [],
    summary: condition === "STALE"
      ? `${projectName(project.project_id)} was marked STALE by the source monitor using a real source timestamp.`
      : `${projectName(project.project_id)} source validation returned ${condition}; the adapter reason code is ${reasonCode}.`,
  });
}

/** @param {Record<string, any>} report @param {unknown} checkedAt */
function reportIncident(report, checkedAt) {
  const validation = report?.source_validation_status;
  if (validation !== "BLOCKED" && validation !== "ERROR") return null;
  const blocked = validation === "BLOCKED";
  return createIncident({
    reason_code: report.reason_code ?? (blocked ? "REPORT_INTEGRITY_BLOCKED" : "REPORT_READ_ERROR"),
    severity: blocked ? "MEDIUM" : "HIGH",
    source: "Observatory local report archive",
    condition_status: validation,
    observed_at_utc: checkedAt,
    report_id: report.id,
    evidence_path: report.path,
    evidence_sha256: report.source_sha256,
    summary: `The fixed local report record ${report.id} returned ${validation}; this does not establish an engine incident.`,
  });
}

/** @param {{ source: string, reason_code: string, observedAtUtc: unknown, summary: string }} input */
function requestFailureIncident({ source, reason_code, observedAtUtc, summary }) {
  return createIncident({
    reason_code,
    severity: "HIGH",
    source,
    condition_status: "ERROR",
    observed_at_utc: observedAtUtc,
    summary,
  });
}

/**
 * Derive only incidents supported by a validated monitor/report observation or an observed API failure.
 * @param {{ monitor: any, reports: any, missions?: any, observedAtUtc?: string | null }} input
 * @returns {Incident[]}
 */
export function deriveIncidents({ monitor, reports, missions, observedAtUtc = null }) {
  const incidents = [];
  if (monitor?.status === "ready" && Array.isArray(monitor.response?.projects)) {
    for (const project of monitor.response.projects) {
      const incident = sourceIncident(project, monitor.response.checked_at_utc);
      if (incident) incidents.push(incident);
    }
  } else if (monitor?.status === "error") {
    incidents.push(requestFailureIncident({
      source: "Global Monitor API",
      reason_code: "GLOBAL_MONITOR_READ_ERROR",
      observedAtUtc: monitor.observedAtUtc ?? observedAtUtc,
      summary: "The Observatory could not read a valid Global Monitor response. Per-project source state remains UNKNOWN.",
    }));
  }

  if (reports?.status === "ready" && Array.isArray(reports.index?.reports)) {
    for (const report of reports.index.reports) {
      const incident = reportIncident(report, reports.index.checked_at_utc);
      if (incident) incidents.push(incident);
    }
  } else if (reports?.status === "error") {
    incidents.push(requestFailureIncident({
      source: "Observatory report index",
      reason_code: "REPORT_INDEX_READ_ERROR",
      observedAtUtc: reports.observedAtUtc ?? observedAtUtc,
      summary: "The fixed local report index could not be read. Report and engine status remain UNKNOWN.",
    }));
  }

  if (missions?.status === "error") {
    incidents.push(requestFailureIncident({
      source: "Observatory mission metadata",
      reason_code: "MISSION_METADATA_READ_ERROR",
      observedAtUtc: missions.observedAtUtc ?? observedAtUtc,
      summary: "The local mission metadata endpoint could not provide a validated snapshot. No agent execution is inferred.",
    }));
  }

  const deduplicated = new Map();
  for (const incident of incidents) deduplicated.set(incident.id, incident);
  /** @type {Record<string, number>} */
  const severityRank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  return [...deduplicated.values()].sort((left, right) => {
    return severityRank[left.severity] - severityRank[right.severity]
      || left.id.localeCompare(right.id);
  });
}

/** @param {Incident[]} incidents @param {Record<string, string>} acknowledgements @returns {Alert[]} */
export function deriveAlerts(incidents, acknowledgements = {}) {
  return incidents.map((incident) => ({
    id: incident.id,
    rule_id: `incident.${incident.reason_code.toLocaleLowerCase("en-US")}.v1`,
    severity: incident.severity,
    source: incident.source,
    project_id: incident.project_id,
    detected_at_utc: incident.observed_at_utc,
    reason_code: incident.reason_code,
    evidence_refs: incident.evidence_refs,
    report_id: incident.report_id,
    acknowledged_at_utc: isTimestamp(acknowledgements[incident.id]) ? acknowledgements[incident.id] : null,
    condition_status: incident.condition_status,
  }));
}

/**
 * @param {Incident} incident
 * @returns {{ observed_fact: string, supported_interpretation: string, possible_cause: string, recommended_investigation: string, unverified_hypothesis: string }}
 */
export function explainIncident(incident) {
  const observedAt = incident.observed_at_utc ?? "UNKNOWN";
  const sourceTime = incident.source_timestamp_utc ?? "UNKNOWN";
  const blockedOrError = incident.condition_status === "BLOCKED" || incident.condition_status === "ERROR";
  return {
    observed_fact: `${incident.summary} Observatory observation time: ${observedAt}. Source event time: ${sourceTime}.`,
    supported_interpretation: blockedOrError
      ? "The Observatory could not validate or read the referenced record for this observation. This does not establish that a trading engine is unhealthy."
      : "The approved monitor marked the record stale using its configured rule and a genuine source timestamp.",
    possible_cause: "UNKNOWN — the approved observation does not establish a root cause.",
    recommended_investigation: incident.evidence_refs.length > 0
      ? "Review the listed source revision, evidence path, digest, and adapter reason code."
      : incident.report_id
        ? "Review the fixed local report path and reason code in the Reports workspace."
        : "Retry the read-only Observatory request, then inspect its bounded response and local logs if the error persists.",
    unverified_hypothesis: "UNKNOWN",
  };
}

/** @param {{ generatedAtUtc: string, incidents: Incident[], monitor: any, reports: any, missions: any }} input */
export function createDiagnosticReportMarkdown({ generatedAtUtc, incidents, monitor, reports, missions }) {
  const lines = [
    "# Quant Observatory diagnostic snapshot",
    "",
    `Generated at (Observatory report time): ${isTimestamp(generatedAtUtc) ? generatedAtUtc : "UNKNOWN"}`,
    "This generated document is a point-in-time local view. It does not create source event times or independently verify mission report claims.",
    "",
    "## Observed incidents",
    "",
  ];
  if (incidents.length === 0) lines.push("No supported incident conditions were present in the validated observations available to this snapshot. UNKNOWN data is not counted as an incident.", "");
  for (const incident of incidents) {
    const explanation = explainIncident(incident);
    lines.push(
      `### ${incident.id} · ${incident.severity} · ${incident.reason_code}`,
      "",
      `- Source: ${incident.source}`,
      `- Project: ${incident.project_name ?? incident.project_id ?? "Observatory"}`,
      `- Condition: ${incident.condition_status}`,
      `- Observatory observation: ${incident.observed_at_utc ?? "UNKNOWN"}`,
      `- Source event time: ${incident.source_timestamp_utc ?? "UNKNOWN"}`,
      `- Observed fact: ${explanation.observed_fact}`,
      `- Supported interpretation: ${explanation.supported_interpretation}`,
      `- Possible cause: ${explanation.possible_cause}`,
      `- Recommended investigation: ${explanation.recommended_investigation}`,
      `- Unverified hypothesis: ${explanation.unverified_hypothesis}`,
    );
    if (incident.repository) lines.push(`- Repository evidence: ${incident.repository.source_id} / ${incident.repository.branch} / ${incident.repository.head}`);
    for (const evidence of incident.evidence_refs) lines.push(`- Evidence: ${evidence.path} · ${evidence.role} · SHA-256 ${evidence.sha256}`);
    if (incident.report_id) lines.push(`- Local report reference: ${incident.report_id} · ${incident.evidence_path ?? "path UNKNOWN"} · SHA-256 ${incident.evidence_sha256 ?? "UNKNOWN"}`);
    lines.push("");
  }

  lines.push("## Global Monitor observations", "");
  if (monitor?.status !== "ready") {
    lines.push("Global Monitor state: UNKNOWN (request did not produce a validated response).", "");
  } else {
    lines.push(`Observatory check time: ${monitor.response.checked_at_utc ?? "UNKNOWN"}`, "");
    for (const project of monitor.response.projects) {
      lines.push(`- ${projectName(project.project_id)}: overall ${project.status}; source validation ${project.source_validation_status}; workflow ${project.workflow_state}; research ${project.research_status}; freshness ${project.freshness_status}; runtime ${project.runtime_status}; source time ${project.source_timestamp_utc ?? "UNKNOWN"}; reason ${project.reason_code ?? "NONE"}.`);
      for (const evidence of project.evidence_refs) lines.push(`  - ${evidence.path} · ${evidence.role} · SHA-256 ${evidence.sha256}`);
    }
    lines.push("");
  }

  lines.push("## Local report index", "");
  if (reports?.status !== "ready") {
    lines.push("Report index: UNKNOWN (request did not produce a validated index).", "");
  } else {
    lines.push(`Observatory index check time: ${reports.index.checked_at_utc}`, "");
    for (const report of reports.index.reports) {
      lines.push(`- ${report.id}: availability ${report.availability}; file integrity ${report.source_validation_status}; report-declared status ${report.declared_status ?? "UNKNOWN"}; SHA-256 ${report.source_sha256 ?? "UNKNOWN"}; source time ${report.source_timestamp_utc ?? "UNKNOWN"}.`);
    }
    lines.push("A report-declared PASS is a document claim, not independent completion proof.", "");
  }

  lines.push("## Mission metadata", "");
  if (missions?.status !== "ready") {
    lines.push("Mission metadata: UNKNOWN. No live agent execution or engine runtime is inferred. Exact token/cost/resource instrumentation is UNKNOWN.", "");
  } else {
    lines.push(`Campaign: ${missions.snapshot.campaign.campaign_id}; authorization is receipt metadata only.`, "");
    for (const mission of missions.snapshot.missions) {
      lines.push(`- ${mission.mission_id}: ${mission.state} (${mission.state_source}); authorization ${mission.authorization_status}; campaign ${mission.authorization_campaign_id ?? "UNKNOWN"}; start ${mission.started_at_utc ?? "UNKNOWN"}; finish ${mission.completed_at_utc ?? "UNKNOWN"}; checkpoint ${mission.last_checkpoint_at_utc ?? "UNKNOWN"}; mission metadata SHA-256 ${mission.metadata_sha256 ?? "UNKNOWN"}.`);
    }
    lines.push("Mission state is local management metadata, not evidence of live agent or trading-engine activity. Exact token/cost/resource instrumentation is UNKNOWN.", "");
  }
  lines.push("## Safety and limitations", "", "- No order, collector, source-engine mutation, market event, or trading outcome is created by this report.", "- Acknowledging an alert records local UI metadata only and does not resolve or alter its source condition.", "- Missing source timestamps, missing runtime feeds, and unsupported source identity remain UNKNOWN.", "");
  return lines.join("\n");
}
