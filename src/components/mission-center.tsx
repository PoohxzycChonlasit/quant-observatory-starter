"use client";

import { useMemo, useState } from "react";
import type { ReportIndexReadState } from "@/components/research-workspaces";
import { validateMissionCenterSnapshot } from "@/lib/mission-center-contract.js";
import { formatDisplayTimestamp } from "@/lib/time-display.js";

type MissionSnapshot = ReturnType<typeof validateMissionCenterSnapshot>;
const EMPTY_MISSIONS: MissionSnapshot["missions"] = [];
export type MissionCenterReadState =
  | { status: "idle" | "loading" }
  | { status: "error"; observedAtUtc: string }
  | { status: "ready"; snapshot: MissionSnapshot };

function missionTone(status: string) {
  if (status === "PASS" || status === "AVAILABLE" || status === "RECORDED" || status === "VERIFIED") return "verified";
  if (status === "BLOCKED" || status === "PARTIAL" || status === "STALE" || status === "OUT_OF_SCOPE") return "blocked";
  if (status === "FAIL" || status === "ERROR") return "error";
  if (status === "UNKNOWN") return "unknown";
  return "muted";
}

function StatusTag({ status, label }: { status: string; label?: string }) {
  return <span className={`status-label status-${missionTone(status)}`}>{label ?? status}</span>;
}

function displayTime(value: string | null, timeZone: string) {
  return formatDisplayTimestamp(value, timeZone);
}

export default function MissionCenter({
  state,
  reports,
  searchQuery,
  displayTimeZone,
  onRetry,
  onRetryReports,
}: {
  state: MissionCenterReadState;
  reports: ReportIndexReadState;
  searchQuery: string;
  displayTimeZone: string;
  onRetry: () => void;
  onRetryReports: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const missions = state.status === "ready" ? state.snapshot.missions : EMPTY_MISSIONS;
  const query = searchQuery.trim().toLocaleLowerCase();
  const filtered = useMemo(() => missions.filter((mission) => !query
    || [mission.mission_id, mission.title, mission.state, mission.authorization_campaign_id, mission.last_checkpoint_note]
      .filter(Boolean).join(" ").toLocaleLowerCase().includes(query)), [missions, query]);
  const preferredMissionId = state.status === "ready" && state.snapshot.campaign.campaign_id === "QO-CORE-ACCEPTANCE-001"
    ? "QO-M070"
    : state.status === "ready" && state.snapshot.campaign.campaign_id === "QO-FULL-WEB-COMPLETION-001" ? "QO-FW001" : "QO-M050";
  const selected = filtered.find((mission) => mission.mission_id === selectedId)
    ?? filtered.find((mission) => mission.mission_id === preferredMissionId)
    ?? filtered[0]
    ?? null;
  const report = state.status === "ready" && reports.status === "ready"
    ? reports.index.reports.find((record) => record.id === selected?.report_id) ?? null
    : null;
  const campaignProgress = reports.status === "ready" ? reports.index.reports.find((record) => record.id === "ac001-progress") ?? null : null;
  const campaignCheckpoint = reports.status === "ready" ? reports.index.reports.find((record) => record.id === "QO-AC001-M05") ?? null : null;
  const dependencyRows = state.status === "ready" && selected
    ? selected.dependencies.map((id) => ({ id, mission: state.snapshot.missions.find((item) => item.mission_id === id) ?? null }))
    : [];

  return (
    <section className="mission-center" aria-label="AI mission center">
      {state.status === "ready" ? (
        <>
          <div className="mission-center-banner" role="status">
            <div><p className="eyebrow">SELECTED CAMPAIGN / LOCAL MANAGEMENT METADATA</p><strong>{state.snapshot.campaign.campaign_id}</strong><span>Manifest declares PLANNED and does not grant authority. Mission tracker receipts and attached owner task instructions are displayed separately.</span></div>
            <dl><div><dt>Mission scope</dt><dd>{state.snapshot.campaign.mission_ids.join(", ")}</dd></div><div><dt>Mission state file</dt><dd>{state.snapshot.runtime_state.availability}</dd></div><div><dt>Pause flag</dt><dd>{state.snapshot.runtime_state.paused === null ? "UNKNOWN" : state.snapshot.runtime_state.paused ? "PAUSED" : "NOT PAUSED"}</dd></div></dl>
          </div>

          <article className="panel campaign-evidence-panel" aria-label="QO-AC001 campaign evidence">
            <div className="panel-heading"><div><p className="eyebrow">LOCAL CAMPAIGN CHECKPOINT / REPORT EVIDENCE</p><h2>QO-AUTONOMOUS-COMPLETION-001</h2></div><StatusTag status={reports.status === "ready" ? campaignProgress?.availability ?? "UNKNOWN" : reports.status === "error" ? "ERROR" : "UNKNOWN"} label={reports.status === "ready" ? campaignProgress?.availability ?? "UNKNOWN" : reports.status === "error" ? "ERROR" : "CHECKING"} /></div>
            {reports.status === "ready" ? (
              <>
                <p className="report-note">The fixed progress document and Mission 5 report are Observatory-local evidence. File hashes verify captured bytes; report status is self-declared and does not establish agent execution, engine runtime, or trading outcomes.</p>
                <div className="campaign-evidence-links">
                  {campaignProgress?.downloadable && campaignProgress.source_sha256
                    ? <a className="report-download" href={`/api/reporting-workspace?download=${encodeURIComponent(campaignProgress.id)}&sha256=${campaignProgress.source_sha256}`}>⇩ <span>Open campaign progress document</span><small>Fixed local file · SHA-256 bound</small></a>
                    : <p className="report-download-disabled">Campaign progress evidence · {campaignProgress?.availability ?? "UNKNOWN"}</p>}
                  {campaignCheckpoint?.downloadable && campaignCheckpoint.source_sha256
                    ? <a className="report-download" href={`/api/reporting-workspace?download=${encodeURIComponent(campaignCheckpoint.id)}&sha256=${campaignCheckpoint.source_sha256}`}>⇩ <span>Open Mission 5 integration report</span><small>Report declares {campaignCheckpoint.declared_status ?? "UNKNOWN"} · SHA-256 bound</small></a>
                    : <p className="report-download-disabled">Mission 5 integration report · {campaignCheckpoint?.availability ?? "UNKNOWN"}</p>}
                </div>
              </>
            ) : reports.status === "error" ? <p className="report-note" role="alert">Campaign report metadata is ERROR; file and mission state remain UNKNOWN. <button type="button" className="text-button" onClick={onRetryReports}>Retry report index</button></p>
              : <p className="report-note" role="status">Reading the fixed local campaign report paths. Mission execution and source-engine state are not inferred.</p>}
          </article>

          <div className="mission-center-layout">
            <article className="panel mission-list-panel">
              <div className="panel-heading"><div><p className="eyebrow">MISSION TIMELINE / QO-M000—QO-M070 · QO-FW001</p><h2>Recorded progress</h2></div><span className="source-stamp">{filtered.length} / {missions.length} RECORDS</span></div>
              <div className="mission-center-list">
                {filtered.map((mission) => {
                  const missionReport = reports.status === "ready" ? reports.index.reports.find((item) => item.id === mission.report_id) : null;
                  return (
                    <button type="button" className={`mission-center-row ${selected?.mission_id === mission.mission_id ? "selected" : ""}`} key={mission.mission_id} aria-pressed={selected?.mission_id === mission.mission_id} onClick={() => setSelectedId(mission.mission_id)}>
                      <span className="mission-code">{mission.mission_id}</span>
                      <span className="mission-center-copy"><strong>{mission.title}</strong><small>{mission.state_source === "MISSIONCTL_RUNTIME" ? "MISSIONCTL METADATA" : mission.state_source === "MISSION_REPORT_DECLARATION" ? "MISSION REPORT DECLARATION" : "MISSION DEFINITION DEFAULT"} · AUTH {mission.authorization_status} · REPORT {missionReport?.declared_status ?? "UNKNOWN"}</small></span>
                      <StatusTag status={mission.state} />
                    </button>
                  );
                })}
                {filtered.length === 0 && <p className="table-empty">No mission metadata matches this search.</p>}
              </div>
              <p className="report-note">Mission state records workflow metadata only. It does not prove live agent activity, engine runtime, strategy readiness, or trading outcomes.</p>
            </article>

            <aside className="panel mission-inspector-panel" aria-label="Selected mission details">
              <div className="panel-heading"><div><p className="eyebrow">MISSION INSPECTOR</p><h2>{selected?.mission_id ?? "Select a mission"}</h2></div>{selected && <StatusTag status={selected.state} />}</div>
              {selected ? (
                <>
                  <p className="mission-selected-title">{selected.title}</p>
                  <dl className="report-evidence-list">
                    <div><dt>Recorded state</dt><dd>{selected.state} · {selected.state_source === "MISSIONCTL_RUNTIME" ? "missionctl metadata" : selected.state_source === "MISSION_REPORT_DECLARATION" ? "mission report declaration" : "mission definition default"}</dd></div>
                    <div><dt>Campaign label</dt><dd>{selected.campaign_id ?? "UNKNOWN (legacy history has no structured campaign field)"}</dd></div>
                    <div><dt>Authorization evidence</dt><dd>{selected.authorization_status}{selected.authorization_campaign_id ? ` · ${selected.authorization_campaign_id}` : selected.authorization_status === "RECORDED" ? " · campaign identity UNKNOWN" : ""}</dd></div>
                    <div><dt>Receipt recorded</dt><dd>{displayTime(selected.authorization_recorded_at_utc, displayTimeZone)}</dd></div>
                    <div><dt>Dependencies</dt><dd>{dependencyRows.length ? dependencyRows.map(({ id, mission }) => `${id}: ${mission?.state ?? "UNKNOWN"} (${mission?.state_source === "MISSIONCTL_RUNTIME" ? "tracker" : "declared"})`).join(" · ") : "None"}</dd></div>
                    <div><dt>Started</dt><dd>{displayTime(selected.started_at_utc, displayTimeZone)}</dd></div>
                    <div><dt>Finished</dt><dd>{displayTime(selected.completed_at_utc, displayTimeZone)}</dd></div>
                    <div><dt>Checkpoint</dt><dd>{displayTime(selected.last_checkpoint_at_utc, displayTimeZone)}</dd></div>
                    <div><dt>Blocker record</dt><dd>{selected.state === "BLOCKED" || selected.state === "FAIL" ? selected.last_checkpoint_note ?? "A blocked/failing tracker state is recorded; its reason is UNKNOWN." : "UNKNOWN · the mission state schema has no structured blocker field."}</dd></div>
                    <div><dt>Mission metadata SHA-256</dt><dd><code>{selected.metadata_sha256 ?? "UNKNOWN"}</code></dd></div>
                    <div><dt>Checkpoint SHA-256</dt><dd><code>{selected.checkpoint_sha256 ?? "UNKNOWN"}</code></dd></div>
                    <div><dt>Runtime metadata SHA-256</dt><dd><code>{state.snapshot.runtime_state.source_sha256 ?? "UNKNOWN"}</code></dd></div>
                    <div><dt>Report file integrity</dt><dd>{report?.source_validation_status ?? (reports.status === "error" ? "ERROR" : "UNKNOWN")}</dd></div>
                    <div><dt>Report-declared status</dt><dd>{report?.declared_status ?? "UNKNOWN"}</dd></div>
                    <div><dt>Report SHA-256</dt><dd><code>{report?.source_sha256 ?? "UNKNOWN"}</code></dd></div>
                    <div><dt>Report source time</dt><dd>{report?.source_timestamp_utc ?? "UNKNOWN"}</dd></div>
                  </dl>
                  {selected.last_checkpoint_note && <div className="mission-checkpoint-note"><strong>Last checkpoint note · metadata only</strong><p>{selected.last_checkpoint_note}</p></div>}
                  {report?.downloadable && report.source_sha256
                    ? <a className="report-download" href={`/api/reporting-workspace?download=${encodeURIComponent(report.id)}&sha256=${report.source_sha256}`}>⇩ <span>Open indexed mission report</span><small>Markdown · download is bound to the displayed SHA-256</small></a>
                    : <p className="report-download-disabled">Mission report link unavailable · integrity or index state is {report?.source_validation_status ?? (reports.status === "error" ? "ERROR" : "UNKNOWN")}.</p>}
                </>
              ) : <div className="report-list-empty"><strong>NO MISSION SELECTED</strong><p>Mission details stay UNKNOWN until a fixed local metadata record is available.</p></div>}
            </aside>
          </div>

          <div className="next-mission-notice" role="note">
            <span className="square-marker" aria-hidden="true" />
            {state.snapshot.campaign.campaign_id === "QO-FULL-WEB-COMPLETION-001" ? (
              <>
                <div><strong>QO-FW001 · ATTACHED TASK INSTRUCTION</strong><p>The fixed mission record cites the current owner task instruction. No missionctl receipt timestamp or running-agent claim is created from that reference. The task report supplies its separate declared outcome.</p></div>
                <StatusTag status="INSTRUCTION_ATTACHED" label="INSTRUCTION ATTACHED" />
              </>
            ) : state.snapshot.next_mission.readiness === "IN_SCOPE" ? (
              <>
                <div><strong>{state.snapshot.next_mission.mission_id} · IN SCOPE</strong><p>The local mission state records an asserted owner receipt for {state.snapshot.campaign.campaign_id}. The tracker is metadata only and does not authenticate identity or prove agent execution. Historical replay remains PARTIAL.</p></div>
                <StatusTag status="RECORDED" label="OWNER RECEIPT RECORDED" />
              </>
            ) : (
              <>
                <div><strong>{state.snapshot.next_mission.mission_id} · OUT OF SCOPE</strong><p>The selected {state.snapshot.campaign.campaign_id} manifest lists only {state.snapshot.campaign.mission_ids.join(", ")}. Its receipt does not authorize {state.snapshot.next_mission.mission_id}; a separate owner authorization is required before further work.</p></div>
                <StatusTag status="OUT_OF_SCOPE" label="FRESH AUTHORIZATION REQUIRED" />
              </>
            )}
          </div>

          <div className="mission-center-footer" role="status">
            <span>SNAPSHOT CHECK · {displayTime(state.snapshot.checked_at_utc, displayTimeZone)} · OBSERVATORY TIME</span>
            <span>AGENT EXECUTION · UNKNOWN</span>
            <span>TOKENS / COST / CPU / RAM · UNKNOWN</span>
          </div>
        </>
      ) : (
        <section className="panel mission-state-panel" role="status" aria-live="polite">
          <div className="panel-heading"><div><p className="eyebrow">MISSION METADATA / FIXED LOCAL ALLOWLIST</p><h2>{state.status === "error" ? "Mission snapshot unavailable" : "Mission snapshot not loaded"}</h2></div><StatusTag status={state.status === "error" ? "ERROR" : "UNKNOWN"} /></div>
          <p>{state.status === "error" ? `The mission metadata request failed at ${displayTime(state.observedAtUtc, displayTimeZone)}. Mission state, authorization, and agent activity remain UNKNOWN.` : "Reading the fixed mission definitions and local harness state. No engine source or runtime is accessed."}</p>
          {state.status === "error" && <button type="button" className="text-button" onClick={onRetry}>Retry mission metadata</button>}
        </section>
      )}
    </section>
  );
}
