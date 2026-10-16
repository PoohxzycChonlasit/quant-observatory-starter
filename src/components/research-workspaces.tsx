"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import {
  createAnalyticsWorkspace,
  createJournalWorkspace,
  validateAnalyticsWorkspace,
  validateJournalWorkspace,
} from "@/lib/research-workspace-model.js";
import { createReplayWorkspace, validateReplayWorkspace } from "@/lib/replay-contract.js";
import { validateReportIndex } from "@/lib/reporting-contract.js";
import { formatDisplayTimestamp } from "@/lib/time-display.js";
import {
  LOCAL_JOURNAL_NOTES,
  appendLocalJournalNote,
  createEmptyLocalJournalNotes,
  mergeLocalJournalNotes,
  readLocalJournalNotes,
  removeLocalJournalNote,
  saveLocalJournalNotes,
  serializeLocalJournalNotesExport,
} from "@/lib/local-journal-notes.js";
import MarketAnalyticsSummary from "@/components/market-analytics-summary";

type ProjectId = "futures" | "polymarket" | "ov1";
type SectionId = "replay" | "analytics" | "journal" | "reports";
type ProjectFilter = "all" | ProjectId;
type MonitorProject = { project_id: ProjectId; status: string; source_validation_status: string };
type BaseProject = {
  id: ProjectId;
  name: string;
  shortName: string;
  scope: string;
};
type WorkspaceProject = BaseProject & {
  monitorStatus: string;
  sourceValidationStatus: string;
};
type ReportIndex = ReturnType<typeof validateReportIndex>;
export type ReportIndexReadState =
  | { status: "idle" | "loading" }
  | { status: "error"; observedAtUtc?: string }
  | { status: "ready"; index: ReportIndex };

const SOURCE_EXPLANATION: Record<ProjectId, { analytics: string; journal: string; replay: string }> = {
  futures: {
    analytics: "Approved source is a governance workflow document; no metric-bearing run record is eligible.",
    journal: "No approved trade-event instance or journal feed is connected.",
    replay: "The approved inventory contains a workflow document, not candles or a replay/run instance.",
  },
  polymarket: {
    analytics: "The approved reference inventory lists README and schema documents; no run instance or metric-bearing record is eligible.",
    journal: "Schemas define a record shape; no event instance or journal feed is connected.",
    replay: "The approved README and schemas are documents only; no run or event instance is eligible.",
  },
  ov1: {
    analytics: "No approved source identity or research read surface is known.",
    journal: "No approved source identity or journal read surface is known.",
    replay: "No approved source identity or historical-data read surface is known.",
  },
};

function StatusLabel({ children, status }: { children: ReactNode; status: string }) {
  const tone = status === "VERIFIED" || status === "AVAILABLE" || status === "PASS"
    ? "verified"
    : status === "BLOCKED" || status === "FAIL"
      ? "blocked"
      : status === "ERROR"
        ? "error"
        : status === "STALE"
          ? "stale"
          : "unknown";
  return <span className={`status-label status-${tone}`}>{children}</span>;
}

function ProjectMark({ project }: { project: WorkspaceProject }) {
  return <span className={`source-icon ${project.id === "futures" ? "futures" : project.id === "polymarket" ? "polymarket" : "options"}`} aria-hidden="true">{project.id === "futures" ? "F" : project.id === "polymarket" ? "P" : "O"}</span>;
}

function visibleProjects(projects: WorkspaceProject[], projectFilter: ProjectFilter, query: string) {
  const normalized = query.trim().toLocaleLowerCase();
  return projects.filter((project) => (projectFilter === "all" || project.id === projectFilter)
    && (!normalized || [project.name, project.shortName, project.scope, project.monitorStatus, project.sourceValidationStatus, ...Object.values(SOURCE_EXPLANATION[project.id])]
      .join(" ").toLocaleLowerCase().includes(normalized)));
}

function ProjectEvidenceList({ projects, reason }: { projects: WorkspaceProject[]; reason: "analytics" | "journal" }) {
  if (projects.length === 0) return <p className="table-empty">No engine scope matches the current project filter and search.</p>;
  return (
    <div className="workspace-source-list">
      {projects.map((project) => (
        <article className="workspace-source-row" key={project.id}>
          <ProjectMark project={project} />
          <div className="workspace-source-copy">
            <strong>{project.shortName}</strong>
            <small>{project.scope}</small>
            <p>{SOURCE_EXPLANATION[project.id][reason]}</p>
          </div>
          <div className="workspace-source-status">
            <StatusLabel status={project.monitorStatus}>SOURCE {project.monitorStatus}</StatusLabel>
            <StatusLabel status={project.sourceValidationStatus}>DOCS {project.sourceValidationStatus}</StatusLabel>
            <StatusLabel status="UNKNOWN">{reason === "analytics" ? "METRICS UNKNOWN" : "JOURNAL UNKNOWN"}</StatusLabel>
          </div>
        </article>
      ))}
    </div>
  );
}

function AnalyticsWorkspace({ projects, projectFilter, searchQuery, onOpenMarketData }: {
  projects: WorkspaceProject[];
  projectFilter: ProjectFilter;
  searchQuery: string;
  onOpenMarketData: () => void;
}) {
  const analytics = validateAnalyticsWorkspace(createAnalyticsWorkspace(projects.map((project) => ({
    project_id: project.id,
    status: project.monitorStatus,
    source_validation_status: project.sourceValidationStatus,
  }))));
  const visible = visibleProjects(projects, projectFilter, searchQuery);
  const metrics = [
    { label: "RETURN", value: "UNKNOWN", detail: "No comparable run series" },
    { label: "MAX DRAWDOWN", value: "UNKNOWN", detail: "No eligible time series" },
    { label: "WIN RATE", value: "UNKNOWN", detail: "No verified trade outcomes" },
  ];

  return (
    <section className="analytics-workspace" aria-label="Analytics workspace">
      <div className="analytics-topline">
        <div><p className="eyebrow">RUN SERIES / SOURCE ELIGIBILITY</p><strong>Analytics dataset <StatusLabel status={analytics.status}>{analytics.status}</StatusLabel></strong></div>
        <span>OBSERVATORY CHECKS SOURCE DOCUMENTS ONLY</span>
      </div>

      <div className="analytics-layout">
        <article className="panel analytics-main-panel">
          <div className="panel-heading"><div><p className="eyebrow">METRICS / COMPARABLE COHORT REQUIRED</p><h2>No eligible run metrics</h2></div><StatusLabel status="unknown">UNKNOWN</StatusLabel></div>
          <div className="metric-unknown-grid">
            {metrics.map((metric) => <div className="metric-unknown" key={metric.label}><span>{metric.label}</span><strong>UNKNOWN</strong><small>{metric.detail}</small></div>)}
          </div>
          <div className="analytics-chart-empty" role="status">
            <svg className="analytics-grid" viewBox="0 0 800 220" preserveAspectRatio="none" aria-hidden="true"><path d="M0 44H800M0 88H800M0 132H800M0 176H800" /><path d="M100 0V220M200 0V220M300 0V220M400 0V220M500 0V220M600 0V220M700 0V220" /></svg>
            <div><span className="chart-crosshair" aria-hidden="true">＋</span><p className="eyebrow">EMPTY BY DESIGN</p><h3>No verified series to plot</h3><p>Return, drawdown, and outcome data remain UNKNOWN. No zero line or sample series is substituted.</p></div>
            <span className="analytics-axis-label analytics-axis-y">VALUE · UNKNOWN</span><span className="analytics-axis-label analytics-axis-x">SOURCE TIME · UNKNOWN</span>
          </div>
          <p className="workspace-caveat">Cross-engine comparison is unavailable until run identity, mode, units, costs, and source timestamps are independently eligible.</p>
        </article>

        <aside className="panel analytics-source-panel">
          <div className="panel-heading"><div><p className="eyebrow">SOURCE REVIEW</p><h2>Eligible data paths</h2></div><span className="source-stamp">3 ENGINES</span></div>
          <ProjectEvidenceList projects={visible} reason="analytics" />
          <p className="workspace-caveat">A verified governance or schema document is source evidence, not a performance record.</p>
          <button type="button" className="text-button" onClick={onOpenMarketData}>Open verified market analytics</button>
        </aside>
      </div>

      <MarketAnalyticsSummary onOpenMarketData={onOpenMarketData} />
    </section>
  );
}

function JournalWorkspace({ projects, projectFilter, searchQuery }: {
  projects: WorkspaceProject[];
  projectFilter: ProjectFilter;
  searchQuery: string;
}) {
  const [notesState, setNotesState] = useState<
    | { status: "loading" }
    | { status: "error"; reason: string }
    | { status: "ready"; store: ReturnType<typeof createEmptyLocalJournalNotes> }
  >({ status: "loading" });
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteMessage, setNoteMessage] = useState("");

  const maxNoteBackupFileBytes = LOCAL_JOURNAL_NOTES.maxStoreBytes * 2;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setNotesState(readLocalJournalNotes({ getItem: (key) => window.localStorage.getItem(key) }));
    }, 0);
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage || (event.key !== LOCAL_JOURNAL_NOTES.storageKey && event.key !== null)) return;
      const latest = readLocalJournalNotes({ getItem: (key) => window.localStorage.getItem(key) });
      setNotesState(latest);
      setNoteMessage(latest.status === "ready"
        ? "Notes changed in another tab; the current browser-saved version was reloaded."
        : `Notes changed in another tab, but the saved store could not be validated (${latest.reason}).`);
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function reloadSavedNotes() {
    const latest = readLocalJournalNotes({ getItem: (key) => window.localStorage.getItem(key) });
    setNotesState(latest);
    setNoteMessage(latest.status === "ready"
      ? "Reloaded the current browser-saved notes."
      : `Saved notes could not be loaded (${latest.reason}); the stored bytes were not changed.`);
  }

  function persistNotes(next: ReturnType<typeof createEmptyLocalJournalNotes>) {
    const result = saveLocalJournalNotes({
      getItem: (key) => window.localStorage.getItem(key),
      setItem: (key, value) => window.localStorage.setItem(key, value),
    }, next, notesState.status === "ready" ? notesState.store : undefined);
    if (result.status === "ready") {
      setNotesState({ status: "ready", store: result.store });
      setNoteMessage("Saved in this browser. These notes are not source-backed trade events.");
      return true;
    } else {
      setNoteMessage(result.reason === "LOCAL_NOTES_CONFLICT"
        ? "Another tab changed the saved notes; nothing was written. Reload saved notes before editing."
        : result.write_attempted
          ? "The write was attempted, but readback could not verify persistence. Reload saved notes to inspect the current store."
          : `Save failed · ${result.reason}. This attempt did not change the stored bytes.`);
      return false;
    }
  }

  function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (notesState.status !== "ready") return;
    const id = window.crypto?.randomUUID?.();
    if (!id) {
      setNoteMessage("This browser could not create a local note identifier. No note was saved.");
      return;
    }
    try {
      const next = appendLocalJournalNote(notesState.store, noteTitle, noteBody, id);
      if (persistNotes(next)) {
        setNoteTitle("");
        setNoteBody("");
      }
    } catch (error) {
      setNoteMessage(`Note not saved · ${error instanceof Error ? error.message : "LOCAL_NOTE_INPUT_INVALID"}.`);
    }
  }

  function deleteNote(id: string) {
    if (notesState.status !== "ready") return;
    try {
      persistNotes(removeLocalJournalNote(notesState.store, id));
    } catch (error) {
      setNoteMessage(`Note was not removed · ${error instanceof Error ? error.message : "LOCAL_NOTE_NOT_FOUND"}.`);
    }
  }

  function exportNotes() {
    if (notesState.status !== "ready" || notesState.store.notes.length === 0) return;
    try {
      const blob = new Blob([serializeLocalJournalNotesExport(notesState.store)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "quant-observatory-local-journal-notes.json";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setNoteMessage("Exported user-authored local notes as JSON. No engine trade records are included.");
    } catch (error) {
      setNoteMessage(`Export failed · ${error instanceof Error ? error.message : "LOCAL_NOTE_EXPORT_FAILED"}.`);
    }
  }

  async function importNotes(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || notesState.status !== "ready") return;
    if (file.size > maxNoteBackupFileBytes) {
      setNoteMessage("Backup file exceeds the 512 KiB import limit; no data was submitted.");
      return;
    }
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      let value: unknown;
      try {
        value = JSON.parse(text);
      } catch {
        throw new Error("LOCAL_NOTES_INVALID");
      }
      const merged = mergeLocalJournalNotes(notesState.store, value);
      const added = merged.notes.length - notesState.store.notes.length;
      if (added === 0) {
        setNoteMessage("Backup already matches the notes in this browser; no write was needed.");
        return;
      }
      if (persistNotes(merged)) setNoteMessage(`Restored ${added} user-authored note(s) into this browser. Existing notes were retained.`);
    } catch (error) {
      setNoteMessage(`Restore failed · ${error instanceof Error ? error.message : "LOCAL_NOTES_INVALID"}. No write was attempted.`);
    }
  }

  const journal = validateJournalWorkspace(createJournalWorkspace(projects.map((project) => ({
    project_id: project.id,
    status: project.monitorStatus,
    source_validation_status: project.sourceValidationStatus,
  }))));
  const visible = visibleProjects(projects, projectFilter, searchQuery);

  return (
    <section className="journal-workspace" aria-label="Trade journal workspace">
      <article className="panel journal-source-panel">
        <div className="panel-heading"><div><p className="eyebrow">TRADE JOURNAL / READ-ONLY EVENT RECORDS</p><h2>Journal source availability</h2></div><StatusLabel status={journal.record_state}>{journal.record_state}</StatusLabel></div>
        <p className="workspace-caveat">{journal.explanation}</p>
        <ProjectEvidenceList projects={visible} reason="journal" />
      </article>

      <article className="panel journal-table-panel">
        <div className="ledger-heading journal-heading"><div><p className="eyebrow">STRUCTURED EVENT TABLE</p><h2>Trade events</h2></div><span className="source-stamp">SOURCE TIME REQUIRED</span></div>
        <div className="table-scroll journal-table-scroll" tabIndex={0} role="region" aria-label="Scrollable trade journal table">
          <table className="journal-table">
            <caption className="visually-hidden">Trade journal entries with source and event provenance</caption>
            <thead><tr><th>Project</th><th>Event type</th><th>Source event time</th><th>Mode</th><th>Evidence reference</th></tr></thead>
            <tbody><tr><td colSpan={5}><div className="journal-empty-cell" role="status"><span aria-hidden="true">∅</span><strong>NO ELIGIBLE JOURNAL RECORDS</strong><small>The Observatory has no source-backed trade-event rows. This does not mean no trading occurred.</small></div></td></tr></tbody>
          </table>
        </div>
        <div className="journal-filter-note"><span>PROJECT FILTER · {projectFilter === "all" ? "ALL ENGINES" : projectFilter.toUpperCase()}</span><span>SEARCH · {searchQuery.trim() ? "APPLIED TO SOURCE AVAILABILITY" : "READY"}</span><span>ROWS · EMPTY</span></div>
      </article>

      <article className="panel journal-notes-panel" aria-label="User-authored local research notes">
        <div className="panel-heading"><div><p className="eyebrow">PRIVATE WORKSPACE / USER-AUTHORED</p><h2>Local research notes</h2></div><span className="source-stamp">NOT TRADE EVENTS</span></div>
        <p className="workspace-caveat">Notes are stored in this browser and are not source-backed trades, engine activity, orders, fills, or outcomes. They are kept separate from the empty source journal above.</p>
        {notesState.status === "loading" ? <p className="journal-note-state" role="status">Reading this browser&apos;s local note store…</p>
          : notesState.status === "error" ? <div className="journal-note-state status-error" role="alert"><p>Local note store unavailable or invalid ({notesState.reason}). No engine or source state is inferred.</p><button type="button" className="text-button" onClick={reloadSavedNotes}>Reload saved notes</button></div>
            : <>
              <form className="journal-note-form" onSubmit={addNote}>
                <label><span>NOTE TITLE</span><input value={noteTitle} onChange={(event) => setNoteTitle(event.target.value)} maxLength={120} required aria-label="Local note title" /></label>
                <label><span>RESEARCH NOTE</span><textarea value={noteBody} onChange={(event) => setNoteBody(event.target.value)} maxLength={5000} required aria-label="Local research note" rows={4} /></label>
                <div className="journal-note-actions"><button type="submit" className="text-button" disabled={notesState.store.notes.length >= 50}>Save local note</button><button type="button" className="text-button" onClick={exportNotes} disabled={notesState.store.notes.length === 0}>Export notes JSON</button><label className="text-button journal-note-import">Restore notes JSON<input type="file" accept="application/json,.json" onChange={(event) => void importNotes(event)} /></label><button type="button" className="text-button" onClick={reloadSavedNotes}>Reload saved notes</button><span>{notesState.store.notes.length} / 50 NOTES · BROWSER LOCAL</span></div>
              </form>
              {noteMessage && <p className="journal-note-state" role="status" aria-live="polite">{noteMessage}</p>}
              <div className="journal-note-list" aria-label="Saved user-authored local notes">
                {notesState.store.notes.map((note) => (
                  <article className="journal-note-card" key={note.id}>
                    <div className="journal-note-card-heading"><h3>{note.title}</h3><button type="button" className="text-button" onClick={() => deleteNote(note.id)} aria-label={`Delete local note: ${note.title}`}>Delete note</button></div>
                    <p>{note.body}</p>
                    <small>USER-AUTHORED · LOCAL ONLY · NO SOURCE EVENT TIME</small>
                  </article>
                ))}
                {notesState.store.notes.length === 0 && <p className="journal-note-state">No local notes have been saved in this browser.</p>}
              </div>
            </>}
      </article>
    </section>
  );
}

type ReplayEvidenceId = "m060-source-eligibility" | "m060-replay-validation";

function ReplayEvidenceLink({ state, reportId, label }: { state: ReportIndexReadState; reportId: ReplayEvidenceId; label: string }) {
  const report = state.status === "ready" ? state.index.reports.find((record) => record.id === reportId) : null;
  if (report?.availability === "AVAILABLE" && report.source_sha256) {
    const href = `/api/reporting-workspace?download=${encodeURIComponent(report.id)}&sha256=${report.source_sha256}`;
    return <a className="replay-evidence-link" href={href}><span>{label}</span><small>LOCAL REPORT · SHA-256 BOUND</small></a>;
  }
  const status = state.status === "error" ? "ERROR" : report?.availability ?? "UNKNOWN";
  return <span className="replay-evidence-missing"><strong>{status}</strong><small>{label} · local evidence index</small></span>;
}

function ReplayWorkspace({ projects, projectFilter, searchQuery, reportState, onRetryReports, onOpenMarketData }: {
  projects: WorkspaceProject[];
  projectFilter: ProjectFilter;
  searchQuery: string;
  reportState: ReportIndexReadState;
  onRetryReports: () => void;
  onOpenMarketData: () => void;
}) {
  const workspace = validateReplayWorkspace(createReplayWorkspace());
  const visible = visibleProjects(projects, projectFilter, searchQuery);
  const categories = ["Market candles", "Strategy decisions", "Backtest runs", "Orders / fills / events", "Simulation config", "Dataset provenance / source time"];

  return (
    <section className="replay-workspace" aria-label="Replay and backtest workspace">
      <div className="replay-topline">
        <div><p className="eyebrow">SOURCE-BOUND HISTORY / NO DATASET ADMITTED</p><strong>Replay availability <StatusLabel status={workspace.availability}>{workspace.availability}</StatusLabel></strong></div>
        <span>0 ELIGIBLE DATASETS · 3 ENGINE INVENTORIES</span>
      </div>

      <article className="panel replay-canvas-panel">
        <div className="panel-heading"><div><p className="eyebrow">REPLAY CANVAS / SOURCE TIME REQUIRED</p><h2>Historical timeline</h2></div><StatusLabel status="UNKNOWN">DATASET UNKNOWN</StatusLabel></div>
        <div className="replay-toolbar" aria-label="Replay controls unavailable">
          <label><span>DATASET</span><select aria-label="Replay dataset" disabled><option>NO ELIGIBLE DATASET</option></select></label>
          <label><span>TIMEFRAME</span><select aria-label="Replay timeframe" disabled><option>UNKNOWN</option></select></label>
          <div className="replay-transport" role="group" aria-label="Replay transport controls">
            <button type="button" disabled aria-label="Step backward">◂</button>
            <button type="button" disabled aria-label="Play replay">▶</button>
            <button type="button" disabled aria-label="Pause replay">Ⅱ</button>
            <button type="button" disabled aria-label="Step forward">▸</button>
          </div>
          <label><span>SPEED</span><select aria-label="Replay speed" disabled><option>UNAVAILABLE</option></select></label>
          <span className="replay-time-readout">SOURCE TIME · UNKNOWN</span>
        </div>
        <div className="replay-chart-empty" role="status">
          <svg className="analytics-grid" viewBox="0 0 800 220" preserveAspectRatio="none" aria-hidden="true"><path d="M0 44H800M0 88H800M0 132H800M0 176H800" /><path d="M100 0V220M200 0V220M300 0V220M400 0V220M500 0V220M600 0V220M700 0V220" /></svg>
          <div><span className="chart-crosshair" aria-hidden="true">＋</span><p className="eyebrow">EMPTY BY DESIGN</p><h3>NO APPROVED REPLAY RECORDS</h3><p>Candles, decisions, and event markers remain unavailable until an exact historical artifact is approved and validated.</p></div>
          <span className="analytics-axis-label analytics-axis-y">VALUE · UNKNOWN</span><span className="analytics-axis-label analytics-axis-x">EVENT TIME · UNKNOWN</span>
        </div>
        <div className="replay-timeline-empty" aria-label="Timeline position unavailable"><span>◁</span><span>NO SOURCE TIMESTAMPS TO STEP THROUGH · UNKNOWN</span><span>▷</span></div>
        <p className="workspace-caveat">Playback and event inspection are disabled because no dataset is eligible. Observatory check time is not a source event time.</p>
      </article>

      <article className="panel replay-eligibility-panel">
        <div className="panel-heading"><div><p className="eyebrow">SOURCE ELIGIBILITY / ACCEPTED INVENTORY ONLY</p><h2>Three-engine evidence map</h2></div><span className="source-stamp">{visible.length} / 3 PROJECTS</span></div>
        <p className="workspace-caveat">UNKNOWN means the accepted read surface contains no eligible historical instance. It does not mean an engine had no data.</p>
        <div className="table-scroll replay-matrix-scroll" tabIndex={0} role="region" aria-label="Horizontally scrollable replay source eligibility table">
          <table className="replay-matrix-table">
            <thead><tr><th scope="col">Project / accepted basis</th>{categories.map((category) => <th scope="col" key={category}>{category}</th>)}</tr></thead>
            <tbody>
              {visible.map((project) => (
                <tr key={project.id}>
                  <th scope="row"><span className="replay-project-name">{project.shortName}</span><small>{SOURCE_EXPLANATION[project.id].replay}</small><small className="replay-reference">Basis: docs/INTEGRATION_MATRIX.md · {project.id} row</small></th>
                  {categories.map((category) => <td key={category}><StatusLabel status="UNKNOWN">UNKNOWN</StatusLabel></td>)}
                </tr>
              ))}
              {visible.length === 0 && <tr><td colSpan={categories.length + 1}><p className="table-empty">No project matches the current filter and search.</p></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="replay-evidence-documents" aria-label="Replay evidence reports">
          <ReplayEvidenceLink state={reportState} reportId="m060-source-eligibility" label="Source eligibility matrix" />
          <ReplayEvidenceLink state={reportState} reportId="m060-replay-validation" label="Replay validation report" />
        </div>
        <p className="workspace-caveat">The available Market Data Replay reveals public market candles only; it is not Strategy Replay, an engine replay, or a backtest.</p>
        <button type="button" className="text-button" onClick={onOpenMarketData}>Open public Market Data Replay</button>
        {reportState.status === "error" && <button type="button" className="text-button replay-evidence-retry" onClick={onRetryReports}>Retry local evidence index</button>}
      </article>

      <article className="panel replay-runs-panel">
        <div className="panel-heading"><div><p className="eyebrow">BACKTEST EXPLORER / RUN ID REQUIRED</p><h2>Backtest runs</h2></div><StatusLabel status="UNKNOWN">RUNS UNKNOWN</StatusLabel></div>
        <div className="table-scroll replay-runs-scroll" tabIndex={0} role="region" aria-label="Backtest run records">
          <table className="journal-table replay-runs-table">
            <caption className="visually-hidden">Backtest runs with source, strategy, dataset and evaluation provenance</caption>
            <thead><tr><th>Project</th><th>Strategy / version</th><th>Dataset / window</th><th>Source mode</th><th>Verified metrics</th><th>Evidence reference</th></tr></thead>
            <tbody><tr><td colSpan={6}><div className="journal-empty-cell" role="status"><span aria-hidden="true">∅</span><strong>NO ELIGIBLE BACKTEST RUNS</strong><small>No metrics or assumptions are available. Backtest, replay, synthetic, paper, and live modes must remain distinct and source-declared.</small></div></td></tr></tbody>
          </table>
        </div>
        <div className="replay-mode-legend" aria-label="Distinct source-declared modes"><span>MODE LABELS · SOURCE-DECLARED</span>{["BACKTEST", "REPLAY", "SYNTHETIC", "PAPER", "LIVE"].map((mode) => <span className="replay-mode-tag" key={mode}>{mode}</span>)}</div>
        <p className="workspace-caveat">No PnL, fill behavior, performance metric, or forward result is calculated or inferred from missing data.</p>
      </article>
    </section>
  );
}

function ReportAvailabilityLabel({ report }: { report: ReportIndex["reports"][number] }) {
  if (report.availability === "AVAILABLE") return <StatusLabel status="AVAILABLE">FILE VERIFIED</StatusLabel>;
  return <StatusLabel status={report.availability}>{report.availability}</StatusLabel>;
}

function ReportsWorkspace({ state, projectFilter, searchQuery, displayTimeZone, onRetry }: {
  state: ReportIndexReadState;
  projectFilter: ProjectFilter;
  searchQuery: string;
  displayTimeZone: string;
  onRetry: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<"all" | "mission" | "project">("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<"all" | "AVAILABLE" | "UNKNOWN" | "BLOCKED" | "ERROR">("all");
  const [previewState, setPreviewState] = useState<{ key: string; status: "loading" } | { key: string; status: "ready"; content: string } | { key: string; status: "error"; message: string; refreshIndex: boolean }>({ key: "", status: "loading" });
  const [previewReload, setPreviewReload] = useState(0);
  const reports = state.status === "ready" ? state.index.reports : [];
  const normalized = searchQuery.trim().toLocaleLowerCase();
  const filteredReports = reports.filter((report) => (categoryFilter === "all" || report.category === categoryFilter)
    && (availabilityFilter === "all" || report.availability === availabilityFilter)
    && (!normalized || [report.id, report.title, report.category, report.path, report.declared_status, report.availability]
      .join(" ").toLocaleLowerCase().includes(normalized)));
  const selected = filteredReports.find((report) => report.id === selectedId)
    ?? filteredReports.find((report) => report.availability === "AVAILABLE")
    ?? filteredReports[0]
    ?? null;

  const previewKey = selected?.downloadable && selected.source_sha256 ? `${selected.id}:${selected.source_sha256}` : null;
  const displayedPreviewState = previewKey === null
    ? { status: "idle" as const }
    : previewState.key === previewKey ? previewState : { status: "loading" as const };

  useEffect(() => {
    if (!previewKey || !selected?.downloadable || !selected.source_sha256) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ preview: selected.id, sha256: selected.source_sha256 });
    fetch(`/api/reporting-workspace?${query.toString()}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          const error = new Error(response.status === 409 ? "The indexed report changed. Refresh the report index before previewing." : `Preview unavailable (HTTP ${response.status}).`);
          Object.assign(error, { refreshIndex: response.status === 409 });
          throw error;
        }
        return response.text();
      })
      .then((content) => { if (!controller.signal.aborted) setPreviewState({ key: previewKey, status: "ready", content }); })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setPreviewState({
          key: previewKey,
          status: "error",
          message: error instanceof Error ? error.message : "Preview unavailable.",
          refreshIndex: Boolean(error && typeof error === "object" && "refreshIndex" in error && error.refreshIndex),
        });
      });
    return () => controller.abort();
  }, [previewKey, selected?.id, selected?.downloadable, selected?.source_sha256, previewReload]);

  function retryPreview() {
    if (displayedPreviewState.status !== "error") return;
    if (displayedPreviewState.refreshIndex) {
      onRetry();
      return;
    }
    setPreviewState({ key: previewKey ?? "", status: "loading" });
    setPreviewReload((current) => current + 1);
  }

  return (
    <section className="reports-workspace" aria-label="Reports workspace">
      <article className="panel report-archive-panel">
        <div className="report-archive-intro">
          <div><p className="eyebrow">LOCAL ARTIFACTS / FIXED ALLOWLIST</p><h2>Report archive</h2><p>Mission reports and project evidence documents from this Observatory checkout.</p></div>
          <figure className="report-art-figure">
            <div className="report-archive-art" role="img" aria-label="Decorative pixel-inspired observatory archive illustration; not evidence" />
            <figcaption>UI ART · NOT EVIDENCE</figcaption>
          </figure>
        </div>
        <div className="report-archive-status" role="status" aria-live="polite">
          {state.status === "ready" ? <><StatusLabel status="VERIFIED">INDEX READ</StatusLabel><span>FILE HASHES BIND THE LOCAL BYTES READ; DOCUMENT STATUS IS SELF-DECLARED.</span><time dateTime={state.index.checked_at_utc}>{formatDisplayTimestamp(state.index.checked_at_utc, displayTimeZone)} · OBSERVATORY CHECK</time></>
            : state.status === "error" ? <><StatusLabel status="ERROR">INDEX ERROR</StatusLabel><span>The local report index could not be read; report state is not inferred.</span><button type="button" className="text-button" onClick={onRetry}>Retry</button></>
              : <><StatusLabel status="unknown">{state.status === "idle" ? "NOT LOADED" : "CHECKING"}</StatusLabel><span>Reading fixed local report paths. No engine source or outcome data is read.</span></>}
        </div>
      </article>

      <div className="reports-layout">
        <article className="panel report-list-panel">
          <div className="panel-heading"><div><p className="eyebrow">REPORT INDEX</p><h2>Mission & project records</h2></div><span className="source-stamp">{state.status === "ready" ? `${filteredReports.length} / ${reports.length} FILES` : "LOCAL FILES"}</span></div>
          {state.status === "ready" ? (
            <div className="report-filter-row" aria-label="Report filters">
              <label><span>DOCUMENT CATEGORY</span><select aria-label="Filter reports by document category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value as typeof categoryFilter)}><option value="all">All local records</option><option value="mission">Mission reports</option><option value="project">Project documents</option></select></label>
              <label><span>FILE AVAILABILITY</span><select aria-label="Filter reports by file availability" value={availabilityFilter} onChange={(event) => setAvailabilityFilter(event.target.value as typeof availabilityFilter)}><option value="all">All states</option><option value="AVAILABLE">Available</option><option value="UNKNOWN">Missing · UNKNOWN</option><option value="BLOCKED">Blocked</option><option value="ERROR">Read error</option></select></label>
            </div>
          ) : null}
          {state.status === "ready" ? (
            <div className="report-list">
              {filteredReports.map((report) => (
                <button type="button" className={`report-card ${selected?.id === report.id ? "selected" : ""}`} key={report.id} aria-pressed={selected?.id === report.id} onClick={() => setSelectedId(report.id)}>
                  <span className="report-card-mark" aria-hidden="true">{report.category === "mission" ? "⌘" : "▤"}</span>
                  <span className="report-card-copy"><strong>{report.title}</strong><small>{report.path}</small><span className="report-card-meta">{report.category === "mission" ? report.id : "PROJECT DOCUMENT"} · {report.byte_length === null ? "SIZE UNKNOWN" : `${report.byte_length.toLocaleString()} BYTES`}</span></span>
                  <span className="report-card-status"><ReportAvailabilityLabel report={report} />{report.declared_status && <StatusLabel status={report.declared_status}>REPORT DECLARES {report.declared_status}</StatusLabel>}</span>
                </button>
              ))}
              {filteredReports.length === 0 && <p className="table-empty">No local report files match this search.</p>}
            </div>
          ) : <div className="report-list-empty" role="status"><span className="empty-glyph" aria-hidden="true">{state.status === "error" ? "×" : "◌"}</span><strong>{state.status === "error" ? "REPORT INDEX UNAVAILABLE" : "REPORT INDEX NOT YET AVAILABLE"}</strong><p>{state.status === "error" ? "File availability and document status remain UNKNOWN." : "The fixed Observatory-local report index is loading."}</p>{state.status === "error" && <button type="button" className="text-button" onClick={onRetry}>Retry report index</button>}</div>}
          <p className="report-note">The global engine filter is {projectFilter === "all" ? "All engines" : projectFilter.toUpperCase()}. These fixed files belong to this Observatory checkout and carry no verified per-engine document ownership, so they remain separate from engine evidence.</p>
        </article>

        <aside className="panel report-inspector-panel" aria-label="Selected report details">
          <div className="panel-heading"><div><p className="eyebrow">REPORT INSPECTOR</p><h2>{selected?.title ?? "Select a report"}</h2></div>{selected && <ReportAvailabilityLabel report={selected} />}</div>
          {selected ? (
            <>
              <dl className="report-evidence-list">
                <div><dt>Classification</dt><dd>{selected.category === "mission" ? "Local mission report" : "Local project document"}</dd></div>
                <div><dt>File path</dt><dd><code>{selected.path}</code></dd></div>
                <div><dt>File integrity</dt><dd>{selected.source_validation_status}</dd></div>
                <div><dt>Report-declared status</dt><dd>{selected.declared_status ?? "NOT DECLARED"}</dd></div>
                <div><dt>Source timestamp</dt><dd>{selected.source_timestamp_utc ?? "UNKNOWN"}</dd></div>
                <div><dt>Bytes observed</dt><dd>{selected.byte_length === null ? "UNKNOWN" : selected.byte_length.toLocaleString()}</dd></div>
                <div><dt>SHA-256</dt><dd><code>{selected.source_sha256 ?? "UNKNOWN"}</code></dd></div>
              </dl>
              {selected.downloadable && selected.source_sha256 ? <a className="report-download" href={`/api/reporting-workspace?download=${encodeURIComponent(selected.id)}&sha256=${selected.source_sha256}`}>⇩ <span>Download report file</span><small>Markdown · indexed bytes</small></a> : <p className="report-download-disabled">Download unavailable · {selected.reason_code ?? "source file not verified"}</p>}
              <section className="report-preview" aria-label="Digest-bound report preview">
                <div className="panel-heading"><div><p className="eyebrow">SAFE TEXT PREVIEW</p><h3>Indexed document bytes</h3></div><span className="source-stamp">{displayedPreviewState.status === "ready" ? "SHA-256 BOUND" : displayedPreviewState.status.toUpperCase()}</span></div>
                {displayedPreviewState.status === "loading" && <p className="report-preview-state" role="status">Reading the fixed report ID against the displayed SHA-256…</p>}
                {displayedPreviewState.status === "error" && <div className="report-preview-error"><p className="report-preview-state status-error" role="alert">{displayedPreviewState.message}</p><button type="button" className="text-button" onClick={retryPreview}>{displayedPreviewState.refreshIndex ? "Refresh report index" : "Retry preview"}</button></div>}
                {displayedPreviewState.status === "ready" && <pre>{displayedPreviewState.content}</pre>}
                {displayedPreviewState.status === "idle" && <p className="report-preview-state">Preview remains unavailable until an indexed file is verified.</p>}
              </section>
              <p className="report-note">File integrity verifies the allowlisted local path and captured bytes. A report&apos;s declared PASS is not independent proof of every claim it contains.</p>
            </>
          ) : <div className="report-list-empty"><strong>NO REPORT SELECTED</strong><p>Report details stay UNKNOWN until a fixed local artifact is available.</p></div>}
        </aside>
      </div>
    </section>
  );
}

export default function ResearchWorkspaces({ section, projects, monitorProjects, projectFilter, searchQuery, displayTimeZone, reportState, onRetryReports, onOpenMarketData }: {
  section: SectionId;
  projects: BaseProject[];
  monitorProjects: MonitorProject[] | null;
  projectFilter: ProjectFilter;
  searchQuery: string;
  displayTimeZone: string;
  reportState: ReportIndexReadState;
  onRetryReports: () => void;
  onOpenMarketData: () => void;
}) {
  const mappedProjects = useMemo(() => {
    const statuses = new Map((monitorProjects ?? []).map((project) => [project.project_id, project]));
    return projects.map((project) => ({
      ...project,
      monitorStatus: statuses.get(project.id)?.status ?? "UNKNOWN",
      sourceValidationStatus: statuses.get(project.id)?.source_validation_status ?? "UNKNOWN",
    }));
  }, [monitorProjects, projects]);

  if (section === "replay") return <ReplayWorkspace projects={mappedProjects} projectFilter={projectFilter} searchQuery={searchQuery} reportState={reportState} onRetryReports={onRetryReports} onOpenMarketData={onOpenMarketData} />;
  if (section === "analytics") return <AnalyticsWorkspace projects={mappedProjects} projectFilter={projectFilter} searchQuery={searchQuery} onOpenMarketData={onOpenMarketData} />;
  if (section === "journal") return <JournalWorkspace projects={mappedProjects} projectFilter={projectFilter} searchQuery={searchQuery} />;
  return <ReportsWorkspace state={reportState} projectFilter={projectFilter} searchQuery={searchQuery} displayTimeZone={displayTimeZone} onRetry={onRetryReports} />;
}
