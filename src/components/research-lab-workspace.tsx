"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  RESEARCH_LAB_DECISION_REASON_EXPLANATIONS,
  RESEARCH_LAB_DECISION_TRACE_SCHEMA,
} from "@/lib/research-lab-decision-trace.js";

type FormState = {
  fast_period: number;
  slow_period: number;
  position_percent: number;
  fee_bps: number;
  slippage_bps: number;
  max_drawdown_percent: number;
};

type RunConfig = {
  fast_period: number;
  slow_period: number;
  position_fraction: number;
  fee_bps: number;
  slippage_bps: number;
  max_drawdown_fraction: number;
};

type DatasetSummary = {
  dataset_id: string;
  catalog_sha256: string;
  normalized_candles_sha256: string;
  source_host: string;
  source_license: string;
  source_use_scope: string;
  symbol: string;
  interval: string;
  period_start_utc: string;
  period_end_utc_exclusive: string;
  observed_rows: number;
  complete: boolean;
  expected_rows?: number;
  source_days?: SourceDay[];
};

type SourceDay = {
  date_utc: string;
  status: string;
  archive_url: string;
  archive_sha256: string;
  publisher_checksum_sha256: string;
  checksum_url: string;
  checksum_file_sha256: string;
  normalized_partition_path: string;
  normalized_partition_sha256: string;
  normalized_candles_sha256: string;
};

type DatasetProvenance = DatasetSummary & { expected_rows: number; source_days: SourceDay[] };

type ResearchMetrics = {
  initial_equity_usdt: number;
  ending_equity_usdt: number;
  hypothetical_return_fraction: number;
  max_drawdown_fraction: number;
  total_fees_usdt: number;
  fill_count: number;
  entry_count: number;
  exit_count: number;
  bars_held: number;
  final_cash_usdt: number;
  final_position_quantity: number;
  final_mark_price: number;
  final_position_value_usdt: number;
  open_position_at_period_end: boolean;
  risk_limit_triggered: boolean;
};

type TimeSegment = {
  id: string;
  start_timestamp_utc: string;
  end_timestamp_utc: string;
  starting_equity_usdt: number;
  ending_equity_usdt: number;
  hypothetical_return_fraction: number;
  max_drawdown_fraction: number;
};

type Fill = {
  side: string;
  reason: string;
  signal_timestamp_utc: string;
  signal_open_time_ms: number;
  signal_close_time_ms: number;
  execution_timestamp_utc: string;
  execution_open_time_ms: number;
  execution_delay_ms: number;
  observed_open_price: number;
  hypothetical_fill_price: number;
  quantity: number;
  notional_usdt: number;
  fee_usdt: number;
};

type DailyEquityPoint = { date_utc: string; source_close_time_ms: number; equity_usdt: number; drawdown_fraction: number };
type ParameterSensitivity = {
  parameter: string;
  value: number;
  status: "AVAILABLE" | "BLOCKED";
  reason_code?: string;
  fast_period?: number;
  slow_period?: number;
  hypothetical_return_fraction?: number;
  max_drawdown_fraction?: number;
  fill_count?: number;
};
type FeeSlippageSensitivity = {
  fee_bps: number;
  slippage_bps: number;
  status: string;
  hypothetical_return_fraction: number;
  max_drawdown_fraction: number;
  total_fees_usdt: number;
  fill_count: number;
};
type EvaluationPeriod = { start_utc: string; end_utc_exclusive: string; observed_candle_count: number; interval_ms: number };
type SampleAssessment = { caveat: string; ohlcv_limitations: string[]; forward_segment_status: string };
type RiskLimitEvent = { status: string; signal_timestamp_utc: string; observed_drawdown_fraction: number; threshold_fraction: number; flattening_timing: string };
type UnfilledSignal = { action: string; reason: string; signal_timestamp_utc: string; status: string };
type DecisionCandleReference = {
  source_day_index: number;
  date_utc: string;
  row_index_in_partition: number;
  source_open_time_ms: number;
  source_close_time_ms: number;
};
type DecisionTraceEvent = {
  sequence: number;
  event_type: string;
  action: string;
  reason_code: string;
  decision_reason_code: keyof typeof RESEARCH_LAB_DECISION_REASON_EXPLANATIONS;
  risk_disposition: string;
  decision_time_utc: string;
  source_candle: DecisionCandleReference;
  disposition: string;
  disposition_time_utc: string;
  fill_index: number | null;
  execution_candle: DecisionCandleReference | null;
  unfilled_status: string | null;
  risk_observation: { observed_drawdown_fraction: number; threshold_fraction: number; flattening_timing: string } | null;
};
type DecisionTrace = { schema_version: string; events: DecisionTraceEvent[] };

type ResearchRun = {
  schema_version: string;
  run_id: string;
  output_sha256: string;
  classification: string;
  dataset_provenance: DatasetProvenance;
  strategy: { id: string; version: string; name: string; hypothesis: string; signal_rule: string; initial_state: string };
  config: RunConfig;
  evaluation_period: EvaluationPeriod;
  execution_model: { model_version: string } & Record<string, string | boolean>;
  warm_up: { rule: string; bars_required: number; first_complete_sma_timestamp_utc: string; earliest_crossover_comparison_timestamp_utc: string; signals_during_warm_up: number };
  sample_assessment: SampleAssessment;
  metrics: ResearchMetrics;
  time_segments: TimeSegment[];
  risk_limit_event: RiskLimitEvent | null;
  fills: Fill[];
  unfilled_signal: UnfilledSignal | null;
  daily_equity_curve: DailyEquityPoint[];
  parameter_sensitivity: ParameterSensitivity[];
  fee_slippage_sensitivity: FeeSlippageSensitivity[];
  decision_trace?: DecisionTrace;
};

type RunSummary = {
  run_id: string;
  output_sha256: string;
  dataset_id: string;
  config: ResearchRun["config"];
  evaluation_period: EvaluationPeriod;
  metrics: Pick<ResearchMetrics, "hypothetical_return_fraction" | "max_drawdown_fraction" | "fill_count">;
};

type IndexData = {
  source: {
    status: "AVAILABLE" | "UNKNOWN" | "ERROR";
    reason_code: string | null;
    dataset: DatasetSummary | null;
  };
  store: {
    status: "available" | "empty" | "error";
    runs: RunSummary[];
    total_bytes: number | null;
    reason_code: string | null;
  };
  store_limits: { maxRuns: number; maxRunBytes: number; maxStoreBytes: number };
};

type ReadState = { status: "loading" } | { status: "ready"; index: IndexData } | { status: "error"; message: string };

const MAX_BACKUP_FILE_BYTES = 20 * 1024 * 1024 + 64 * 1024;
const MAX_RESEARCH_REPORT_BYTES = 8 * 1024 * 1024;

const DEFAULT_FORM: FormState = {
  fast_period: 10,
  slow_period: 30,
  position_percent: 10,
  fee_bps: 10,
  slippage_bps: 5,
  max_drawdown_percent: 20,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isRunConfig(value: unknown): value is RunConfig {
  return isRecord(value) && typeof value.fast_period === "number" && typeof value.slow_period === "number"
    && typeof value.position_fraction === "number" && typeof value.fee_bps === "number"
    && typeof value.slippage_bps === "number" && typeof value.max_drawdown_fraction === "number";
}

function isRunMetrics(value: unknown): value is ResearchMetrics {
  return isRecord(value) && typeof value.hypothetical_return_fraction === "number"
    && typeof value.max_drawdown_fraction === "number" && typeof value.fill_count === "number"
    && typeof value.total_fees_usdt === "number" && typeof value.open_position_at_period_end === "boolean"
    && typeof value.final_position_quantity === "number";
}

function isDatasetSummary(value: unknown): value is DatasetSummary {
  return isRecord(value) && typeof value.dataset_id === "string" && typeof value.catalog_sha256 === "string"
    && typeof value.normalized_candles_sha256 === "string" && typeof value.source_host === "string"
    && typeof value.source_license === "string" && typeof value.source_use_scope === "string"
    && typeof value.symbol === "string" && typeof value.interval === "string"
    && typeof value.period_start_utc === "string" && typeof value.period_end_utc_exclusive === "string"
    && typeof value.observed_rows === "number" && typeof value.complete === "boolean";
}

function isSourceDay(value: unknown): value is SourceDay {
  return isRecord(value) && typeof value.date_utc === "string" && typeof value.status === "string"
    && typeof value.archive_url === "string" && typeof value.archive_sha256 === "string"
    && typeof value.publisher_checksum_sha256 === "string" && typeof value.checksum_url === "string"
    && typeof value.checksum_file_sha256 === "string" && typeof value.normalized_partition_path === "string"
    && typeof value.normalized_partition_sha256 === "string" && typeof value.normalized_candles_sha256 === "string";
}

function isDatasetProvenance(value: unknown): value is DatasetProvenance {
  return isDatasetSummary(value) && typeof value.expected_rows === "number"
    && Array.isArray(value.source_days) && value.source_days.every(isSourceDay);
}

function isRunSummary(value: unknown): value is RunSummary {
  return isRecord(value) && typeof value.run_id === "string" && /^[0-9a-f]{64}$/.test(value.run_id)
    && typeof value.output_sha256 === "string" && typeof value.dataset_id === "string"
    && isRunConfig(value.config) && isRunMetrics(value.metrics)
    && isRecord(value.evaluation_period) && typeof value.evaluation_period.start_utc === "string"
    && typeof value.evaluation_period.end_utc_exclusive === "string"
    && typeof value.evaluation_period.observed_candle_count === "number"
    && typeof value.evaluation_period.interval_ms === "number";
}

function hasExactKeys(value: unknown, keys: string[]): value is Record<string, unknown> {
  return isRecord(value) && Object.keys(value).sort().join(",") === [...keys].sort().join(",");
}

function isDecisionCandleReference(value: unknown): value is DecisionCandleReference {
  return hasExactKeys(value, ["source_day_index", "date_utc", "row_index_in_partition", "source_open_time_ms", "source_close_time_ms"])
    && typeof value.source_day_index === "number" && Number.isSafeInteger(value.source_day_index)
    && typeof value.date_utc === "string" && typeof value.row_index_in_partition === "number"
    && Number.isSafeInteger(value.row_index_in_partition) && value.row_index_in_partition >= 0 && value.row_index_in_partition < 288
    && typeof value.source_open_time_ms === "number" && Number.isSafeInteger(value.source_open_time_ms)
    && typeof value.source_close_time_ms === "number" && Number.isSafeInteger(value.source_close_time_ms);
}

function isDecisionTrace(value: unknown): value is DecisionTrace {
  if (!hasExactKeys(value, ["schema_version", "events"]) || value.schema_version !== RESEARCH_LAB_DECISION_TRACE_SCHEMA
    || !Array.isArray(value.events) || value.events.length > 8641) return false;
  return value.events.every((event, index) => hasExactKeys(event, [
    "sequence", "event_type", "action", "reason_code", "decision_reason_code", "risk_disposition",
    "decision_time_utc", "source_candle", "disposition", "disposition_time_utc", "fill_index",
    "execution_candle", "unfilled_status", "risk_observation",
  ]) && event.sequence === index + 1
    && (event.event_type === "CROSSOVER_CANDIDATE" || event.event_type === "RISK_TRIGGER")
    && typeof event.action === "string" && typeof event.reason_code === "string"
    && typeof event.decision_reason_code === "string" && Object.hasOwn(RESEARCH_LAB_DECISION_REASON_EXPLANATIONS, event.decision_reason_code)
    && typeof event.risk_disposition === "string" && typeof event.decision_time_utc === "string"
    && isDecisionCandleReference(event.source_candle) && typeof event.disposition === "string"
    && typeof event.disposition_time_utc === "string"
    && (event.fill_index === null || (typeof event.fill_index === "number" && Number.isSafeInteger(event.fill_index)))
    && (event.execution_candle === null || isDecisionCandleReference(event.execution_candle))
    && (event.unfilled_status === null || typeof event.unfilled_status === "string")
    && (event.risk_observation === null || (hasExactKeys(event.risk_observation, ["observed_drawdown_fraction", "threshold_fraction", "flattening_timing"])
      && typeof event.risk_observation.observed_drawdown_fraction === "number"
      && typeof event.risk_observation.threshold_fraction === "number"
      && typeof event.risk_observation.flattening_timing === "string")));
}

function isResearchRun(value: unknown): value is ResearchRun {
  if (!isRecord(value) || !(value.schema_version === "qo.research-lab-run.v1" || value.schema_version === "qo.research-lab-run.v2")) return false;
  return typeof value.run_id === "string" && /^[0-9a-f]{64}$/.test(value.run_id)
    && typeof value.output_sha256 === "string" && value.classification === "HYPOTHETICAL_OFFLINE_SIMULATION"
    && isRunConfig(value.config) && isRunMetrics(value.metrics)
    && isDatasetProvenance(value.dataset_provenance)
    && Array.isArray(value.time_segments) && value.time_segments.length === 2
    && Array.isArray(value.fills) && value.fills.every((fill) => isRecord(fill) && typeof fill.signal_timestamp_utc === "string" && typeof fill.execution_timestamp_utc === "string")
    && Array.isArray(value.daily_equity_curve) && value.daily_equity_curve.every((point) => isRecord(point) && typeof point.date_utc === "string" && typeof point.equity_usdt === "number")
    && Array.isArray(value.parameter_sensitivity) && Array.isArray(value.fee_slippage_sensitivity)
    && isRecord(value.strategy) && isRecord(value.evaluation_period) && isRecord(value.execution_model)
    && isRecord(value.warm_up) && isRecord(value.sample_assessment)
    && (value.schema_version === "qo.research-lab-run.v1"
      ? value.decision_trace === undefined
      : isDecisionTrace(value.decision_trace));
}

function parseIndex(value: unknown): IndexData | null {
  if (!isRecord(value) || value.status !== "ready" || !isRecord(value.source) || !isRecord(value.store)
    || !Array.isArray(value.store.runs) || !isRecord(value.store_limits)) return null;
  if (!(value.source.status === "AVAILABLE" || value.source.status === "UNKNOWN" || value.source.status === "ERROR")
    || !(value.store.status === "available" || value.store.status === "empty" || value.store.status === "error")) return null;
  const runs = value.store.runs.filter(isRunSummary);
  return {
    source: { status: value.source.status, reason_code: typeof value.source.reason_code === "string" ? value.source.reason_code : null, dataset: isDatasetSummary(value.source.dataset) ? value.source.dataset : null },
    store: {
      status: value.store.status,
      runs,
      total_bytes: typeof value.store.total_bytes === "number" ? value.store.total_bytes : null,
      reason_code: typeof value.store.reason_code === "string" ? value.store.reason_code : null,
    },
    store_limits: {
      maxRuns: typeof value.store_limits.maxRuns === "number" && Number.isInteger(value.store_limits.maxRuns) ? value.store_limits.maxRuns : 20,
      maxRunBytes: typeof value.store_limits.maxRunBytes === "number" && Number.isInteger(value.store_limits.maxRunBytes) ? value.store_limits.maxRunBytes : 2 * 1024 * 1024,
      maxStoreBytes: typeof value.store_limits.maxStoreBytes === "number" && Number.isInteger(value.store_limits.maxStoreBytes) ? value.store_limits.maxStoreBytes : 20 * 1024 * 1024,
    },
  };
}

function readErrorCode(value: unknown, fallback: string) {
  return isRecord(value) && isRecord(value.error) && typeof value.error.code === "string" ? value.error.code : fallback;
}

function formatPercent(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? `${(value * 100).toFixed(2)}%` : "UNKNOWN";
}

function formatNumber(value: unknown, digits = 2) {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })
    : "UNKNOWN";
}

function displayUtc(value: unknown) {
  if (typeof value !== "string") return "UNKNOWN";
  return value.replace("T", " ").replace(".000Z", " UTC").replace("Z", " UTC");
}

function EquityChart({ points }: { points: DailyEquityPoint[] }) {
  const path = useMemo(() => {
    if (points.length < 2) return "";
    const values = points.map((point) => point.equity_usdt).filter((value): value is number => Number.isFinite(value));
    if (values.length !== points.length) return "";
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    return values.map((value, index) => {
      const x = 30 + (index / (values.length - 1)) * 540;
      const y = 144 - ((value - min) / span) * 112;
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    }).join(" ");
  }, [points]);

  return (
    <div className="research-lab-chart-wrap">
      <svg className="research-lab-equity-chart" viewBox="0 0 600 170" role="img" aria-label="Daily close-marked hypothetical equity curve">
        <title>Daily close-marked hypothetical equity curve</title>
        <desc>Thirty-day close marks from the offline simulation. Open positions are valued at each source close; no final liquidation is assumed.</desc>
        {[32, 88, 144].map((y) => <line key={y} x1="30" x2="570" y1={y} y2={y} className="research-lab-chart-grid" />)}
        {path ? <path d={path} className="research-lab-equity-line" /> : <text x="300" y="90" textAnchor="middle" className="research-lab-chart-empty">NOT ENOUGH VERIFIED POINTS</text>}
        <text x="30" y="163" className="research-lab-chart-label">{points[0]?.date_utc ?? ""}</text>
        <text x="570" y="163" textAnchor="end" className="research-lab-chart-label">{points.at(-1)?.date_utc ?? ""}</text>
      </svg>
    </div>
  );
}

function StatusLabel({ children, status }: { children: string; status: "available" | "unknown" | "error" | "empty" }) {
  const tone = status === "available" ? "verified" : status === "error" ? "error" : status === "unknown" ? "unknown" : "muted";
  return <span className={`status-label status-${tone}`}>{children}</span>;
}

function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return <div className="research-lab-metric"><span>{label}</span><strong>{value}</strong>{detail ? <small>{detail}</small> : null}</div>;
}

function CandleReference({ label, source }: { label: string; source: { reference: DecisionCandleReference; sourceDay: SourceDay } | null }) {
  if (!source) return <p><b>{label}</b><br />UNKNOWN — the referenced source-day manifest is unavailable.</p>;
  const { reference, sourceDay } = source;
  return <p><b>{label}</b><br />{reference.date_utc} · row {reference.row_index_in_partition} · {displayUtc(new Date(reference.source_open_time_ms).toISOString())} to {displayUtc(new Date(reference.source_close_time_ms).toISOString())}<br />Partition {sourceDay.normalized_partition_path}<br />SHA-256 {sourceDay.normalized_partition_sha256}</p>;
}

export default function ResearchLabWorkspace() {
  const [readState, setReadState] = useState<ReadState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [running, setRunning] = useState(false);
  const [selectedRun, setSelectedRun] = useState<ResearchRun | null>(null);
  const [selectedRead, setSelectedRead] = useState(false);
  const [message, setMessage] = useState("");
  const [backupBusy, setBackupBusy] = useState(false);
  const [reportExportBusyId, setReportExportBusyId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/research-lab", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const value: unknown = await response.json();
        const index = parseIndex(value);
        if (!response.ok || !index) throw new Error("Research Lab status response is unavailable.");
        setReadState({ status: "ready", index });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setReadState({ status: "error", message: error instanceof Error ? error.message : "Research Lab status is unavailable." });
      });
    return () => controller.abort();
  }, [reloadKey]);

  const index = readState.status === "ready" ? readState.index : null;
  const sourceAvailable = index?.source.status === "AVAILABLE";

  function updateForm(key: keyof FormState, value: number) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function runSimulation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRunning(true);
    setMessage("");
    setSelectedRun(null);
    setSelectedRead(true);
    const config = {
      fast_period: form.fast_period,
      slow_period: form.slow_period,
      position_fraction: form.position_percent / 100,
      fee_bps: form.fee_bps,
      slippage_bps: form.slippage_bps,
      max_drawdown_fraction: form.max_drawdown_percent / 100,
    };
    try {
      const response = await fetch("/api/research-lab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schema_version: "qo.research-lab-request.v1", config }),
      });
      const payload: unknown = await response.json();
      if (isRecord(payload) && payload.status === "computed_not_saved") {
        setMessage(`Run ${typeof payload.run_id === "string" ? payload.run_id : "UNKNOWN"} was computed but not saved (${readErrorCode(payload, "STORE_ERROR")}).`);
      } else if (!response.ok || !isRecord(payload) || payload.status !== "saved" || !isResearchRun(payload.run)) {
        const code = readErrorCode(payload, "RESEARCH_LAB_RUN_FAILED");
        throw new Error(code);
      } else {
        setSelectedRun(payload.run);
        setMessage("Deterministic run saved to the Observatory-local research store.");
      }
      setReloadKey((current) => current + 1);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "RESEARCH_LAB_RUN_FAILED");
    } finally {
      setRunning(false);
    }
  }

  async function openRun(runId: string) {
    setSelectedRun(null);
    setSelectedRead(true);
    setMessage("Loading the saved run manifest.");
    try {
      const response = await fetch(`/api/research-lab?run_id=${encodeURIComponent(runId)}`, { cache: "no-store" });
      const payload: unknown = await response.json();
      if (!response.ok || !isRecord(payload) || payload.status !== "available" || !isResearchRun(payload.run)) {
        const code = readErrorCode(payload, "RESEARCH_LAB_RUN_READ_FAILED");
        throw new Error(code);
      }
      setSelectedRun(payload.run);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "RESEARCH_LAB_RUN_READ_FAILED");
    }
  }

  async function exportSavedRuns() {
    setBackupBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/research-lab/backup", { cache: "no-store" });
      const value: unknown = await response.json();
      if (!response.ok || !isRecord(value)
        || !["qo.research-lab-backup.v1", "qo.research-lab-backup.v2"].includes(String(value.schema_version))
        || !Array.isArray(value.runs)) {
        throw new Error(readErrorCode(value, "RESEARCH_LAB_BACKUP_EXPORT_FAILED"));
      }
      const blob = new Blob([`${JSON.stringify(value)}\n`], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "quant-observatory-research-lab-backup.json";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setMessage(`Exported ${value.runs.length} validated hypothetical run manifest(s). The market dataset is not included.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "RESEARCH_LAB_BACKUP_EXPORT_FAILED");
    } finally {
      setBackupBusy(false);
    }
  }

  async function exportRunReport(runId: string) {
    setReportExportBusyId(runId);
    setMessage("Preparing a report from the validated saved run.");
    try {
      const response = await fetch(`/api/research-lab/report?run_id=${encodeURIComponent(runId)}`, { cache: "no-store" });
      if (!response.ok) {
        let payload: unknown = null;
        try {
          payload = await response.json();
        } catch {
          // Keep the typed fallback when the local endpoint did not return its error contract.
        }
        throw new Error(readErrorCode(payload, "RESEARCH_LAB_REPORT_EXPORT_FAILED"));
      }
      if (response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "text/markdown") {
        throw new Error("RESEARCH_LAB_REPORT_CONTENT_TYPE_INVALID");
      }
      const contentLength = Number(response.headers.get("content-length"));
      if (Number.isFinite(contentLength) && contentLength > MAX_RESEARCH_REPORT_BYTES) {
        throw new Error("RESEARCH_LAB_REPORT_TOO_LARGE");
      }
      const blob = await response.blob();
      if (blob.size === 0 || blob.size > MAX_RESEARCH_REPORT_BYTES) throw new Error("RESEARCH_LAB_REPORT_SIZE_INVALID");
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `qo-research-run-${runId}.md`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
      setMessage("Downloaded a Markdown report for the validated hypothetical run. Source timestamps and limits are preserved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "RESEARCH_LAB_REPORT_EXPORT_FAILED");
    } finally {
      setReportExportBusyId(null);
    }
  }

  async function restoreSavedRuns(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_BACKUP_FILE_BYTES) {
      setMessage("Backup file exceeds the 21 MiB import limit; no data was submitted.");
      return;
    }
    setBackupBusy(true);
    setMessage("");
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      let value: unknown;
      try {
        value = JSON.parse(text);
      } catch {
        throw new Error("RESEARCH_LAB_BACKUP_REQUEST_JSON_INVALID");
      }
      const response = await fetch("/api/research-lab/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      const result: unknown = await response.json();
      if (!response.ok || !isRecord(result) || result.status !== "available" || !isRecord(result.restore)) {
        throw new Error(readErrorCode(result, "RESEARCH_LAB_BACKUP_RESTORE_FAILED"));
      }
      const restored = Array.isArray(result.restore.restored_run_ids) ? result.restore.restored_run_ids.length : 0;
      const present = Array.isArray(result.restore.already_present_run_ids) ? result.restore.already_present_run_ids.length : 0;
      setMessage(`Restored ${restored} run(s); ${present} identical run(s) were already present. Conflicts are rejected without overwrite.`);
      setReloadKey((current) => current + 1);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "RESEARCH_LAB_BACKUP_RESTORE_FAILED");
    } finally {
      setBackupBusy(false);
    }
  }

  const source = index?.source;
  const runs = index?.store.runs ?? [];
  const sourceTone = source?.status === "AVAILABLE" ? "available" : source?.status === "ERROR" ? "error" : "unknown";

  return (
    <section className="research-lab-workspace" aria-label="Hypothetical offline research lab">
      <div className="research-lab-banner">
        <span className="research-lab-banner-mark" aria-hidden="true">∑</span>
        <div><strong>HYPOTHETICAL_OFFLINE_SIMULATION</strong><p>Research sandbox only · no engine signals, orders, paper promotion, or live execution.</p></div>
        <StatusLabel status={sourceTone}>{`SOURCE ${source?.status ?? "UNKNOWN"}`}</StatusLabel>
      </div>

      <div className="research-lab-primary-grid">
        <form className="panel research-lab-config" onSubmit={runSimulation}>
          <div className="panel-heading"><div><p className="eyebrow">EXPLICIT HYPOTHESIS / VERSION 1.0.0</p><h2>SMA crossover experiment</h2></div><span className="research-lab-code">LONG ONLY</span></div>
          <p className="research-lab-copy">Enter after the fast simple moving average crosses above the slow average. Exit on a downward cross. The first complete SMA pair establishes state without generating an entry.</p>
          <div className="research-lab-form-grid">
            <label>FAST SMA / BARS<input type="number" min={2} max={100} step={1} value={form.fast_period} onChange={(event) => updateForm("fast_period", Number(event.target.value))} /></label>
            <label>SLOW SMA / BARS<input type="number" min={Math.max(3, form.fast_period + 1)} max={500} step={1} value={form.slow_period} onChange={(event) => updateForm("slow_period", Number(event.target.value))} /></label>
            <label>POSITION / % EQUITY<input type="number" min={1} max={25} step={1} value={form.position_percent} onChange={(event) => updateForm("position_percent", Number(event.target.value))} /></label>
            <label>FEE / BASIS POINTS<input type="number" min={0} max={100} step={1} value={form.fee_bps} onChange={(event) => updateForm("fee_bps", Number(event.target.value))} /></label>
            <label>SLIPPAGE / BASIS POINTS<input type="number" min={0} max={100} step={1} value={form.slippage_bps} onChange={(event) => updateForm("slippage_bps", Number(event.target.value))} /></label>
            <label>DRAWDOWN TRIGGER / %<input type="number" min={2} max={50} step={1} value={form.max_drawdown_percent} onChange={(event) => updateForm("max_drawdown_percent", Number(event.target.value))} /></label>
          </div>
          <div className="research-lab-form-footer">
            <span>Starting cash: 10,000 hypothetical USDT · cash-funded · no leverage</span>
            <button type="submit" className="text-button" disabled={running || !sourceAvailable}>{running ? "SIMULATING…" : "Run offline simulation →"}</button>
          </div>
          {source?.status !== "AVAILABLE" ? <p className="research-lab-state-note">The pinned market source is {source?.status ?? "UNKNOWN"}{source?.reason_code ? ` (${source.reason_code})` : ""}. Simulation is disabled until the catalog validates.</p> : null}
          {message ? <p className="research-lab-state-note" role="status">{message}</p> : null}
        </form>

        <section className="panel research-lab-source-panel" aria-label="Admitted market dataset">
          <div className="panel-heading"><div><p className="eyebrow">FIXED INPUT / READ ONLY</p><h2>Admitted dataset</h2></div><StatusLabel status={sourceTone}>{source?.status ?? "UNKNOWN"}</StatusLabel></div>
          {readState.status === "loading" ? <p className="research-lab-copy">Validating the fixed catalog and candle digests…</p> : null}
          {readState.status === "error" ? <p className="research-lab-state-note">{readState.message}</p> : null}
          {source?.dataset ? <dl className="research-lab-evidence-list">
            <div><dt>Dataset</dt><dd>{source.dataset.dataset_id}</dd></div>
            <div><dt>Market</dt><dd>Binance USD-M Futures · {source.dataset.symbol} · {source.dataset.interval}</dd></div>
            <div><dt>Period</dt><dd>{source.dataset.period_start_utc} → {source.dataset.period_end_utc_exclusive}</dd></div>
            <div><dt>Completeness</dt><dd>{source.dataset.observed_rows}/{source.dataset.observed_rows} candles · no missing intervals</dd></div>
            <div><dt>Catalog SHA-256</dt><dd>{source.dataset.catalog_sha256}</dd></div>
            <div><dt>Candles SHA-256</dt><dd>{source.dataset.normalized_candles_sha256}</dd></div>
            <div><dt>Source / terms</dt><dd>{source.dataset.source_host} · {source.dataset.source_license} · local noncommercial research</dd></div>
          </dl> : null}
          <p className="research-lab-caveat">Source rows are fixed and verified before every run. User input cannot select a file, URL, dataset, or engine repository.</p>
        </section>
      </div>

      {selectedRead && selectedRun ? <RunDetail key={selectedRun.run_id} run={selectedRun} onExportReport={exportRunReport} exportBusy={reportExportBusyId === selectedRun.run_id} /> : null}

      <section className="panel research-lab-runs-panel" aria-label="Saved run comparison">
        <div className="panel-heading"><div><p className="eyebrow">LOCAL MANIFESTS / SAME FIXED PERIOD</p><h2>Run comparison</h2></div>
          <span className="research-lab-code">{index?.store.status === "error" ? "STORE ERROR" : `${runs.length}/${index?.store_limits.maxRuns ?? 20} SAVED`}</span>
        </div>
        {readState.status === "loading" ? <p className="research-lab-copy">Reading locally saved research manifests…</p> : null}
        {index?.store.status === "error" ? <p className="research-lab-state-note">Saved runs could not be validated ({index.store.reason_code ?? "RESEARCH_LAB_STORE_READ_FAILED"}). The store is not treated as empty.</p> : null}
        {index?.store.status === "empty" ? <p className="research-lab-copy">EMPTY — no saved Research Lab runs are present in the Observatory-local store.</p> : null}
        {runs.length > 0 ? <div className="research-lab-table-scroll" role="region" tabIndex={0} aria-label="Scroll saved run comparison table">
          <table className="research-lab-table"><thead><tr><th>RUN ID</th><th>SMA FAST / SLOW</th><th>FEE / SLIPPAGE</th><th>HYPOTHETICAL RETURN</th><th>MAX DRAWDOWN</th><th>FILLS</th><th>MANIFEST</th></tr></thead><tbody>
            {runs.map((run) => <tr key={run.run_id}>
              <td><button type="button" className="research-lab-run-link" onClick={() => void openRun(run.run_id)}>{run.run_id.slice(0, 12)}…</button></td>
              <td>{run.config.fast_period} / {run.config.slow_period}</td>
              <td>{run.config.fee_bps} / {run.config.slippage_bps} bps</td>
              <td>{formatPercent(run.metrics.hypothetical_return_fraction)}</td>
              <td>{formatPercent(run.metrics.max_drawdown_fraction)}</td>
              <td>{run.metrics.fill_count ?? "UNKNOWN"}</td>
              <td>{run.output_sha256.slice(0, 12)}…</td>
            </tr>)}
          </tbody></table>
        </div> : null}
        {index?.store.total_bytes !== null && index?.store.total_bytes !== undefined ? <p className="research-lab-storage-note">{(index.store.total_bytes / 1024).toFixed(1)} KiB used · bounded at {index.store_limits.maxStoreBytes / (1024 * 1024)} MiB and {index.store_limits.maxRuns} runs · no automatic deletion.</p> : null}
        <div className="research-lab-form-footer">
          <span>Backup contains validated run manifests and provenance; candle files remain in the fixed catalog.</span>
          <button type="button" className="text-button" onClick={() => void exportSavedRuns()} disabled={backupBusy || index?.store.status === "error"}>{backupBusy ? "BACKUP BUSY…" : "Export runs JSON"}</button>
          <label className="text-button">Restore runs JSON<input type="file" accept="application/json,.json" onChange={(event) => void restoreSavedRuns(event)} disabled={backupBusy} /></label>
        </div>
      </section>
    </section>
  );
}

function RunDetail({ run, onExportReport, exportBusy }: { run: ResearchRun; onExportReport: (runId: string) => void; exportBusy: boolean }) {
  const metrics = run.metrics;
  const lastFills = run.fills.slice(-12).reverse();
  const [tracePage, setTracePage] = useState(0);
  const traceEvents = run.decision_trace?.events ?? [];
  const tracePageSize = 25;
  const tracePageCount = Math.max(1, Math.ceil(traceEvents.length / tracePageSize));
  const visibleTraceEvents = traceEvents.slice(tracePage * tracePageSize, (tracePage + 1) * tracePageSize);
  const sourceReference = (reference: DecisionCandleReference) => {
    const sourceDay = run.dataset_provenance.source_days[reference.source_day_index];
    return sourceDay ? { reference, sourceDay } : null;
  };
  return (
    <section className="panel research-lab-result" aria-label="Selected hypothetical simulation result">
      <div className="panel-heading"><div><p className="eyebrow">HYPOTHETICAL_OFFLINE_SIMULATION / DETERMINISTIC OUTPUT</p><h2>Saved run evidence</h2></div><span className="research-lab-code">{run.schema_version}</span></div>
      <div className="research-lab-manifest-stamp"><span>RUN ID</span><code>{run.run_id}</code><span>OUTPUT SHA-256</span><code>{run.output_sha256}</code></div>
      <div className="research-lab-report-action">
        <button type="button" className="text-button" onClick={() => onExportReport(run.run_id)} disabled={exportBusy}>
          {exportBusy ? "REPORT BUSY…" : "Download validated Markdown report"}
        </button>
      </div>
      <div className="research-lab-metric-grid">
        <Metric label="HYPOTHETICAL RETURN" value={formatPercent(metrics.hypothetical_return_fraction)} detail="ending marked equity / initial hypothetical cash − 1" />
        <Metric label="PORTFOLIO MAX DRAWDOWN" value={formatPercent(metrics.max_drawdown_fraction)} detail="close-marked equity peak to trough" />
        <Metric label="FEES ASSUMED" value={`${formatNumber(metrics.total_fees_usdt)} USDT`} detail={`${metrics.fill_count} hypothetical fills`} />
        <Metric label="PERIOD-END POSITION" value={metrics.open_position_at_period_end ? "OPEN / MARKED" : "FLAT"} detail={metrics.open_position_at_period_end ? `${formatNumber(metrics.final_position_quantity, 6)} units · no final exit fee` : "no open hypothetical position"} />
      </div>
      <EquityChart points={run.daily_equity_curve} />
      <p className="research-lab-caveat">The portfolio curve is a hypothetical close-marked simulation. It is separate from market-price drawdown and from all engine metrics. No trading action occurred.</p>

      {run.decision_trace ? <section className="research-lab-trace" aria-label="Chronological hypothetical decision trace">
        <div className="research-lab-trace-heading"><div><h3>Decision trace</h3><p>Ordered simulated decisions · exact fixed-candle references · HYPOTHETICAL_OFFLINE_SIMULATION</p></div><span>{traceEvents.length} EVENTS</span></div>
        {traceEvents.length === 0 ? <p className="research-lab-copy">No actionable crossover candidates or risk events occurred in this run.</p> : <>
          <div className="research-lab-trace-list">
            {visibleTraceEvents.map((event) => {
              const source = sourceReference(event.source_candle);
              const execution = event.execution_candle ? sourceReference(event.execution_candle) : null;
              const fill = event.fill_index === null ? null : run.fills[event.fill_index];
              return <details className="research-lab-trace-event" key={event.sequence}>
                <summary><span>#{event.sequence} · {event.action}</span><span>{displayUtc(event.decision_time_utc)}</span><strong>{event.disposition}</strong></summary>
                <div className="research-lab-trace-event-body">
                  <p><b>Decision reason</b><br />{RESEARCH_LAB_DECISION_REASON_EXPLANATIONS[event.decision_reason_code]}</p>
                  <p><b>Signal / risk</b><br />{event.reason_code} · {event.risk_disposition}</p>
                  {event.risk_observation ? <p><b>Risk observation</b><br />Observed close-marked drawdown {formatPercent(event.risk_observation.observed_drawdown_fraction)} against {formatPercent(event.risk_observation.threshold_fraction)}; {event.risk_observation.flattening_timing}.</p> : null}
                  <CandleReference label="Decision candle" source={source} />
                  {execution ? <CandleReference label="Execution candle" source={execution} /> : null}
                  {fill ? <p><b>Hypothetical fill</b><br />Fill {event.fill_index! + 1}: {fill.side} at {displayUtc(fill.execution_timestamp_utc)} · observed open {formatNumber(fill.observed_open_price, 4)} → modeled fill {formatNumber(fill.hypothetical_fill_price, 4)} · quantity {formatNumber(fill.quantity, 6)} · assumed fee {formatNumber(fill.fee_usdt)} USDT.</p> : null}
                  {event.unfilled_status ? <p><b>Outcome</b><br />{event.unfilled_status}; no next observed candle was available inside the fixed period.</p> : null}
                  {event.disposition === "SUPPRESSED" ? <p><b>Outcome</b><br />No hypothetical action was scheduled for this candidate.</p> : null}
                </div>
              </details>;
            })}
          </div>
          <div className="research-lab-trace-pagination" aria-label="Decision trace pages">
            <button type="button" className="text-button" onClick={() => setTracePage((page) => Math.max(0, page - 1))} disabled={tracePage === 0}>← Previous events</button>
            <span>Page {tracePage + 1} of {tracePageCount} · events {tracePage * tracePageSize + 1}–{Math.min((tracePage + 1) * tracePageSize, traceEvents.length)}</span>
            <button type="button" className="text-button" onClick={() => setTracePage((page) => Math.min(tracePageCount - 1, page + 1))} disabled={tracePage + 1 >= tracePageCount}>Next events →</button>
          </div>
        </>}
      </section> : null}

      <div className="research-lab-detail-grid">
        <section><h3>Chronological sample distinction</h3><div className="research-lab-table-scroll" role="region" tabIndex={0} aria-label="Scroll sample segment table"><table className="research-lab-table research-lab-compact-table"><thead><tr><th>SEGMENT</th><th>STARTING EQUITY</th><th>ENDING EQUITY</th><th>RETURN</th><th>MAX DRAWDOWN</th></tr></thead><tbody>
          {run.time_segments.map((segment) => <tr key={segment.id}><th>{segment.id.replaceAll("_", " ")}</th><td>{formatNumber(segment.starting_equity_usdt)} USDT</td><td>{formatNumber(segment.ending_equity_usdt)} USDT</td><td>{formatPercent(segment.hypothetical_return_fraction)}</td><td>{formatPercent(segment.max_drawdown_fraction)}</td></tr>)}
        </tbody></table></div><p>{run.sample_assessment.caveat}</p></section>

        <section><h3>Nearby parameter sensitivity</h3><div className="research-lab-table-scroll" role="region" tabIndex={0} aria-label="Scroll parameter sensitivity table"><table className="research-lab-table research-lab-compact-table"><thead><tr><th>VARIATION</th><th>PERIODS</th><th>RETURN</th><th>DRAWDOWN</th><th>STATUS</th></tr></thead><tbody>
          {run.parameter_sensitivity.map((row, index) => <tr key={`${row.parameter}-${row.value}-${index}`}><th>{row.parameter} ± local change</th><td>{row.fast_period ?? run.config.fast_period} / {row.slow_period ?? run.config.slow_period}</td><td>{row.status === "AVAILABLE" ? formatPercent(row.hypothetical_return_fraction) : "—"}</td><td>{row.status === "AVAILABLE" ? formatPercent(row.max_drawdown_fraction) : "—"}</td><td>{row.status}</td></tr>)}
        </tbody></table></div><p>One factor changes at a time. Infeasible combinations stay BLOCKED; no variant is ranked or selected as validated.</p></section>
      </div>

      <section className="research-lab-sensitivity"><h3>Fee and slippage sensitivity · basis points</h3><div className="research-lab-table-scroll" role="region" tabIndex={0} aria-label="Scroll fee and slippage sensitivity table"><table className="research-lab-table research-lab-compact-table"><thead><tr><th>FEE</th><th>SLIPPAGE</th><th>HYPOTHETICAL RETURN</th><th>DRAWDOWN</th><th>FEES PAID</th></tr></thead><tbody>
        {run.fee_slippage_sensitivity.map((row, index) => <tr key={`${row.fee_bps}-${row.slippage_bps}-${index}`}><td>{row.fee_bps}</td><td>{row.slippage_bps}</td><td>{formatPercent(row.hypothetical_return_fraction)}</td><td>{formatPercent(row.max_drawdown_fraction)}</td><td>{formatNumber(row.total_fees_usdt)} USDT</td></tr>)}
      </tbody></table></div></section>

      <section className="research-lab-fills"><h3>Latest hypothetical fills <small>({run.fills.length} total; showing at most 12)</small></h3>
        {lastFills.length > 0 ? <div className="research-lab-table-scroll" role="region" tabIndex={0} aria-label="Scroll latest hypothetical fills"><table className="research-lab-table research-lab-compact-table"><thead><tr><th>SIDE / REASON</th><th>SIGNAL CLOSE</th><th>NEXT OPEN</th><th>OPEN → FILL</th><th>QUANTITY</th><th>FEE</th></tr></thead><tbody>
          {lastFills.map((fill, index) => <tr key={`${fill.execution_open_time_ms}-${index}`}><th>{fill.side} / {fill.reason}</th><td>{displayUtc(fill.signal_timestamp_utc)}</td><td>{displayUtc(fill.execution_timestamp_utc)}</td><td>{formatNumber(fill.observed_open_price, 4)} → {formatNumber(fill.hypothetical_fill_price, 4)}</td><td>{formatNumber(fill.quantity, 6)}</td><td>{formatNumber(fill.fee_usdt)} USDT</td></tr>)}
        </tbody></table></div> : <p>EMPTY — no hypothetical fills were generated under this fixed hypothesis.</p>}
        {run.unfilled_signal ? <p className="research-lab-state-note">Final signal remains unfilled: {run.unfilled_signal.status}. No next observed candle exists inside the fixed period.</p> : null}
        {run.risk_limit_event ? <p className="research-lab-state-note">Risk trigger observed at {displayUtc(run.risk_limit_event.signal_timestamp_utc)}; flattening is scheduled for the next observed candle open. The trigger is not a guaranteed loss cap.</p> : null}
      </section>

      <details className="research-lab-source-detail"><summary>Dataset provenance and method limits</summary>
        <dl className="research-lab-evidence-list">
          <div><dt>Dataset</dt><dd>{run.dataset_provenance.dataset_id}</dd></div>
          <div><dt>Catalog SHA-256</dt><dd>{run.dataset_provenance.catalog_sha256}</dd></div>
          <div><dt>Normalized candle SHA-256</dt><dd>{run.dataset_provenance.normalized_candles_sha256}</dd></div>
          <div><dt>Source terms</dt><dd>{run.dataset_provenance.source_host} · {run.dataset_provenance.source_license} · {run.dataset_provenance.source_use_scope}</dd></div>
          {run.dataset_provenance.source_days.map((day) => <div key={day.date_utc}><dt>{day.date_utc} / source evidence</dt><dd><code>{day.archive_url}</code><br />Archive SHA-256 {day.archive_sha256}<br /><code>{day.checksum_url}</code><br />Publisher SHA-256 {day.publisher_checksum_sha256} · checksum-file SHA-256 {day.checksum_file_sha256}<br />Normalized partition {day.normalized_partition_path} · SHA-256 {day.normalized_partition_sha256} · candle SHA-256 {day.normalized_candles_sha256}</dd></div>)}
        </dl>
        <p className="research-lab-caveat">{run.sample_assessment.ohlcv_limitations.join(" ")}</p>
      </details>
    </section>
  );
}
