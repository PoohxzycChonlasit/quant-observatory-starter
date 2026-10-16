"use client";

import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import type { MissionCenterReadState } from "@/components/mission-center";
import type { ReportIndexReadState } from "@/components/research-workspaces";
import { validateGlobalMonitorResponse } from "@/lib/global-monitor-contract.js";
import { formatDisplayTimestamp } from "@/lib/time-display.js";
import { createDiagnosticReportMarkdown, deriveAlerts, deriveIncidents, explainIncident } from "@/lib/diagnostics-model.js";
import {
  ACK_STORAGE_UNAVAILABLE,
  createAcknowledgement,
  getAcknowledgementServerSnapshot,
  getAcknowledgementSnapshot,
  parseAcknowledgements,
  notifyAcknowledgementChanges,
  subscribeAcknowledgementChanges,
  writeAcknowledgements,
} from "@/lib/incident-ack-store.js";

type GlobalMonitorResponse = ReturnType<typeof validateGlobalMonitorResponse>;
type MonitorReadState =
  | { status: "loading" }
  | { status: "ready"; response: GlobalMonitorResponse }
  | { status: "error"; observedAtUtc: string };
type ProjectFilter = "all" | "futures" | "polymarket" | "ov1";
type Tab = "incidents" | "alerts";

function StatusTag({ status, children }: { status: string; children?: ReactNode }) {
  const tone = status === "VERIFIED" || status === "AVAILABLE" || status === "PASS"
    ? "verified"
    : status === "BLOCKED" || status === "STALE" || status === "PARTIAL"
      ? "blocked"
      : status === "ERROR" || status === "FAIL"
        ? "error"
        : status === "UNKNOWN"
          ? "unknown"
          : "muted";
  return <span className={`status-label status-${tone}`}>{children ?? status}</span>;
}

function displayTime(value: string | null, timeZone: string) {
  return formatDisplayTimestamp(value, timeZone);
}

function availableReport(reports: ReportIndexReadState, reportId: string | null) {
  if (reports.status !== "ready" || !reportId) return null;
  return reports.index.reports.find((report) => report.id === reportId) ?? null;
}

export default function IncidentCenter({
  monitor,
  reports,
  missions,
  projectFilter,
  searchQuery,
  displayTimeZone,
  onRetryMonitor,
  onRetryReports,
  onRetryMissions,
}: {
  monitor: MonitorReadState;
  reports: ReportIndexReadState;
  missions: MissionCenterReadState;
  projectFilter: ProjectFilter;
  searchQuery: string;
  displayTimeZone: string;
  onRetryMonitor: () => void;
  onRetryReports: () => void;
  onRetryMissions: () => void;
}) {
  const [tab, setTab] = useState<Tab>("incidents");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState("all");
  const [ackFilter, setAckFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const acknowledgementSnapshot = useSyncExternalStore(
    subscribeAcknowledgementChanges,
    getAcknowledgementSnapshot,
    getAcknowledgementServerSnapshot,
  );
  const storedAcknowledgements = useMemo(() => parseAcknowledgements(acknowledgementSnapshot), [acknowledgementSnapshot]);
  const [volatileAcknowledgements, setVolatileAcknowledgements] = useState<Record<string, string>>({});
  const acknowledgements = useMemo(() => ({ ...storedAcknowledgements, ...volatileAcknowledgements }), [storedAcknowledgements, volatileAcknowledgements]);
  const [storageMessage, setStorageMessage] = useState<string | null>(null);
  const incidents = useMemo(() => deriveIncidents({ monitor, reports, missions }), [monitor, reports, missions]);
  const alerts = useMemo(() => deriveAlerts(incidents, acknowledgements), [incidents, acknowledgements]);
  const inputsSettled = [monitor.status, reports.status, missions.status].every((status) => status === "ready" || status === "error");
  const query = searchQuery.trim().toLocaleLowerCase();

  function matchesFilters(record: { id: string; project_id: string | null; severity: string; reason_code: string; source: string; report_id: string | null }, acknowledgedAt: string | null) {
    const matchesProject = projectFilter === "all" || record.project_id === null || record.project_id === projectFilter;
    const matchesSeverity = severityFilter === "all" || record.severity === severityFilter;
    const matchesAck = ackFilter === "all" || (ackFilter === "acknowledged" ? Boolean(acknowledgedAt) : !acknowledgedAt);
    const sourceGroup = record.source.startsWith("Global Monitor") ? "global-monitor"
      : record.source.includes("report") ? "reports"
        : record.source.includes("mission") ? "missions" : "other";
    const matchesSource = sourceFilter === "all" || sourceGroup === sourceFilter;
    const text = [record.id, record.reason_code, record.source, record.project_id, record.report_id].filter(Boolean).join(" ").toLocaleLowerCase();
    return matchesProject && matchesSeverity && matchesAck && matchesSource && (!query || text.includes(query));
  }
  const visibleIncidents = incidents.filter((incident) => matchesFilters(incident, acknowledgements[incident.id] ?? null));
  const visibleAlerts = alerts.filter((alert) => matchesFilters(alert, alert.acknowledged_at_utc));
  const visibleCount = tab === "incidents" ? visibleIncidents.length : visibleAlerts.length;
  const totalCount = tab === "incidents" ? incidents.length : alerts.length;
  const selectedVisibleId = tab === "incidents"
    ? visibleIncidents.find((incident) => incident.id === selectedId)?.id ?? visibleIncidents[0]?.id ?? null
    : visibleAlerts.find((alert) => alert.id === selectedId)?.id ?? visibleAlerts[0]?.id ?? null;
  const selectedIncident = selectedVisibleId ? incidents.find((incident) => incident.id === selectedVisibleId) ?? null : null;
  const selectedAlert = selectedVisibleId ? alerts.find((alert) => alert.id === selectedVisibleId) ?? null : null;
  const explanation = selectedIncident ? explainIncident(selectedIncident) : null;
  const report = availableReport(reports, selectedIncident?.report_id ?? null);
  const selectedAckAt = selectedVisibleId ? acknowledgements[selectedVisibleId] ?? null : null;

  function acknowledge(id: string) {
    const acknowledgedAt = new Date().toISOString();
    const record = createAcknowledgement(id, acknowledgedAt);
    if (!record) return;
    const next = { ...acknowledgements, ...record };
    let saved = false;
    try {
      saved = writeAcknowledgements(window.localStorage, next);
    } catch {
      saved = false;
    }
    if (saved) notifyAcknowledgementChanges();
    else setVolatileAcknowledgements((current) => ({ ...current, ...record }));
    setStorageMessage(saved
      ? "Acknowledgment saved in this browser only. The source condition remains open until the observation changes."
      : "Acknowledgment is visible in this page only because local storage is unavailable. The source condition remains unchanged.");
  }

  function downloadDiagnosticReport() {
    const generatedAtUtc = new Date().toISOString();
    const content = createDiagnosticReportMarkdown({
      generatedAtUtc,
      incidents,
      monitor,
      reports,
      missions,
    });
    const url = URL.createObjectURL(new Blob([content], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `quant-observatory-diagnostic-${generatedAtUtc.replace(/[:.]/g, "-")}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="incident-center" aria-label="Incident and alert center">
      <div className="incident-source-strip" role="status" aria-live="polite">
        <div><span>GLOBAL MONITOR</span><StatusTag status={monitor.status === "ready" ? "AVAILABLE" : monitor.status === "error" ? "ERROR" : "UNKNOWN"}>{monitor.status === "ready" ? "OBSERVED" : monitor.status === "error" ? "REQUEST ERROR" : "CHECKING"}</StatusTag>{monitor.status === "ready" && <time>{displayTime(monitor.response.checked_at_utc, displayTimeZone)}</time>}{monitor.status === "error" && <time>{displayTime(monitor.observedAtUtc, displayTimeZone)} · APP OBSERVATION</time>}</div>
        <div><span>REPORT INDEX</span><StatusTag status={reports.status === "ready" ? "AVAILABLE" : reports.status === "error" ? "ERROR" : "UNKNOWN"}>{reports.status === "ready" ? "OBSERVED" : reports.status === "error" ? "READ ERROR" : "CHECKING"}</StatusTag>{reports.status === "ready" && <time>{displayTime(reports.index.checked_at_utc, displayTimeZone)}</time>}{reports.status === "error" && <time>{displayTime(reports.observedAtUtc ?? null, displayTimeZone)} · APP OBSERVATION</time>}</div>
        <div><span>MISSION METADATA</span><StatusTag status={missions.status === "ready" ? "AVAILABLE" : missions.status === "error" ? "ERROR" : "UNKNOWN"}>{missions.status === "ready" ? "OBSERVED" : missions.status === "error" ? "READ ERROR" : "CHECKING"}</StatusTag>{missions.status === "ready" && <time>{displayTime(missions.snapshot.checked_at_utc, displayTimeZone)}</time>}{missions.status === "error" && <time>{displayTime(missions.observedAtUtc, displayTimeZone)} · APP OBSERVATION</time>}</div>
      </div>

      <div className="incident-toolbar">
        <div className="segmented-control" role="group" aria-label="Incident workspace view">
          <button type="button" aria-pressed={tab === "incidents"} className={tab === "incidents" ? "active" : ""} onClick={() => setTab("incidents")}>Incidents <span>{inputsSettled ? incidents.length : "?"}</span></button>
          <button type="button" aria-pressed={tab === "alerts"} className={tab === "alerts" ? "active" : ""} onClick={() => setTab("alerts")}>Local alerts <span>{inputsSettled ? alerts.length : "?"}</span></button>
        </div>
        <div className="incident-filter-row">
          <label><span>SEVERITY</span><select aria-label="Filter incidents by severity" value={severityFilter} onChange={(event) => setSeverityFilter(event.target.value)}><option value="all">All</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option></select></label>
          <label><span>SOURCE</span><select aria-label="Filter incidents by source" value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)}><option value="all">All sources</option><option value="global-monitor">Global Monitor</option><option value="reports">Report index</option><option value="missions">Mission metadata</option><option value="other">Other local</option></select></label>
          <label><span>ACKNOWLEDGMENT</span><select aria-label="Filter incidents by acknowledgment" value={ackFilter} onChange={(event) => setAckFilter(event.target.value)}><option value="all">All</option><option value="open">Unacknowledged</option><option value="acknowledged">Acknowledged</option></select></label>
          <button type="button" className="text-button incident-export" onClick={downloadDiagnosticReport}>⇩ Diagnostic report</button>
        </div>
      </div>

      <p className="incident-policy-note">Rules use validated Observatory observations. UNKNOWN is not an incident; missing source time is not STALE. Acknowledgment is local metadata and does not resolve a condition. First/last historical observation times are UNKNOWN because incident history is not persisted.</p>

      <div className="incident-layout">
        <article className="panel incident-list-panel">
          <div className="panel-heading"><div><p className="eyebrow">{tab === "incidents" ? "OBSERVED CONDITIONS" : "DETERMINISTIC LOCAL RULES"}</p><h2>{tab === "incidents" ? "Incident list" : "Alert rules"}</h2></div><span className="source-stamp">{inputsSettled ? `${visibleCount} / ${totalCount}` : "OBSERVATIONS PENDING"}</span></div>
          {tab === "incidents" ? (
            <div className="incident-list">
              {visibleIncidents.map((incident) => (
                <button type="button" key={incident.id} className={`incident-card ${selectedVisibleId === incident.id ? "selected" : ""}`} aria-pressed={selectedVisibleId === incident.id} onClick={() => setSelectedId(incident.id)}>
                  <span className="incident-card-mark" aria-hidden="true">△</span>
                  <span className="incident-card-copy"><strong>{incident.project_name ?? "Observatory"} · {incident.reason_code}</strong><small>{incident.source}</small><span>{incident.summary}</span><small>OBSERVED · {displayTime(incident.observed_at_utc, displayTimeZone)}</small></span>
                  <span className="incident-card-status"><StatusTag status={incident.severity} /><StatusTag status={acknowledgements[incident.id] ? "RECORDED" : "UNKNOWN"}>{acknowledgements[incident.id] ? "ACKNOWLEDGED" : "OPEN"}</StatusTag></span>
                </button>
              ))}
            </div>
          ) : (
            <div className="incident-list">
              {visibleAlerts.map((alert) => (
                <button type="button" key={alert.id} className={`incident-card ${selectedVisibleId === alert.id ? "selected" : ""}`} aria-pressed={selectedVisibleId === alert.id} onClick={() => setSelectedId(alert.id)}>
                  <span className="incident-card-mark" aria-hidden="true">⌁</span>
                  <span className="incident-card-copy"><strong>{alert.rule_id}</strong><small>{alert.source} · {alert.project_id ?? "Observatory"}</small><span>{alert.reason_code} · condition {alert.condition_status}</span><small>DETECTED · {displayTime(alert.detected_at_utc, displayTimeZone)}</small></span>
                  <span className="incident-card-status"><StatusTag status={alert.severity} /><StatusTag status={alert.acknowledged_at_utc ? "RECORDED" : "UNKNOWN"}>{alert.acknowledged_at_utc ? "ACKNOWLEDGED" : "OPEN"}</StatusTag></span>
                </button>
              ))}
            </div>
          )}
          {visibleCount === 0 && (
            <div className="incident-empty" role="status" aria-live="polite">
              <span aria-hidden="true">{inputsSettled ? "∅" : "◌"}</span>
              <strong>{!inputsSettled ? "CHECKING APPROVED OBSERVATIONS" : (query || severityFilter !== "all" || ackFilter !== "all" || projectFilter !== "all") ? "NO MATCHING RECORDS" : "NO SUPPORTED INCIDENT CONDITION"}</strong>
              <p>{!inputsSettled ? "No healthy zero is shown while a source is still loading. Known request errors appear as Observatory incidents." : incidents.length === 0 ? "Available source and report states remain separate; UNKNOWN projects and missing timestamps are not converted into incidents." : "Change the search or filters to inspect the current evidence-backed records."}</p>
            </div>
          )}
          <div className="incident-retry-row">
            {monitor.status === "error" && <button type="button" className="text-button" onClick={onRetryMonitor}>Retry Global Monitor</button>}
            {reports.status === "error" && <button type="button" className="text-button" onClick={onRetryReports}>Retry report index</button>}
            {missions.status === "error" && <button type="button" className="text-button" onClick={onRetryMissions}>Retry mission metadata</button>}
          </div>
        </article>

        <aside className="panel incident-inspector-panel" aria-label="Selected incident diagnostic details">
          <div className="panel-heading"><div><p className="eyebrow">DIAGNOSTIC INSPECTOR</p><h2>{selectedIncident?.reason_code ?? selectedAlert?.reason_code ?? "Select an incident"}</h2></div>{selectedIncident && <StatusTag status={selectedIncident.condition_status} />}</div>
          {selectedIncident && explanation ? (
            <>
              <dl className="report-evidence-list incident-evidence-list">
                <div><dt>Severity</dt><dd>{selectedIncident.severity}</dd></div>
                <div><dt>Project</dt><dd>{selectedIncident.project_name ?? "Observatory-wide"}</dd></div>
                <div><dt>Source</dt><dd>{selectedIncident.source}</dd></div>
                <div><dt>Reason code</dt><dd><code>{selectedIncident.reason_code}</code></dd></div>
                <div><dt>Observed fact</dt><dd>{explanation.observed_fact}</dd></div>
                <div><dt>Supported interpretation</dt><dd>{explanation.supported_interpretation}</dd></div>
                <div><dt>Possible cause</dt><dd>{explanation.possible_cause}</dd></div>
                <div><dt>Recommended investigation</dt><dd>{explanation.recommended_investigation}</dd></div>
                <div><dt>Unverified hypothesis</dt><dd>{explanation.unverified_hypothesis}</dd></div>
                <div><dt>Source event time</dt><dd>{displayTime(selectedIncident.source_timestamp_utc, displayTimeZone)}</dd></div>
                {selectedIncident.repository && <div><dt>Repository reference</dt><dd><code>{selectedIncident.repository.source_id} · {selectedIncident.repository.branch} · {selectedIncident.repository.head}</code></dd></div>}
                {selectedIncident.evidence_refs.length > 0 ? selectedIncident.evidence_refs.map((evidence) => <div key={`${evidence.path}:${evidence.sha256}`}><dt>Evidence · {evidence.role}</dt><dd><code>{evidence.path}<br />SHA-256 {evidence.sha256}</code></dd></div>) : <div><dt>Evidence reference</dt><dd>{selectedIncident.evidence_path ? <code>{selectedIncident.evidence_path}</code> : "No verified source digest or path was supplied by the observation."}</dd></div>}
                {selectedIncident.report_id && <div><dt>Report reference</dt><dd><code>{selectedIncident.report_id} · {selectedIncident.evidence_sha256 ?? "SHA-256 UNKNOWN"}</code></dd></div>}
              </dl>
              {report?.downloadable && report.source_sha256
                ? <a className="report-download" href={`/api/reporting-workspace?download=${encodeURIComponent(report.id)}&sha256=${report.source_sha256}`}>⇩ <span>Open indexed report source</span><small>Download is bound to this displayed SHA-256</small></a>
                : selectedIncident.report_id && <p className="report-download-disabled">Report download unavailable · {report?.source_validation_status ?? (reports.status === "error" ? "ERROR" : "UNKNOWN")}.</p>}
              <div className="incident-ack-box">
                <strong>Investigation tracking</strong>
                <p>{selectedAckAt ? `Acknowledged locally at ${displayTime(selectedAckAt, displayTimeZone)}. The source condition remains ${selectedIncident.condition_status}.` : "OPEN · no local acknowledgment is recorded. Acknowledgment does not resolve the source condition."}</p>
                {tab === "alerts" && !selectedAckAt && <button type="button" className="text-button" onClick={() => acknowledge(selectedIncident.id)}>Acknowledge locally</button>}
                {(storageMessage || (acknowledgementSnapshot === ACK_STORAGE_UNAVAILABLE ? "Local acknowledgment storage is unavailable; source incidents remain unchanged." : null)) && <small role="status">{storageMessage ?? "Local acknowledgment storage is unavailable; source incidents remain unchanged."}</small>}
              </div>
            </>
          ) : selectedAlert ? (
            <dl className="report-evidence-list incident-evidence-list"><div><dt>Alert rule</dt><dd><code>{selectedAlert.rule_id}</code></dd></div><div><dt>Reason code</dt><dd>{selectedAlert.reason_code}</dd></div><div><dt>Detected</dt><dd>{displayTime(selectedAlert.detected_at_utc, displayTimeZone)}</dd></div><div><dt>Acknowledged</dt><dd>{displayTime(selectedAlert.acknowledged_at_utc, displayTimeZone)}</dd></div><div><dt>Condition</dt><dd>{selectedAlert.condition_status} · unchanged by acknowledgment</dd></div></dl>
          ) : <div className="report-list-empty"><strong>NO INCIDENT SELECTED</strong><p>Details remain UNKNOWN until a supported condition is observed.</p></div>}
        </aside>
      </div>

      <div className="incident-footer" role="status">
        <span>LOCAL RULES ONLY · NO EXTERNAL NOTIFICATIONS</span>
        <span>DATA SOURCE STATE · {inputsSettled ? "OBSERVED OR EXPLICIT ERROR" : "CHECKING / UNKNOWN"}</span>
        {reports.status === "error" && <button type="button" className="text-button" onClick={onRetryReports}>Retry report read</button>}
        {monitor.status === "error" && <button type="button" className="text-button" onClick={onRetryMonitor}>Retry source monitor</button>}
        {missions.status === "error" && <button type="button" className="text-button" onClick={onRetryMissions}>Retry mission metadata</button>}
      </div>
    </section>
  );
}
