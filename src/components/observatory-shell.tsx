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
  createGlobalMonitorErrorResponse,
  validateEngineMonitorStatus,
  validateGlobalMonitorResponse,
} from "@/lib/global-monitor-contract.js";
import { buildSourceInventoryExport } from "@/lib/source-inventory-export.js";
import { parseNavigationState, serializeNavigationState } from "@/lib/navigation-state.js";
import { validateReportIndex } from "@/lib/reporting-contract.js";
import { validateMissionCenterSnapshot } from "@/lib/mission-center-contract.js";
import { deriveIncidents } from "@/lib/diagnostics-model.js";
import IncidentCenter from "@/components/incident-center";
import MissionCenter, { type MissionCenterReadState } from "@/components/mission-center";
import MarketDataExplorer from "@/components/market-data-explorer";
import ResearchLabWorkspace from "@/components/research-lab-workspace";
import ResearchWorkspaces, { type ReportIndexReadState } from "@/components/research-workspaces";
import {
  DEFAULT_DISPLAY_PREFERENCES,
  DISPLAY_DENSITIES,
  DISPLAY_TIME_ZONES,
  LOCKED_PALETTES,
  createPreferenceStore,
  normalizePalette,
  parseDisplayPreferences,
  parsePaletteMapPreference,
  resolveTheme,
} from "@/lib/preferences.js";
import { formatDisplayTimestamp } from "@/lib/time-display.js";

type ThemeMode = "light" | "dark";
type ProjectId = "futures" | "polymarket" | "ov1";
type ProjectFilter = "all" | ProjectId;
type SectionId =
  | "overview"
  | "terminal"
  | "replay"
  | "research-lab"
  | "analytics"
  | "journal"
  | "incidents"
  | "missions"
  | "reports"
  | "market-data"
  | "settings";
type LedgerTab = "sources" | "runs" | "incidents";
type WorkspaceTab = "chart" | "evidence";
type ChartPalette = { up: string; down: string; polymarket: string; options: string };
type GlobalMonitorResponse = ReturnType<typeof validateGlobalMonitorResponse>;
type EngineMonitorStatus = ReturnType<typeof validateEngineMonitorStatus>;
type GlobalMonitorReadState = { status: "loading" } | { status: "ready"; response: GlobalMonitorResponse } | { status: "error"; observedAtUtc: string };

type SourceRecord = {
  id: ProjectId;
  name: string;
  shortName: string;
  marker: string;
  scope: string;
};

const STORAGE_THEME = "qo-theme";
const STORAGE_PALETTE = "qo-chart-palettes";
const STORAGE_DISPLAY = "qo-display-preferences";
const PREFERENCE_EVENT = "qo-preferences-update";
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
    scope: "Governance document only",
  },
  {
    id: "polymarket",
    name: "Polymarket EV Inventory Engine",
    shortName: "Polymarket",
    marker: "P",
    scope: "README and schemas only",
  },
  {
    id: "ov1",
    name: "OV1 Adaptive Volatility Quant",
    shortName: "OV1 Options",
    marker: "O",
    scope: "No verified source identity",
  },
];

const MONITOR_REASON_COPY: Record<string, string> = {
  NO_APPROVED_STATUS_ARTIFACT: "README and schema contracts are verified. No approved current workflow or research status artifact was read.",
  SOURCE_IDENTITY_UNKNOWN: "No approved OV1 repository identity or read surface is recorded in the current source inventory.",
  SOURCE_NOT_FOUND: "The approved source root is unavailable. No status claim is returned.",
  SOURCE_UNAVAILABLE: "The source could not be read safely. No status claim is returned.",
  SOURCE_UNSAFE: "The source path failed its fixed-root safety check.",
  SOURCE_NOT_CLEAN: "The Futures worktree is not clean; its status evidence is blocked.",
  SOURCE_IDENTITY_INVALID: "Repository identity, branch, or revision did not match the approved source contract.",
  SOURCE_UNTRACKED: "An approved evidence file is not present in the committed source tree.",
  SOURCE_TOO_LARGE: "An approved evidence file exceeded the read limit.",
  SOURCE_CHANGED: "Source revision or evidence bytes changed during verification.",
  SOURCE_SUBMODULES_PRESENT: "The Futures repository contains indexed submodules; nested worktrees were not inspected.",
  ARTIFACT_INVALID: "An approved source artifact did not match its documented contract.",
  GIT_UNAVAILABLE: "Git verification could not run.",
  ADAPTER_ERROR: "The source adapter failed. No status claim is returned.",
  ROUTE_ERROR: "The global status route failed. No source status is inferred.",
};

const NAV_ITEMS: { id: SectionId; label: string; icon: string }[] = [
  { id: "overview", label: "Overview", icon: "▦" },
  { id: "terminal", label: "Trading Terminal", icon: "⌁" },
  { id: "replay", label: "Replay & Backtest", icon: "▷" },
  { id: "research-lab", label: "Research Lab", icon: "⌁" },
  { id: "analytics", label: "Analytics", icon: "⌖" },
  { id: "journal", label: "Trade Journal", icon: "≡" },
  { id: "incidents", label: "Incidents", icon: "△" },
  { id: "missions", label: "AI Missions", icon: "⌘" },
  { id: "reports", label: "Reports", icon: "▤" },
  { id: "market-data", label: "Market Data", icon: "▥" },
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
    kicker: "HISTORICAL RESEARCH / NO ORDER EXECUTION",
    description: "Inspect the verified public historical market series. No live feed, order entry, or engine activity is connected.",
  },
  replay: {
    title: "Replay & Backtest",
    kicker: "SOURCE-BOUND RESEARCH",
    description: "No accepted replay or backtest artifact is available in the current source inventory.",
  },
  "research-lab": {
    title: "Research Lab",
    kicker: "HYPOTHETICAL OFFLINE SIMULATION",
    description: "Run explicit experiments against the pinned historical market sample. Results are hypothetical, local, and separate from engine status and Strategy Replay.",
  },
  analytics: {
    title: "Analytics",
    kicker: "COMPARABILITY FIRST",
    description: "Engine performance requires comparable, source-backed runs and remains UNKNOWN. Historical public-market statistics are shown separately.",
  },
  journal: {
    title: "Trade Journal",
    kicker: "EVENTS / SOURCE REFERENCES",
    description: "A journal row requires an eligible event instance; an empty Observatory journal does not mean no trades occurred.",
  },
  incidents: {
    title: "Incidents",
    kicker: "EVIDENCE-BACKED ONLY",
    description: "Observed conditions are derived from validated source and local report records; UNKNOWN remains separate.",
  },
  missions: {
    title: "AI Missions",
    kicker: "LOCAL HARNESS METADATA",
    description: "This view reports local mission metadata only. It does not launch agents or control engines.",
  },
  reports: {
    title: "Reports",
    kicker: "LOCAL EVIDENCE REGISTER",
    description: "Mission and project report files are hashed from a fixed local allowlist; declared status remains separate from file integrity.",
  },
  "market-data": {
    title: "Market Data Explorer",
    kicker: "PUBLIC HISTORICAL MARKET DATA / MARKET ONLY",
    description: "Thirty verified UTC days of historical BTCUSDT Futures candles, kept separate from engine status and strategy Replay.",
  },
  settings: {
    title: "Settings",
    kicker: "LOCAL DISPLAY PREFERENCES",
    description: "Theme, density, and clock display are stored in this browser and do not alter source truth.",
  },
};

function StatusLabel({ children, tone = "unknown" }: { children: ReactNode; tone?: "unknown" | "muted" | "verified" | "stale" | "blocked" | "error" }) {
  return <span className={`status-label status-${tone}`}>{children}</span>;
}

function statusTone(status: string | undefined): "unknown" | "verified" | "stale" | "blocked" | "error" {
  if (status === "VERIFIED") return "verified";
  if (status === "STALE") return "stale";
  if (status === "ERROR") return "error";
  if (status === "BLOCKED") return "blocked";
  return "unknown";
}

function formatMonitorTimestamp(value: string | null | undefined, timeZone = "UTC") {
  if (!value) return "NOT OBSERVED";
  return formatDisplayTimestamp(value, timeZone);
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
  const storedDisplayPreferences = useSyncExternalStore(subscribePreferences, () => readPreference(STORAGE_DISPLAY), getServerPreference);
  const theme = resolveTheme(storedTheme);
  const paletteByTheme = useMemo(() => parsePaletteMapPreference(storedPalette), [storedPalette]);
  const displayPreferences = useMemo(() => parseDisplayPreferences(storedDisplayPreferences), [storedDisplayPreferences]);
  const [section, setSection] = useState<SectionId>("overview");
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [ledgerTab, setLedgerTab] = useState<LedgerTab>("sources");
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("chart");
  const [monitorRead, setMonitorRead] = useState<GlobalMonitorReadState>({ status: "loading" });
  const [reportRead, setReportRead] = useState<ReportIndexReadState>({ status: "idle" });
  const [missionRead, setMissionRead] = useState<MissionCenterReadState>({ status: "idle" });
  const [monitorReload, setMonitorReload] = useState(0);
  const [reportReload, setReportReload] = useState(0);
  const [missionReload, setMissionReload] = useState(0);
  const [buildIdentity, setBuildIdentity] = useState<{ status: "loading" | "unknown" | "verified"; version?: string; build_id?: string; source_head?: string; dirty_at_build?: boolean; built_at_utc?: string; port?: number; process_id?: number; reason_code?: string }>({ status: "loading" });
  const searchRef = useRef<HTMLInputElement>(null);
  const activeNavRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const restoreFromUrl = () => {
      const state = parseNavigationState(window.location.href);
      setSection(state.section as SectionId);
      setProjectFilter(state.projectFilter as ProjectFilter);
      setSearchQuery(state.searchQuery);
      const canonicalUrl = serializeNavigationState(window.location.href, state);
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (canonicalUrl !== currentUrl) window.history.replaceState(null, "", canonicalUrl);
    };

    restoreFromUrl();
    window.addEventListener("popstate", restoreFromUrl);
    return () => window.removeEventListener("popstate", restoreFromUrl);
  }, []);

  useEffect(() => {
    const revealActiveNavItem = () => activeNavRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    revealActiveNavItem();
    window.addEventListener("resize", revealActiveNavItem);
    return () => window.removeEventListener("resize", revealActiveNavItem);
  }, [section]);

  useEffect(() => {
    let active = true;
    fetch("/api/global-status", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Global status route unavailable.");
        return response.json();
      })
      .then((payload: unknown) => validateGlobalMonitorResponse(payload))
      .then((response) => {
        if (active) setMonitorRead({ status: "ready", response });
      })
      .catch(() => {
        if (active) setMonitorRead({ status: "error", observedAtUtc: new Date().toISOString() });
      });
    return () => { active = false; };
  }, [monitorReload]);

  useEffect(() => {
    if (section !== "replay" && section !== "reports" && section !== "incidents" && section !== "missions") return;
    let active = true;
    const controller = new AbortController();
    fetch("/api/reporting-workspace", { cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Local report index unavailable.");
        return response.json();
      })
      .then((payload: unknown) => validateReportIndex(payload))
      .then((index) => {
        if (active) setReportRead({ status: "ready", index });
      })
      .catch(() => {
        if (active) setReportRead({ status: "error", observedAtUtc: new Date().toISOString() });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [section, reportReload]);

  useEffect(() => {
    if (section !== "incidents" && section !== "missions") return;
    let active = true;
    const controller = new AbortController();
    fetch("/api/mission-center", { cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Local mission metadata unavailable.");
        return response.json();
      })
      .then((payload: unknown) => validateMissionCenterSnapshot(payload))
      .then((snapshot) => {
        if (active) setMissionRead({ status: "ready", snapshot });
      })
      .catch(() => {
        if (active) setMissionRead({ status: "error", observedAtUtc: new Date().toISOString() });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [section, missionReload]);

  useEffect(() => {
    let active = true;
    fetch("/api/build-identity", { cache: "no-store" })
      .then(async (response) => {
        const payload: unknown = await response.json();
        if (!response.ok || !payload || typeof payload !== "object") throw new Error("BUILD IDENTITY UNKNOWN");
        return payload as { status?: string; version?: string; build_id?: string; source_head?: string; dirty_at_build?: boolean; built_at_utc?: string; port?: number; process_id?: number; reason_code?: string };
      })
      .then((payload) => {
        if (!active) return;
        if (payload.status === "VERIFIED" && typeof payload.version === "string" && typeof payload.build_id === "string") {
          setBuildIdentity({ status: "verified", version: payload.version, build_id: payload.build_id, source_head: payload.source_head, dirty_at_build: payload.dirty_at_build, built_at_utc: payload.built_at_utc, port: payload.port, process_id: payload.process_id });
        } else {
          setBuildIdentity({ status: "unknown", version: payload.version, reason_code: payload.reason_code ?? "BUILD_IDENTITY_UNKNOWN" });
        }
      })
      .catch(() => { if (active) setBuildIdentity({ status: "unknown", reason_code: "BUILD_IDENTITY_UNKNOWN" }); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape" && document.activeElement === searchRef.current) {
        const currentNavigation = parseNavigationState(window.location.href);
        const href = serializeNavigationState(window.location.href, { ...currentNavigation, searchQuery: "" });
        window.history.replaceState(null, "", href);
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

  const monitorByProject = useMemo(() => {
    if (monitorRead.status !== "ready") return null;
    return Object.fromEntries(monitorRead.response.projects.map((project) => [project.project_id, project])) as Record<ProjectId, EngineMonitorStatus>;
  }, [monitorRead]);

  const currentIncidents = useMemo(() => deriveIncidents({ monitor: monitorRead, reports: reportRead, missions: missionRead }), [monitorRead, reportRead, missionRead]);
  const incidentInputsSettled = [monitorRead.status, reportRead.status, missionRead.status]
    .every((status) => status === "ready" || status === "error");
  const incidentNavCount = incidentInputsSettled ? String(currentIncidents.length) : "?";

  const visibleSources = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    return SOURCES.filter((source) => projectFilter === "all" || source.id === projectFilter).filter((source) => {
      if (!query) return true;
      const monitor = monitorByProject?.[source.id];
      return [
        source.name,
        source.shortName,
        source.scope,
        monitor?.status,
        monitor?.source_validation_status,
        monitor?.workflow_state,
        monitor?.research_status,
        monitor?.freshness_status,
        monitor?.runtime_status,
        monitor?.repository?.head,
        monitor?.reason_code,
        ...(monitor?.evidence_refs.map((evidence) => `${evidence.path} ${evidence.sha256}`) ?? []),
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query);
    });
  }, [monitorByProject, projectFilter, searchQuery]);

  const selectedSource = projectFilter === "all" ? null : SOURCES.find((source) => source.id === projectFilter) ?? null;

  function projectStatus(projectId: ProjectId) {
    return monitorByProject?.[projectId] ?? null;
  }

  function displayedProjectStatus(projectId: ProjectId) {
    if (monitorRead.status === "loading") return "CHECKING";
    if (monitorRead.status === "error") return "UNKNOWN";
    return projectStatus(projectId)?.status ?? "UNKNOWN";
  }

  function displayedSourceValidation(projectId: ProjectId) {
    if (monitorRead.status === "loading") return "CHECKING";
    if (monitorRead.status === "error") return "UNKNOWN";
    return projectStatus(projectId)?.source_validation_status ?? "UNKNOWN";
  }

  function projectEvidenceSummary(record: EngineMonitorStatus | null) {
    if (monitorRead.status === "loading") return "Checking fixed read-only source paths.";
    if (monitorRead.status === "error") return "Global status request failed; no source state is inferred.";
    if (record?.reason_code) return MONITOR_REASON_COPY[record.reason_code] ?? "Source status is not established.";
    if (record?.project_id === "futures") return "Verified workflow document only. It does not establish the older report, research gates, runtime, market state, or outcomes.";
    return "Verified source artifacts are available; no workflow or research status is established.";
  }

  function projectScopeLabel(source: SourceRecord) {
    if (source.id === "futures") return "Workflow document";
    if (source.id === "polymarket") return "README + schema contracts";
    return "Source identity unknown";
  }

  function changeTheme(nextTheme: ThemeMode) {
    writePreference(STORAGE_THEME, nextTheme);
  }

  function changeDisplayPreference(key: "density" | "timeZone", value: string) {
    const next = parseDisplayPreferences(JSON.stringify({ ...displayPreferences, [key]: value }));
    writePreference(STORAGE_DISPLAY, JSON.stringify(next));
  }

  function updateUrl(state: { section: SectionId; projectFilter: ProjectFilter; searchQuery: string }, replace = false) {
    const href = serializeNavigationState(window.location.href, state);
    if (replace) window.history.replaceState(null, "", href);
    else window.history.pushState(null, "", href);
  }

  function navigateToSection(nextSection: SectionId, nextSearchQuery = searchQuery) {
    if (section === nextSection && searchQuery === nextSearchQuery) return;
    updateUrl({ section: nextSection, projectFilter, searchQuery: nextSearchQuery });
    setSection(nextSection);
    setSearchQuery(nextSearchQuery);
    if (nextSection === "replay" || nextSection === "reports" || nextSection === "incidents" || nextSection === "missions") {
      setReportRead({ status: "loading" });
    }
    if (nextSection === "incidents" || nextSection === "missions") setMissionRead({ status: "loading" });
  }

  function selectProjectFilter(nextProject: ProjectFilter) {
    if (projectFilter === nextProject) return;
    updateUrl({ section, projectFilter: nextProject, searchQuery });
    setProjectFilter(nextProject);
  }

  function toggleProjectFilter(projectId: ProjectId) {
    selectProjectFilter(projectFilter === projectId ? "all" : projectId);
  }

  function updateSearchQuery(nextSearchQuery: string) {
    updateUrl({ section, projectFilter, searchQuery: nextSearchQuery }, true);
    setSearchQuery(nextSearchQuery);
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

  function resetAllPreferences() {
    writePreference(STORAGE_THEME, "light");
    writePreference(STORAGE_PALETTE, JSON.stringify(LOCKED_PALETTES));
    writePreference(STORAGE_DISPLAY, JSON.stringify(DEFAULT_DISPLAY_PREFERENCES));
  }

  function exportSourceSnapshot() {
    const monitorEvidence = monitorRead.status === "ready"
      ? monitorRead.response
      : createGlobalMonitorErrorResponse();
    const payload = buildSourceInventoryExport({
      exportedAt: new Date().toISOString(),
      selectedProject: projectFilter,
      monitorEvidence,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "quant-observatory-source-inventory.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function renderGlobalStatusNotice() {
    const response = monitorRead.status === "ready" ? monitorRead.response : null;
    const checkedAt = response?.checked_at_utc ?? null;
    const verifiedWorkflows = response?.projects.filter((project) => project.workflow_state !== "UNKNOWN").length ?? 0;
    const researchRecords = response?.projects.filter((project) => project.research_status !== "UNKNOWN").length ?? 0;
    return (
      <div className={`global-monitor-notice ${monitorRead.status === "error" ? "notice-error" : ""}`} role="status" aria-live="polite" aria-atomic="true">
        <span className="square-marker" aria-hidden="true" />
        {monitorRead.status === "loading" ? (
          <p>Checking fixed read-only sources. No runtime, market, or outcome data is loaded.</p>
        ) : monitorRead.status === "error" ? (
          <><p><StatusLabel tone="error">ERROR</StatusLabel> <strong>Global monitor unavailable.</strong> The request failed; per-engine source state remains UNKNOWN.</p><button type="button" className="text-button" onClick={retryGlobalMonitor}>Retry source check</button></>
        ) : (
          <p>
            Observatory check <time dateTime={checkedAt ?? undefined}>{formatMonitorTimestamp(checkedAt, displayPreferences.timeZone)}</time> ·
            {` ${verifiedWorkflows} workflow record${verifiedWorkflows === 1 ? "" : "s"} and ${researchRecords} research status record${researchRecords === 1 ? "" : "s"}. `}
            Source freshness and runtime remain separate; UNKNOWN is preserved where evidence is absent.
          </p>
        )}
      </div>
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
            <span className="source-stamp">OBSERVATORY · {monitorRead.status === "ready" ? formatMonitorTimestamp(monitorRead.response.checked_at_utc, displayPreferences.timeZone) : monitorRead.status === "loading" ? "CHECKING" : "ERROR"}</span>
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
                <button key={source.id} type="button" className="evidence-map-row" onClick={() => selectProjectFilter(source.id)}>
                  <SourceIcon source={source} />
                  <span className="evidence-map-copy"><strong>{source.name}</strong><small>{projectScopeLabel(source)} · workflow {projectStatus(source.id)?.workflow_state ?? "UNKNOWN"} · research {projectStatus(source.id)?.research_status ?? "UNKNOWN"}</small></span>
                  <StatusLabel tone={statusTone(displayedProjectStatus(source.id))}>{displayedProjectStatus(source.id)}</StatusLabel>
                </button>
              ))}
              {visibleSources.length === 0 && <p className="table-empty">No source records match this search.</p>}
            </div>
          )}
        </article>

        <aside className="panel inspector-panel" aria-label="Selected source evidence">
          <div className="panel-heading compact-heading">
            <div><p className="eyebrow">SOURCE INSPECTOR</p><h2>{selectedSource ? selectedSource.shortName : "All engines"}</h2></div>
            <StatusLabel tone={selectedSource ? statusTone(displayedProjectStatus(selectedSource.id)) : "unknown"}>
              {selectedSource ? displayedProjectStatus(selectedSource.id) : "3 PROJECTS"}
            </StatusLabel>
          </div>
          {selectedSource ? (
            (() => {
              const monitor = projectStatus(selectedSource.id);
              const displayedStatus = displayedProjectStatus(selectedSource.id);
              const repository = monitor?.repository;
              return (
                <>
                  <p className="inspector-summary">{projectEvidenceSummary(monitor)}</p>
                  <dl className="evidence-list">
                    <div><dt>Scope</dt><dd>{selectedSource.scope}</dd></div>
                    <div><dt>Overall status</dt><dd><StatusLabel tone={statusTone(displayedStatus)}>{displayedStatus}</StatusLabel></dd></div>
                    <div><dt>Source integrity</dt><dd><StatusLabel tone={statusTone(displayedSourceValidation(selectedSource.id))}>{displayedSourceValidation(selectedSource.id)}</StatusLabel></dd></div>
                    <div><dt>Documented state</dt><dd>{monitor?.documented_project_state ?? "UNKNOWN"}</dd></div>
                    <div><dt>Workflow</dt><dd>{monitor?.workflow_state ?? "UNKNOWN"}</dd></div>
                    <div><dt>Workflow task</dt><dd className="mono-value">{monitor?.workflow_task_id ?? "NOT AVAILABLE"}</dd></div>
                    <div><dt>Research</dt><dd>{monitor?.research_status ?? "UNKNOWN"}</dd></div>
                    <div><dt>Source freshness</dt><dd><StatusLabel tone={statusTone(monitor?.freshness_status)}>{monitor?.freshness_status ?? "UNKNOWN"}</StatusLabel></dd></div>
                    <div><dt>Runtime</dt><dd><StatusLabel>{monitor?.runtime_status ?? "UNKNOWN"}</StatusLabel></dd></div>
                    <div><dt>Source time</dt><dd className="mono-value">{monitor?.source_timestamp_utc ?? (monitor?.project_id === "ov1" ? "UNKNOWN · no approved source" : monitor ? "UNKNOWN · absent from approved artifact" : "UNKNOWN · source not observed")}</dd></div>
                    <div><dt>Repository</dt><dd className="mono-value">{repository ? `${repository.source_id} · ${repository.branch}` : "UNKNOWN"}</dd></div>
                    <div><dt>Repository HEAD</dt><dd className="mono-value">{repository?.head ?? "UNKNOWN"}</dd></div>
                    <div><dt>Observed by app</dt><dd className="mono-value">{formatMonitorTimestamp(monitor?.observed_at_utc, displayPreferences.timeZone)}</dd></div>
                    <div><dt>Blocker</dt><dd>{monitorRead.status === "error" ? projectEvidenceSummary(monitor) : monitor?.reason_code ? projectEvidenceSummary(monitor) : "No blocker recorded for this verified workflow claim."}</dd></div>
                  </dl>
                  <div className="evidence-ref-list">
                    <p className="eyebrow">VERIFIED SOURCE REFERENCES</p>
                    {monitor?.evidence_refs.length ? monitor.evidence_refs.map((reference) => (
                      <div key={reference.path} className="evidence-ref-row">
                        <span>{reference.role}</span>
                        <code>{reference.path}</code>
                        <code>{reference.sha256}</code>
                      </div>
                    )) : <p className="evidence-ref-empty">No verified source artifact reference is available.</p>}
                  </div>
                  <div className="workspace-evidence-actions">
                    <button type="button" className="text-button" onClick={() => navigateToSection("incidents")}>Open Incident Center</button>
                    <button type="button" className="text-button" onClick={() => navigateToSection("reports", "Integration Matrix")}>Open integration report</button>
                  </div>
                </>
              );
            })()
          ) : (
            <>
              <p className="inspector-summary">Three projects are listed. Select one to inspect source evidence, workflow/research status, freshness, runtime, and blockers separately.</p>
              <div className="connection-count"><strong>0</strong><span>verified runtime feeds</span></div>
              <p className="inspector-note">Repository and schema evidence is not runtime or research evidence. No market data, performance, orders, fills, or outcomes are loaded.</p>
            </>
          )}
          <div className="inspector-footer"><span className="square-marker" aria-hidden="true" /> OBSERVATORY CHECK · {monitorRead.status === "ready" ? formatMonitorTimestamp(monitorRead.response.checked_at_utc, displayPreferences.timeZone) : monitorRead.status === "loading" ? "CHECKING" : "ERROR"}</div>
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
          <div className="table-scroll source-table-scroll" role="region" aria-label="Scrollable source inventory table" tabIndex={0}>
            <table>
              <thead><tr><th>Project</th><th>Source evidence</th><th>Workflow</th><th>Research</th><th>Freshness</th><th>Runtime</th><th>App observation</th></tr></thead>
              <tbody>
                {visibleSources.map((source) => (
                  (() => {
                    const monitor = projectStatus(source.id);
                    return (
                      <tr key={source.id} className={projectFilter === source.id ? "selected-row" : ""}>
                        <td><button type="button" className="project-link" onClick={() => selectProjectFilter(source.id)}><SourceIcon source={source} /><span>{source.shortName}<small>{source.name}</small></span></button></td>
                        <td><StatusLabel tone={statusTone(displayedSourceValidation(source.id))}>{displayedSourceValidation(source.id)}</StatusLabel><small className="cell-subtext">{monitor?.evidence_refs.length ?? 0} committed reference{monitor?.evidence_refs.length === 1 ? "" : "s"}</small></td>
                        <td>{monitor?.workflow_state ?? (monitorRead.status === "loading" ? "CHECKING" : "UNKNOWN")}</td>
                        <td>{monitor?.research_status ?? "UNKNOWN"}</td>
                        <td><StatusLabel tone={statusTone(monitor?.freshness_status)}>{monitor?.freshness_status ?? "UNKNOWN"}</StatusLabel></td>
                        <td><StatusLabel>{monitor?.runtime_status ?? "UNKNOWN"}</StatusLabel></td>
                        <td className="date-cell">{formatMonitorTimestamp(monitor?.observed_at_utc, displayPreferences.timeZone)}</td>
                      </tr>
                    );
                  })()
                ))}
                {visibleSources.length === 0 && <tr><td colSpan={7} className="table-empty">No source records match this search.</td></tr>}
              </tbody>
            </table>
          </div>
        ) : ledgerTab === "runs" ? (
          <EmptyModule
            glyph="∅"
            title="No run artifacts accepted"
            body="No run or replay instance was eligible in the QO-M000 read surface."
          />
        ) : (
          <div className="ledger-incident-summary" role="status" aria-live="polite">
            <span className="square-marker" aria-hidden="true" />
            <p>{incidentInputsSettled ? currentIncidents.length === 0 ? "No supported incident condition is present in the current validated observations. UNKNOWN states are not counted as incidents." : `${currentIncidents.length} supported incident condition${currentIncidents.length === 1 ? "" : "s"} is present in the current Observatory snapshot.` : "Incident count is UNKNOWN while approved observations are still loading."}</p>
            <button type="button" className="text-button" onClick={() => navigateToSection("incidents")}>Open Incident Center</button>
          </div>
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
        <section className="panel settings-panel display-settings-panel">
          <div className="panel-heading"><div><p className="eyebrow">LOCAL DISPLAY</p><h2>Density & time zone</h2></div><span className="setting-index">03</span></div>
          <p className="settings-help">These choices are stored in this browser. Source event times and the historical Market Data chart stay in UTC; Observatory observation labels use the selected time zone.</p>
          <label className="setting-select"><span>WORKSPACE DENSITY</span><select value={displayPreferences.density} onChange={(event) => changeDisplayPreference("density", event.target.value)}>{DISPLAY_DENSITIES.map((density) => <option key={density} value={density}>{density === "comfortable" ? "Comfortable" : "Compact"}</option>)}</select></label>
          <label className="setting-select"><span>OBSERVATORY TIME DISPLAY</span><select value={displayPreferences.timeZone} onChange={(event) => changeDisplayPreference("timeZone", event.target.value)}>{DISPLAY_TIME_ZONES.map((zone) => <option key={zone} value={zone}>{zone}</option>)}</select></label>
          <button type="button" className="text-button reset-button" onClick={resetAllPreferences}>Reset all display preferences</button>
        </section>
        <section className="panel settings-panel build-identity-panel">
          <div className="panel-heading"><div><p className="eyebrow">RUNNING APP</p><h2>Build identity</h2></div><StatusLabel tone={buildIdentity.status === "verified" ? "verified" : buildIdentity.status === "unknown" ? "unknown" : "muted"}>{buildIdentity.status === "verified" ? "VERIFIED" : buildIdentity.status === "loading" ? "CHECKING" : "BUILD IDENTITY UNKNOWN"}</StatusLabel></div>
          <dl className="report-evidence-list">
            <div><dt>Application version</dt><dd>{buildIdentity.version ?? "UNKNOWN"}</dd></div>
            <div><dt>Build ID</dt><dd><code>{buildIdentity.build_id ?? "UNKNOWN"}</code></dd></div>
            <div><dt>Source HEAD at build</dt><dd><code>{buildIdentity.source_head ?? "UNKNOWN"}</code></dd></div>
            <div><dt>Worktree dirty at build</dt><dd>{buildIdentity.dirty_at_build === undefined ? "UNKNOWN" : buildIdentity.dirty_at_build ? "YES" : "NO"}</dd></div>
            <div><dt>Build time</dt><dd>{buildIdentity.built_at_utc ?? "UNKNOWN"}</dd></div>
            <div><dt>Loopback port</dt><dd>{buildIdentity.port ?? "UNKNOWN"}</dd></div>
            <div><dt>Serving process</dt><dd>{buildIdentity.process_id ?? "UNKNOWN"}</dd></div>
            {buildIdentity.reason_code && <div><dt>Identity reason</dt><dd>{buildIdentity.reason_code}</dd></div>}
          </dl>
          <p className="settings-help">A running source revision is shown only when the isolated local launcher and its build manifest agree. Version alone does not prove which build is serving.</p>
        </section>
        <section className="panel settings-panel safety-panel">
          <div className="panel-heading"><div><p className="eyebrow">SOURCE POLICY</p><h2>Read-only by design</h2></div><span className="safety-symbol" aria-hidden="true">◇</span></div>
          <p className="settings-help">The monitor reads one fixed Futures governance document and committed Polymarket README/schema artifacts. OV1 source identity remains UNKNOWN. No runtime/data workspace, order endpoint, wallet, or credential connection is used. Browser preferences do not modify source projects.</p>
          <div className="safety-lines"><span>RUNTIME DATA FEEDS <strong>0</strong></span><span>ORDER ACTIONS <strong>NOT AVAILABLE</strong></span><span>RUNTIME CLAIMS <strong>UNKNOWN</strong></span></div>
        </section>
      </div>
    );
  }

  function retryGlobalMonitor() {
    setMonitorRead({ status: "loading" });
    setMonitorReload((current) => current + 1);
  }

  function retryReports() {
    setReportRead({ status: "loading" });
    setReportReload((current) => current + 1);
  }

  function retryMissionMetadata() {
    setMissionRead({ status: "loading" });
    setMissionReload((current) => current + 1);
  }

  function renderSectionContent() {
    if (section === "market-data") return <MarketDataExplorer />;
    if (section === "research-lab") return <ResearchLabWorkspace />;
    if (section === "terminal") {
      return (
        <section className="terminal-workspace" aria-label="Read-only research terminal">
          <div className="terminal-context panel">
            <div><p className="eyebrow">RESEARCH TERMINAL / HISTORICAL ONLY</p><strong>Public market chart · no order execution</strong><p>This view reuses the accepted local market archive. Its candle prices are historical observations, not live quotes or engine activity.</p></div>
            <button type="button" className="text-button" onClick={() => navigateToSection("overview")}>View three-engine status</button>
          </div>
          <MarketDataExplorer />
        </section>
      );
    }
    if (section === "settings") return renderSettings();
    if (section === "incidents") return (
      <IncidentCenter
        monitor={monitorRead}
        reports={reportRead}
        missions={missionRead}
        projectFilter={projectFilter}
        searchQuery={searchQuery}
        displayTimeZone={displayPreferences.timeZone}
        onRetryMonitor={retryGlobalMonitor}
        onRetryReports={retryReports}
        onRetryMissions={retryMissionMetadata}
      />
    );
    if (section === "missions") return <MissionCenter state={missionRead} reports={reportRead} searchQuery={searchQuery} displayTimeZone={displayPreferences.timeZone} onRetry={retryMissionMetadata} onRetryReports={retryReports} />;
    if (section === "replay" || section === "analytics" || section === "journal" || section === "reports") {
      return (
        <ResearchWorkspaces
          section={section}
          projects={SOURCES.map(({ id, name, shortName, scope }) => ({ id, name, shortName, scope }))}
          monitorProjects={monitorRead.status === "ready" ? monitorRead.response.projects : null}
          projectFilter={projectFilter}
          searchQuery={searchQuery}
          displayTimeZone={displayPreferences.timeZone}
          reportState={reportRead}
          onRetryReports={retryReports}
          onOpenMarketData={() => navigateToSection("market-data")}
        />
      );
    }
    if (section === "overview") return <>{renderGlobalStatusNotice()}{renderChartWorkspace()}{renderSourceLedger()}</>;
    return null;
  }

  const currentPage = SECTION_COPY[section];

  return (
    <div className="application" data-theme={theme} data-density={displayPreferences.density} style={colorStyle}>
      <header className="app-header">
        <a href="#main-content" className="brand-lockup" aria-label="Return to Global Monitoring overview" onClick={() => navigateToSection("overview")}>
          <span className="brand-emblem" aria-hidden="true"><i /><i /><i /><i /></span>
          <span className="brand-copy"><strong>QUANT OBSERVATORY</strong><small>LOCAL · READ-ONLY RESEARCH</small></span>
        </a>
        <div className="header-context"><span className="context-label">WORKSPACE</span><span className="workspace-name">Research monitor</span></div>
        <label className="project-select-wrap"><span className="context-label">PROJECT</span>
          <select aria-label="Filter by project" value={projectFilter} onChange={(event) => selectProjectFilter(event.target.value as ProjectFilter)}>
            <option value="all">All engines</option>
            <option value="futures">Futures</option>
            <option value="polymarket">Polymarket</option>
            <option value="ov1">OV1 / Options</option>
          </select>
        </label>
        <div className="global-search">
          <span aria-hidden="true">⌕</span>
          <input ref={searchRef} type="search" aria-label="Search project sources, reports, incidents, and missions" title="Filters searchable source evidence, report records, incidents, and mission metadata. It does not search candle values." placeholder="Search sources, reports, incidents…" value={searchQuery} onChange={(event) => updateSearchQuery(event.target.value)} />
          <kbd>Ctrl K</kbd>
        </div>
        <div className="header-right">
          <span className="connection-state"><i aria-hidden="true" /> NO LIVE FEED</span>
          <button type="button" className="export-button" aria-label="Export source inventory" title="Export source inventory" onClick={exportSourceSnapshot}><span aria-hidden="true">⇩</span><span>Export</span></button>
          <button type="button" className={`icon-button ${section === "settings" ? "active" : ""}`} aria-label="Open settings" title="Settings" onClick={() => navigateToSection("settings")}>⚙</button>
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
              <button ref={section === item.id ? activeNavRef : undefined} type="button" key={item.id} className={`nav-item ${section === item.id ? "active" : ""}`} aria-label={item.label} title={item.label} aria-current={section === item.id ? "page" : undefined} onClick={() => {
                navigateToSection(item.id);
              }}>
                <span className="nav-glyph" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
                {item.id === "incidents" && <span className="nav-count">{incidentNavCount}</span>}
              </button>
            ))}
          </nav>
          <div className="rail-divider" />
          <p className="rail-label">PROJECTS</p>
          <div className="project-nav">
            {SOURCES.map((source) => (
              <button type="button" key={source.id} className={`project-nav-item ${projectFilter === source.id ? "selected" : ""}`} aria-pressed={projectFilter === source.id} onClick={() => toggleProjectFilter(source.id)}>
                <span className={`project-dot ${source.id}`} aria-hidden="true" />{source.shortName}<span className="project-state-mark" aria-hidden="true">·</span>
              </button>
            ))}
          </div>
          <div className="rail-spacer" />
          <div className="rail-status">
            <div className="rail-status-heading"><span className="pulse-square" aria-hidden="true" />LOCAL STATUS</div>
            <p>Data feeds <strong>UNKNOWN</strong></p>
            <p>Trading engines <strong>NOT CONNECTED</strong></p>
            <p>Last check <strong>{monitorRead.status === "ready" ? formatMonitorTimestamp(monitorRead.response.checked_at_utc, displayPreferences.timeZone) : monitorRead.status === "loading" ? "CHECKING" : "ERROR"}</strong></p>
          </div>
          <div className="rail-footnote">NO ORDERS · NO CREDENTIALS<br />EVIDENCE FIRST</div>
        </aside>

        <main id="main-content" className="main-content">
          <section className="page-mast">
            <div className="mast-pattern" aria-hidden="true"><span>Q</span><span>O</span><span>·</span><span>R</span><span>·</span><span>0</span><span>1</span></div>
            <div className="mast-title"><p className="eyebrow">{currentPage.kicker}</p><h1>{currentPage.title}<span className="title-block" aria-hidden="true" /></h1><p>{currentPage.description}</p></div>
            <div className="mast-right"><span className="date-stamp">OBSERVATORY CHECK · {monitorRead.status === "ready" ? formatMonitorTimestamp(monitorRead.response.checked_at_utc, displayPreferences.timeZone) : monitorRead.status === "loading" ? "CHECKING" : "ERROR"}</span><span className="mast-quote">“Evidence before<br />interpretation.”</span></div>
          </section>

          <section className="source-strip" aria-label="Engine source status">
            {SOURCES.map((source) => (
              (() => {
                const monitor = projectStatus(source.id);
                const status = displayedProjectStatus(source.id);
                return (
                  <button type="button" key={source.id} className={`source-strip-item ${projectFilter === source.id ? "selected" : ""}`} onClick={() => toggleProjectFilter(source.id)} aria-pressed={projectFilter === source.id}>
                    <span className="source-strip-top"><SourceIcon source={source} /><span className="source-name">{source.shortName}<small>{source.scope}</small></span><StatusLabel tone={statusTone(status)}>{status}</StatusLabel></span>
                    <span className="source-strip-bottom"><span>WF {monitor?.workflow_state ?? "UNKNOWN"} · RS {monitor?.research_status ?? "UNKNOWN"}</span><span className="source-check">SOURCE {displayedSourceValidation(source.id)}</span></span>
                  </button>
                );
              })()
            ))}
          </section>

          {section === "replay" && (
            <div className="section-unknown-banner"><span aria-hidden="true">◇</span> NO ELIGIBLE SOURCE RECORDS <small>Unknown state · no demonstration values</small></div>
          )}
          {renderSectionContent()}

          <footer className="app-footer"><span>QUANT OBSERVATORY · LOCAL READ-ONLY MONITOR</span><span>Source evidence only · freshness, runtime, and trading outcomes remain separate</span><span>QO-M060 · {monitorRead.status === "ready" ? formatMonitorTimestamp(monitorRead.response.checked_at_utc, displayPreferences.timeZone) : monitorRead.status === "loading" ? "CHECKING" : "ERROR"}</span></footer>
        </main>
      </div>
    </div>
  );
}
