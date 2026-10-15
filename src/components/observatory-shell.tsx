"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  createWorkflowFailureResponse,
  validateWorkflowResponse,
} from "@/lib/futures-workflow-contract.js";
import { buildSourceInventoryExport } from "@/lib/source-inventory-export.js";
import {
  LOCKED_PALETTES,
  createPreferenceStore,
  normalizePalette,
  parsePaletteMapPreference,
  resolveTheme,
} from "@/lib/preferences.js";

type ThemeMode = "light" | "dark";
type ProjectId = "futures" | "polymarket" | "ov1";
type ProjectFilter = "all" | ProjectId;
type SectionId =
  | "overview"
  | "terminal"
  | "replay"
  | "analytics"
  | "journal"
  | "incidents"
  | "missions"
  | "reports"
  | "settings";
type LedgerTab = "sources" | "runs" | "incidents";
type WorkspaceTab = "chart" | "evidence";
type ChartPalette = { up: string; down: string; polymarket: string; options: string };
type WorkflowStatusResponse = ReturnType<typeof validateWorkflowResponse>;
type WorkflowReadState = { status: "loading" } | { status: "ready"; response: WorkflowStatusResponse };

type SourceRecord = {
  id: ProjectId;
  name: string;
  shortName: string;
  marker: string;
  integration: string;
  runtime: string;
  repository: string;
  head: string;
  evidence: string;
  evidenceHash: string;
  checked: string;
  summary: string;
};

const STORAGE_THEME = "qo-theme";
const STORAGE_PALETTE = "qo-chart-palettes";
const PREFERENCE_EVENT = "qo-preferences-update";
const REVIEWED_AT = "2026-10-16";
const preferenceStore = createPreferenceStore(
  () => window.localStorage,
  () => window.dispatchEvent(new Event(PREFERENCE_EVENT)),
);

function subscribePreferences(listener: () => void) {
  const handleStorage = (event: StorageEvent) => {
    preferenceStore.reconcileExternalChange(event.key);
    listener();
  };
  window.addEventListener(PREFERENCE_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(PREFERENCE_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

const readPreference = (key: string) => preferenceStore.read(key);
const writePreference = (key: string, value: string) => preferenceStore.write(key, value);

function getServerPreference() {
  return null;
}

const SOURCES: SourceRecord[] = [
  {
    id: "futures",
    name: "Adaptive Multi-Regime Crypto Futures",
    shortName: "Futures",
    marker: "F",
    integration: "GOVERNANCE ONLY",
    runtime: "UNKNOWN",
    repository: "C:/w/mainlean · main",
    head: "594f0486e52a74676a0e1b8b7f8a6475697c999b",
    evidence: "docs/ai_os/CURRENT_LOOP.md · workflow status only",
    evidenceHash: "CE7A6B7235A2867B303F11398A13B3F8A691A9445421C65123DE4A157FE0A2B7",
    checked: REVIEWED_AT,
    summary:
      "A current-loop document records workflow closure. The older linked report still says IN_PROGRESS and remote_verified=false. No runtime, market, or outcome data was accessed.",
  },
  {
    id: "polymarket",
    name: "Polymarket EV Inventory Engine",
    shortName: "Polymarket",
    marker: "P",
    integration: "SCHEMAS ONLY",
    runtime: "UNKNOWN",
    repository: "C:/quant/Polymarket-EV-Inventory-Engine · main",
    head: "d8e3d7bb17ec776b3e0ecccca35604d2c4a66d3e",
    evidence: "run_manifest and event schemas · no data instance",
    evidenceHash: "29924A25967E1668CFE41C4690C3950EA3FDF420E3E6AFF1E72FE1AAB363EFB8",
    checked: REVIEWED_AT,
    summary:
      "The V2 repository and schema candidates were identified. No run or event instance was inspected; the external runtime data workspace remains unopened.",
  },
  {
    id: "ov1",
    name: "OV1 Adaptive Volatility Quant",
    shortName: "OV1 Options",
    marker: "O",
    integration: "NOT LOCATED",
    runtime: "UNKNOWN",
    repository: "Repository identity UNKNOWN",
    head: "UNKNOWN",
    evidence: "No matching repository root found in bounded search",
    evidenceHash: "UNKNOWN",
    checked: REVIEWED_AT,
    summary:
      "The bounded repository search did not establish an OV1 source location. No source repository or runtime was accessed.",
  },
];

const NAV_ITEMS: { id: SectionId; label: string; icon: string }[] = [
  { id: "overview", label: "Overview", icon: "▦" },
  { id: "terminal", label: "Trading Terminal", icon: "⌁" },
  { id: "replay", label: "Replay & Backtest", icon: "▷" },
  { id: "analytics", label: "Analytics", icon: "⌖" },
  { id: "journal", label: "Trade Journal", icon: "≡" },
  { id: "incidents", label: "Incidents", icon: "△" },
  { id: "missions", label: "AI Missions", icon: "⌘" },
  { id: "reports", label: "Reports", icon: "▤" },
  { id: "settings", label: "Settings", icon: "⚙" },
];

const SECTION_COPY: Record<SectionId, { title: string; kicker: string; description: string }> = {
  overview: {
    title: "Overview",
    kicker: "GLOBAL MONITOR / VERIFIED SOURCES",
    description: "A read-only view of what has been verified and what remains unknown.",
  },
  terminal: {
    title: "Trading Terminal",
    kicker: "RESEARCH CANVAS / NO CONNECTED FEED",
    description: "Workspace controls are ready; a chart stays empty until an eligible source series is verified.",
  },
  replay: {
    title: "Replay & Backtest",
    kicker: "SOURCE-BOUND RESEARCH",
    description: "No accepted replay or backtest artifact is available in the current source inventory.",
  },
  analytics: {
    title: "Analytics",
    kicker: "COMPARABILITY FIRST",
    description: "Performance views require comparable, source-backed runs. No qualifying run data is connected.",
  },
  journal: {
    title: "Trade Journal",
    kicker: "EVENTS / SOURCE REFERENCES",
    description: "Journal rows will appear only after verified event records are accepted.",
  },
  incidents: {
    title: "Incidents",
    kicker: "EVIDENCE-BACKED ONLY",
    description: "No incident records have been imported or verified.",
  },
  missions: {
    title: "AI Missions",
    kicker: "LOCAL HARNESS METADATA",
    description: "This view reports local mission metadata only. It does not launch agents or control engines.",
  },
  reports: {
    title: "Reports",
    kicker: "LOCAL EVIDENCE REGISTER",
    description: "Report references point to files in this repository; source claims remain bounded by their evidence.",
  },
  settings: {
    title: "Settings",
    kicker: "LOCAL DISPLAY PREFERENCES",
    description: "Theme and chart series colors are stored in this browser and do not alter source truth.",
  },
};

const EMPTY_MESSAGES: Partial<Record<SectionId, { title: string; body: string }>> = {
  replay: {
    title: "No replay artifact accepted",
    body: "The Observatory has not loaded an engine-owned replay or backtest. This panel will stay empty until a source artifact passes the read-only contract.",
  },
  analytics: {
    title: "No comparable run series",
    body: "Run identity, mode, costs, units, and source timestamps are required before analytics can be shown. No performance values are estimated here.",
  },
  journal: {
    title: "No verified events",
    body: "No event records have been imported. Nothing is inferred from repository or status documents.",
  },
  incidents: {
    title: "No verified incident records",
    body: "An incident must link to evidence and a source timestamp. No incident feed is connected.",
  },
};

function StatusLabel({ children, tone = "unknown" }: { children: ReactNode; tone?: "unknown" | "muted" | "verified" | "stale" | "blocked" }) {
  return <span className={`status-label status-${tone}`}>{children}</span>;
}

function SourceIcon({ source }: { source: SourceRecord }) {
  const className = source.id === "futures" ? "source-icon futures" : source.id === "polymarket" ? "source-icon polymarket" : "source-icon options";
  return <span className={className} aria-hidden="true">{source.marker}</span>;
}

function EmptyModule({ title, body, glyph = "·" }: { title: string; body: string; glyph?: string }) {
  return (
    <div className="empty-module" role="status">
      <span className="empty-glyph" aria-hidden="true">{glyph}</span>
      <h2>{title}</h2>
      <p>{body}</p>
    </div>
  );
}

export default function ObservatoryShell() {
  const storedTheme = useSyncExternalStore(subscribePreferences, () => readPreference(STORAGE_THEME), getServerPreference);
  const storedPalette = useSyncExternalStore(subscribePreferences, () => readPreference(STORAGE_PALETTE), getServerPreference);
  const theme = resolveTheme(storedTheme);
  const paletteByTheme = useMemo(() => parsePaletteMapPreference(storedPalette), [storedPalette]);
  const [section, setSection] = useState<SectionId>("overview");
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [ledgerTab, setLedgerTab] = useState<LedgerTab>("sources");
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("chart");
  const [workflowRead, setWorkflowRead] = useState<WorkflowReadState>({ status: "loading" });
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/futures/workflow-status", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Workflow status route unavailable.");
        return response.json();
      })
      .then((payload: unknown) => validateWorkflowResponse(payload))
      .then((response) => {
        if (active) setWorkflowRead({ status: "ready", response });
      })
      .catch(() => {
        if (active) {
          setWorkflowRead({
            status: "ready",
            response: createWorkflowFailureResponse("UNKNOWN", "SOURCE_UNAVAILABLE"),
          });
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape" && document.activeElement === searchRef.current) {
        setSearchQuery("");
        searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  const currentPalette = paletteByTheme[theme];
  const colorStyle = {
    "--series-up": currentPalette.up,
    "--series-down": currentPalette.down,
    "--series-polymarket": currentPalette.polymarket,
    "--series-options": currentPalette.options,
  } as CSSProperties;

  const visibleSources = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    return SOURCES.filter((source) => projectFilter === "all" || source.id === projectFilter).filter((source) => {
      if (!query) return true;
      return [source.name, source.shortName, source.integration, source.repository, source.head, source.evidence, source.summary]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query);
    });
  }, [projectFilter, searchQuery]);

  const selectedSource = projectFilter === "all" ? null : SOURCES.find((source) => source.id === projectFilter) ?? null;

  function changeTheme(nextTheme: ThemeMode) {
    writePreference(STORAGE_THEME, nextTheme);
  }

  function updateChartColor(key: keyof ChartPalette, value: string) {
    const next = normalizePalette({ ...currentPalette, [key]: value }, theme);
    const combined = { ...paletteByTheme, [theme]: next };
    writePreference(STORAGE_PALETTE, JSON.stringify(combined));
  }

  function resetChartColors() {
    const next = normalizePalette(LOCKED_PALETTES[theme], theme);
    const combined = { ...paletteByTheme, [theme]: next };
    writePreference(STORAGE_PALETTE, JSON.stringify(combined));
  }

  function exportSourceSnapshot() {
    const workflowEvidence = workflowRead.status === "ready"
      ? workflowRead.response
      : createWorkflowFailureResponse("UNKNOWN", "SOURCE_UNAVAILABLE");
    const payload = buildSourceInventoryExport({
      exportedAt: new Date().toISOString(),
      selectedProject: projectFilter,
      sources: SOURCES.filter((source) => projectFilter === "all" || source.id === projectFilter),
      workflowEvidence,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "quant-observatory-source-inventory.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function renderWorkflowEvidence() {
    const response = workflowRead.status === "ready" ? workflowRead.response : null;
    const observation = response?.observation ?? null;
    const status = response?.status ?? "UNKNOWN";
    const tone = status === "VERIFIED" ? "verified" : status === "STALE" ? "stale" : status === "BLOCKED" ? "blocked" : "unknown";
    return (
      <section className="panel workflow-evidence-panel" aria-labelledby="workflow-evidence-title">
        <div className="panel-heading">
          <div><p className="eyebrow">FUTURES · GOVERNANCE ONLY</p><h2 id="workflow-evidence-title">Workflow evidence</h2></div>
          <StatusLabel tone={workflowRead.status === "loading" ? "unknown" : tone}>
            {workflowRead.status === "loading" ? "CHECKING SOURCE" : status}
          </StatusLabel>
        </div>
        <span className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
          {workflowRead.status === "loading"
            ? "Checking the approved Futures workflow document."
            : status === "VERIFIED"
              ? `Source document verification complete. It records ${observation?.workflow_state ?? "an unknown state"}; freshness and runtime remain unknown.`
              : status === "STALE"
                ? "The source document is stale. It does not establish current workflow state."
                : status === "BLOCKED"
                  ? "Source verification is blocked. No workflow claim is displayed."
                  : "Workflow state is unknown. No verified source record is available."}
        </span>
        {workflowRead.status === "loading" ? (
          <p className="workflow-empty" role="status">Checking the allowlisted committed source record. Runtime remains UNKNOWN.</p>
        ) : observation ? (
          <>
            <p className="workflow-lead">{status === "STALE" ? "The stale source document records workflow state " : "The validated source document records workflow state "}<strong>{observation.workflow_state}</strong> for <span className="mono-value">{observation.task_id}</span>.</p>
            <dl className="evidence-list workflow-evidence-list">
              <div><dt>Source</dt><dd>Adaptive Futures · main</dd></div>
              <div><dt>Repository HEAD</dt><dd className="mono-value">{observation.source_repo_sha}</dd></div>
              <div><dt>Artifact</dt><dd className="mono-value">{observation.source_artifact_path}</dd></div>
              <div><dt>Artifact SHA-256</dt><dd className="mono-value">{observation.source_artifact_sha256}</dd></div>
              <div><dt>Source time</dt><dd className="mono-value">{observation.source_timestamp_utc ?? "UNKNOWN · not present in source record"}</dd></div>
              <div><dt>Observed</dt><dd className="mono-value">{observation.observed_at_utc}</dd></div>
              <div><dt>Ingested</dt><dd className="mono-value">{observation.ingested_at_utc}</dd></div>
              <div><dt>Freshness</dt><dd><StatusLabel>{observation.freshness_status}</StatusLabel></dd></div>
              <div><dt>Runtime</dt><dd><StatusLabel>{observation.runtime_status}</StatusLabel></dd></div>
            </dl>
            <p className="workflow-caveat">{status === "STALE" ? "This stale record does not establish current workflow state. " : "This verifies only the state recorded in this committed governance document. "}M000 notes the older linked report remains IN_PROGRESS / remote_verified=false; its deliverables are UNVERIFIED. Runtime, market activity, and trading outcomes remain UNKNOWN.</p>
          </>
        ) : (
          <div className="workflow-empty" role="status">
            <strong>{status === "BLOCKED" ? "Source verification is blocked" : status === "STALE" ? "Source record is stale" : "Workflow state is unknown"}</strong>
            <p>{status === "BLOCKED" ? "The source failed validation; no workflow claim is displayed." : "No current workflow claim is displayed without a valid source record."} Runtime and trading outcomes remain UNKNOWN.</p>
          </div>
        )}
      </section>
    );
  }

  function renderChartWorkspace() {
    return (
      <section className="workspace-grid" aria-label="Research workspace">
        <article className="panel chart-panel">
          <div className="panel-heading chart-heading">
            <div>
              <p className="eyebrow">READ-ONLY WORKSPACE</p>
              <h2>{selectedSource ? selectedSource.shortName : "Research canvas"}</h2>
            </div>
            <span className="source-stamp">INVENTORY CHECKED · {REVIEWED_AT}</span>
          </div>
          <div className="chart-toolbar">
            <div className="segmented-control" role="group" aria-label="Workspace view">
              <button type="button" aria-pressed={workspaceTab === "chart"} className={workspaceTab === "chart" ? "active" : ""} onClick={() => setWorkspaceTab("chart")}>Chart surface</button>
              <button type="button" aria-pressed={workspaceTab === "evidence"} className={workspaceTab === "evidence" ? "active" : ""} onClick={() => setWorkspaceTab("evidence")}>Evidence map</button>
            </div>
            <span className="toolbar-state"><span aria-hidden="true">◌</span> NO SERIES LOADED</span>
          </div>
          {workspaceTab === "chart" ? (
            <div className="chart-canvas" aria-label="Empty chart canvas">
              <svg className="chart-grid" viewBox="0 0 900 370" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0 55H900M0 120H900M0 185H900M0 250H900M0 315H900" />
                <path d="M90 0V370M180 0V370M270 0V370M360 0V370M450 0V370M540 0V370M630 0V370M720 0V370M810 0V370" />
              </svg>
              <div className="chart-empty-copy" role="status">
                <span className="chart-crosshair" aria-hidden="true">＋</span>
                <p className="eyebrow">EMPTY BY DESIGN</p>
                <h3>No verified series to plot</h3>
                <p>Source runtime, market data, and outcomes remain UNKNOWN.</p>
                <p className="thai-copy" lang="th">ไม่มีข้อมูลที่ตรวจสอบแล้วสำหรับแสดงผล</p>
                <span className="chart-footnote">No demo candles · no synthetic price scale · no live connection</span>
              </div>
              <span className="chart-axis-label axis-left">VALUE · UNKNOWN</span>
              <span className="chart-axis-label axis-bottom">TIME · UNKNOWN</span>
            </div>
          ) : (
            <div className="evidence-map">
              {visibleSources.map((source) => (
                <button key={source.id} type="button" className="evidence-map-row" onClick={() => setProjectFilter(source.id)}>
                  <SourceIcon source={source} />
                  <span className="evidence-map-copy"><strong>{source.name}</strong><small>{source.evidence}</small></span>
                  <StatusLabel>{source.runtime}</StatusLabel>
                </button>
              ))}
              {visibleSources.length === 0 && <p className="table-empty">No source records match this search.</p>}
            </div>
          )}
        </article>

        <aside className="panel inspector-panel" aria-label="Selected source evidence">
          <div className="panel-heading compact-heading">
            <div><p className="eyebrow">SOURCE INSPECTOR</p><h2>{selectedSource ? selectedSource.shortName : "All engines"}</h2></div>
            <StatusLabel>UNKNOWN</StatusLabel>
          </div>
          {selectedSource ? (
            <>
              <p className="inspector-summary">{selectedSource.summary}</p>
              <dl className="evidence-list">
                <div><dt>Integration</dt><dd>{selectedSource.integration}</dd></div>
                <div><dt>Runtime</dt><dd><StatusLabel>{selectedSource.runtime}</StatusLabel></dd></div>
                <div><dt>Repository</dt><dd className="mono-value">{selectedSource.repository}</dd></div>
                <div><dt>HEAD</dt><dd className="mono-value">{selectedSource.head}</dd></div>
                <div><dt>Evidence</dt><dd>{selectedSource.evidence}</dd></div>
                <div><dt>Evidence SHA-256</dt><dd className="mono-value">{selectedSource.evidenceHash}</dd></div>
                <div><dt>Checked</dt><dd>{selectedSource.checked}</dd></div>
              </dl>
            </>
          ) : (
            <>
              <p className="inspector-summary">No engine has a verified runtime data connection in this Observatory snapshot.</p>
              <div className="connection-count"><strong>0</strong><span>verified data feeds</span></div>
              <p className="inspector-note">M000 verified repository and document evidence only. It did not verify runtime health or trading results.</p>
            </>
          )}
          <div className="inspector-footer"><span className="square-marker" aria-hidden="true" /> M000 SOURCE INVENTORY · {REVIEWED_AT}</div>
        </aside>
      </section>
    );
  }

  function renderSourceLedger() {
    return (
      <section className="panel ledger-panel" aria-label="Evidence register">
        <div className="ledger-heading">
          <div><p className="eyebrow">LOCAL EVIDENCE REGISTER</p><h2>Source inventory</h2></div>
          <div className="segmented-control ledger-tabs" role="group" aria-label="Evidence categories">
            {(["sources", "runs", "incidents"] as LedgerTab[]).map((tab) => (
              <button key={tab} type="button" aria-pressed={ledgerTab === tab} className={ledgerTab === tab ? "active" : ""} onClick={() => setLedgerTab(tab)}>{tab}</button>
            ))}
          </div>
        </div>
        {ledgerTab === "sources" ? (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Project</th><th>Integration surface</th><th>Repository / identity</th><th>Runtime</th><th>Checked</th></tr></thead>
              <tbody>
                {visibleSources.map((source) => (
                  <tr key={source.id} className={projectFilter === source.id ? "selected-row" : ""}>
                    <td><button type="button" className="project-link" onClick={() => setProjectFilter(source.id)}><SourceIcon source={source} /><span>{source.shortName}<small>{source.name}</small></span></button></td>
                    <td><span className="table-emphasis">{source.integration}</span><small className="cell-subtext">{source.evidence}</small></td>
                    <td><span className="mono-value">{source.repository}</span><small className="cell-subtext">{source.head}</small></td>
                    <td><StatusLabel>{source.runtime}</StatusLabel></td>
                    <td className="date-cell">{source.checked}</td>
                  </tr>
                ))}
                {visibleSources.length === 0 && <tr><td colSpan={5} className="table-empty">No source records match this search.</td></tr>}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyModule
            glyph={ledgerTab === "runs" ? "∅" : "△"}
            title={ledgerTab === "runs" ? "No run artifacts accepted" : "No verified incidents"}
            body={ledgerTab === "runs" ? "No run or replay instance was eligible in the QO-M000 read surface." : "No incident artifact with a source timestamp and evidence reference has been imported."}
          />
        )}
      </section>
    );
  }

  function renderSettings() {
    const paletteControls: { key: keyof ChartPalette; label: string }[] = [
      { key: "up", label: "Rising series" },
      { key: "down", label: "Falling series" },
      { key: "polymarket", label: "Polymarket series" },
      { key: "options", label: "Options series" },
    ];
    return (
      <div className="settings-grid">
        <section className="panel settings-panel">
          <div className="panel-heading"><div><p className="eyebrow">DISPLAY</p><h2>Theme</h2></div><span className="setting-index">01</span></div>
          <p className="settings-help">Choose the warm light workspace or neutral graphite dark workspace. Preference is stored in this browser.</p>
          <div className="theme-options">
            {(["light", "dark"] as ThemeMode[]).map((mode) => (
              <button key={mode} type="button" className={`theme-choice ${theme === mode ? "selected" : ""}`} aria-pressed={theme === mode} onClick={() => changeTheme(mode)}>
                <span className={`theme-preview ${mode}`} aria-hidden="true"><i /><i /><i /></span>
                <span>{mode === "light" ? "Warm light" : "Graphite dark"}</span>
                {theme === mode && <StatusLabel tone="verified">ACTIVE</StatusLabel>}
              </button>
            ))}
          </div>
        </section>
        <section className="panel settings-panel">
          <div className="panel-heading"><div><p className="eyebrow">CHART SERIES</p><h2>Color palette</h2></div><span className="setting-index">02</span></div>
          <p className="settings-help">Series colors are visual preferences only. Status and data truth always use text and labels.</p>
          <div className="color-controls">
            {paletteControls.map(({ key, label }) => (
              <label key={key} className="color-control">
                <span><i className="color-swatch" style={{ backgroundColor: currentPalette[key] }} />{label}</span>
                <input type="color" value={currentPalette[key]} aria-label={`${label} color`} onChange={(event) => updateChartColor(key, event.target.value)} />
                <code>{currentPalette[key]}</code>
              </label>
            ))}
          </div>
          <button type="button" className="text-button reset-button" onClick={resetChartColors}>Reset to locked defaults <span aria-hidden="true">↺</span></button>
        </section>
        <section className="panel settings-panel safety-panel">
          <div className="panel-heading"><div><p className="eyebrow">SOURCE POLICY</p><h2>Read-only by design</h2></div><span className="safety-symbol" aria-hidden="true">◇</span></div>
          <p className="settings-help">One allowlisted read-only adapter reads a Futures governance status document. There is no market or runtime adapter, order endpoint, wallet, or credential connection. Browser preferences do not modify source projects.</p>
          <div className="safety-lines"><span>RUNTIME DATA FEEDS <strong>0</strong></span><span>ORDER ACTIONS <strong>NOT AVAILABLE</strong></span><span>RUNTIME CLAIMS <strong>UNKNOWN</strong></span></div>
        </section>
      </div>
    );
  }

  function renderMissionStatus() {
    const missions = [
      { id: "QO-M000", title: "Source truth & harness reconciliation", status: "PASS", detail: "Source map complete · no engine data connection" },
      { id: "QO-M010", title: "Next.js foundation & locked design", status: "PASS", detail: "Local UI shell and focused checks verified" },
      { id: "QO-M020", title: "First verified data integration", status: "PASS", detail: "Governance-only source path verified · runtime remains UNKNOWN" },
    ];
    return (
      <section className="panel mission-panel">
        <div className="panel-heading"><div><p className="eyebrow">MISSIONCTL · LOCAL METADATA</p><h2>Authorized foundation scope</h2></div><StatusLabel tone="muted">NO AUTO-RUN</StatusLabel></div>
        <p className="inspector-summary">These are project harness notes for this implementation snapshot. They do not indicate source-engine activity.</p>
        <div className="mission-list">
          {missions.map((mission) => (
            <div className="mission-row" key={mission.id}>
              <span className="mission-code">{mission.id}</span>
              <span className="mission-copy"><strong>{mission.title}</strong><small>{mission.detail}</small></span>
              <StatusLabel tone={mission.status === "PASS" ? "verified" : "unknown"}>{mission.status}</StatusLabel>
            </div>
          ))}
        </div>
      </section>
    );
  }

  function renderReportReferences() {
    return (
      <section className="panel report-panel">
        <div className="panel-heading"><div><p className="eyebrow">REPORT INDEX</p><h2>Accepted local evidence</h2></div><span className="source-stamp">QO-M000</span></div>
        <div className="report-reference"><span className="report-mark" aria-hidden="true">▤</span><span><strong>Source Truth & Harness Reconciliation</strong><small>missions/QO-M000/MISSION_REPORT.md</small></span><StatusLabel tone="verified">PASS</StatusLabel></div>
        <div className="report-reference"><span className="report-mark" aria-hidden="true">⌗</span><span><strong>Integration matrix</strong><small>docs/INTEGRATION_MATRIX.md · repository/document evidence only</small></span><StatusLabel tone="muted">SOURCE MAP</StatusLabel></div>
        <p className="report-note">Futures workflow closure does not verify the older report&apos;s remote verification or deliverables. Runtime health and trading results remain UNKNOWN.</p>
      </section>
    );
  }

  function renderSectionContent() {
    if (section === "settings") return renderSettings();
    if (section === "missions") return renderMissionStatus();
    if (section === "reports") return renderReportReferences();
    if (section === "overview" || section === "terminal") {
      return <>{section === "overview" && renderWorkflowEvidence()}{renderChartWorkspace()}{renderSourceLedger()}</>;
    }
    const empty = EMPTY_MESSAGES[section];
    return empty ? <section className="panel standalone-empty"><EmptyModule glyph={section === "incidents" ? "△" : "∅"} title={empty.title} body={empty.body} /></section> : null;
  }

  const currentPage = SECTION_COPY[section];

  return (
    <div className="application" data-theme={theme} style={colorStyle}>
      <header className="app-header">
        <a href="#main-content" className="brand-lockup" aria-label="Quant Observatory home">
          <span className="brand-emblem" aria-hidden="true"><i /><i /><i /><i /></span>
          <span className="brand-copy"><strong>QUANT OBSERVATORY</strong><small>LOCAL · READ-ONLY RESEARCH</small></span>
        </a>
        <div className="header-context"><span className="context-label">WORKSPACE</span><span className="workspace-name">Research monitor</span></div>
        <label className="project-select-wrap"><span className="context-label">PROJECT</span>
          <select aria-label="Filter by project" value={projectFilter} onChange={(event) => setProjectFilter(event.target.value as ProjectFilter)}>
            <option value="all">All engines</option>
            <option value="futures">Futures</option>
            <option value="polymarket">Polymarket</option>
            <option value="ov1">OV1 / Options</option>
          </select>
        </label>
        <div className="global-search">
          <span aria-hidden="true">⌕</span>
          <input ref={searchRef} type="search" aria-label="Search source inventory" placeholder="Search projects, evidence, HEAD…" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} />
          <kbd>Ctrl K</kbd>
        </div>
        <div className="header-right">
          <span className="connection-state"><i aria-hidden="true" /> NO VERIFIED FEED</span>
          <button type="button" className="export-button" aria-label="Export source inventory" title="Export source inventory" onClick={exportSourceSnapshot}><span aria-hidden="true">⇩</span><span>Export</span></button>
          <button type="button" className={`icon-button ${section === "settings" ? "active" : ""}`} aria-label="Open settings" title="Settings" onClick={() => setSection("settings")}>⚙</button>
          <div className="theme-toggle" role="group" aria-label="Color theme">
            <button type="button" aria-label="Use light theme" aria-pressed={theme === "light"} className={theme === "light" ? "active" : ""} onClick={() => changeTheme("light")}>☼</button>
            <button type="button" aria-label="Use dark theme" aria-pressed={theme === "dark"} className={theme === "dark" ? "active" : ""} onClick={() => changeTheme("dark")}>☾</button>
          </div>
        </div>
      </header>

      <div className="app-layout">
        <aside className="side-rail" aria-label="Primary navigation">
          <p className="rail-label">MENU</p>
          <nav className="primary-nav">
            {NAV_ITEMS.map((item) => (
              <button type="button" key={item.id} className={`nav-item ${section === item.id ? "active" : ""}`} aria-label={item.label} title={item.label} aria-current={section === item.id ? "page" : undefined} onClick={() => setSection(item.id)}>
                <span className="nav-glyph" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
                {item.id === "incidents" && <span className="nav-count">0</span>}
              </button>
            ))}
          </nav>
          <div className="rail-divider" />
          <p className="rail-label">PROJECTS</p>
          <div className="project-nav">
            {SOURCES.map((source) => (
              <button type="button" key={source.id} className={`project-nav-item ${projectFilter === source.id ? "selected" : ""}`} onClick={() => setProjectFilter(projectFilter === source.id ? "all" : source.id)}>
                <span className={`project-dot ${source.id}`} aria-hidden="true" />{source.shortName}<span className="project-state-mark" aria-hidden="true">·</span>
              </button>
            ))}
          </div>
          <div className="rail-spacer" />
          <div className="rail-status">
            <div className="rail-status-heading"><span className="pulse-square" aria-hidden="true" />LOCAL STATUS</div>
            <p>Data feeds <strong>UNKNOWN</strong></p>
            <p>Trading engines <strong>NOT CONNECTED</strong></p>
            <p>Last inventory <strong>{REVIEWED_AT}</strong></p>
          </div>
          <div className="rail-footnote">NO ORDERS · NO CREDENTIALS<br />EVIDENCE FIRST</div>
        </aside>

        <main id="main-content" className="main-content">
          <section className="page-mast">
            <div className="mast-pattern" aria-hidden="true"><span>Q</span><span>O</span><span>·</span><span>R</span><span>·</span><span>0</span><span>1</span></div>
            <div className="mast-title"><p className="eyebrow">{currentPage.kicker}</p><h1>{currentPage.title}<span className="title-block" aria-hidden="true" /></h1><p>{currentPage.description}</p></div>
            <div className="mast-right"><span className="date-stamp">SOURCE INVENTORY · {REVIEWED_AT}</span><span className="mast-quote">“Evidence before<br />interpretation.”</span></div>
          </section>

          <section className="source-strip" aria-label="Engine source status">
            {SOURCES.map((source) => (
              <button type="button" key={source.id} className={`source-strip-item ${projectFilter === source.id ? "selected" : ""}`} onClick={() => setProjectFilter(projectFilter === source.id ? "all" : source.id)} aria-pressed={projectFilter === source.id}>
                <span className="source-strip-top"><SourceIcon source={source} /><span className="source-name">{source.shortName}<small>{source.id === "ov1" ? "identity not verified" : source.id === "futures" ? "governance only" : "schemas only"}</small></span><StatusLabel>{source.runtime}</StatusLabel></span>
                <span className="source-strip-bottom"><span>{source.integration}</span><span className="source-check">CHECKED {source.checked}</span></span>
              </button>
            ))}
          </section>

          {section !== "overview" && section !== "terminal" && section !== "settings" && section !== "missions" && section !== "reports" && (
            <div className="section-unknown-banner"><span aria-hidden="true">◇</span> NO CONNECTED SOURCE DATA <small>Empty state · no demonstration values</small></div>
          )}
          {renderSectionContent()}

          <footer className="app-footer"><span>QUANT OBSERVATORY · LOCAL FOUNDATION</span><span>Repository and document evidence only · runtime and trading outcomes UNKNOWN</span><span>QO-M000 · {REVIEWED_AT}</span></footer>
        </main>
      </div>
    </div>
  );
}
