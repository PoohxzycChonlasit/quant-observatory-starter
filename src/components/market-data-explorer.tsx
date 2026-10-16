"use client";

import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { createPublicMarketMultidayFrame } from "@/lib/public-market-multiday-contract.js";
import { resolvePublicMarketCatalogReadState } from "@/lib/public-market-catalog-contract.js";
import { MARKET_CANDLE_INTERVAL_MS, MARKET_EXPLORE_ZOOM_LEVELS, advanceMarketReplayCursor, calculateMarketPriceDomain, createMarketTimeTicks, marketChartVolumeScaleMax, selectMarketAnalyticsInput, selectMarketExploreWindow, toggleMarketOverlayVisibility } from "@/lib/market-chart-model.js";
import { MARKET_CHART_WINDOW_ROWS, marketChartBoundaryX, marketChartCenterX, selectMarketChartWindow } from "@/lib/market-chart-window.js";
import { calculateMarketAnalytics } from "@/lib/market-analytics.js";

const SPEEDS = [0.5, 1, 2, 4] as const;
const VIEW_WIDTH = 960;
const VIEW_HEIGHT = 320;
const PLOT = { left: 10, right: 16, top: 18, bottom: 15 };
const plotWidth = VIEW_WIDTH - PLOT.left - PLOT.right;
const plotHeight = VIEW_HEIGHT - PLOT.top - PLOT.bottom;
const OVERLAYS: { key: OverlayKey; field: OverlayField; label: string; className: string }[] = [
  { key: "sma10", field: "sma_10", label: "SMA 10", className: "market-overlay-sma-10" },
  { key: "sma20", field: "sma_20", label: "SMA 20", className: "market-overlay-sma-20" },
  { key: "ema10", field: "ema_10", label: "EMA 10", className: "market-overlay-ema-10" },
  { key: "ema20", field: "ema_20", label: "EMA 20", className: "market-overlay-ema-20" },
];

type Candle = {
  source_open_time_ms: number;
  source_close_time_ms: number;
  start_utc: string;
  source_close_utc: string;
  end_utc_exclusive: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};
type MarketDay = {
  date_utc: string;
  status: string;
  reason_code: string | null;
  source: {
    archive_url: string;
    checksum_url: string;
    archive_filename: string;
    checksum_verified: boolean;
    official_sha256: string | null;
    archive_sha256: string | null;
    checksum_file_sha256: string | null;
    csv_sha256: string | null;
    archive_bytes: number | null;
    csv_bytes: number | null;
    csv_member: string | null;
    archive_last_modified_utc: string | null;
    metadata_observed_at_utc: string | null;
    archive_http_status: number | null;
    checksum_http_status: number | null;
    archive_etag: string | null;
    checksum_etag: string | null;
    archive_http_date: string | null;
    raw_archive_path: string | null;
  };
  acquisition: { source_origin: string; archive_captured_at_utc: string | null; checksum_captured_at_utc: string | null };
  completeness: { observed_interval_count: number; expected_interval_count: number; missing_intervals_utc: string[]; complete: boolean };
  ingestion: { normalized_candles_sha256: string | null; day_data_path: string | null };
};
type MarketDataset = {
  schema_version: string;
  catalog_sha256: string;
  catalog: {
    dataset_id: string;
    source_status: string;
    market: { venue: string; market_type: string; contract_type: string; symbol: string };
    resolution: { interval: string; interval_ms: number };
    period: { start_utc: string; end_utc_exclusive: string };
    days: MarketDay[];
    completeness: {
      expected_interval_count: number;
      observed_interval_count: number;
      missing_day_dates_utc: string[];
      incomplete_day_dates_utc: string[];
      missing_interval_count: number;
      complete: boolean;
    };
    ingestion: { cataloged_at_utc: string; transform_version: string; normalized_candles_sha256: string };
  };
  candles: Candle[];
};
type ChartWindow = { candles: Candle[]; start_time_ms: number; end_time_ms: number; slot_count: number; max_offset_slots?: number; start_slot?: number; total_slots?: number };
type AnalyticsRow = ReturnType<typeof calculateMarketAnalytics>[number];
type OverlayKey = "sma10" | "sma20" | "ema10" | "ema20";
type OverlayField = "sma_10" | "sma_20" | "ema_10" | "ema_20";
type ChartMode = "explore" | "replay";
type ReadState =
  | { status: "loading" }
  | { status: "missing"; reason: string }
  | { status: "error"; reason: string }
  | { status: "empty"; dataset: MarketDataset }
  | { status: "ready"; dataset: MarketDataset };

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function formatVolume(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(value);
}

function formatPercent(value: number, digits = 3) {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value * 100).toFixed(digits)}%`;
}

function formatMagnitudePercent(value: number, digits = 3) {
  return `${(value * 100).toFixed(digits)}%`;
}

function formatSignedPrice(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${formatPrice(Math.abs(value))} USDT`;
}

function formatFullTime(value: string) {
  return value.replace("T", " ").replace(".000Z", " UTC");
}

function formatTimeTick(timestampMs: number, includeDate: boolean) {
  const value = new Date(timestampMs).toISOString();
  return includeDate ? `${value.slice(5, 10)} ${value.slice(11, 16)}` : value.slice(11, 16);
}

function EmptyMarketState({ state, onRetry }: { state: Exclude<ReadState, { status: "ready" | "empty" }>; onRetry: () => void }) {
  const copy = state.status === "loading"
    ? { title: "Checking local market data", detail: "Verifying the normalized candle rows against their pinned SHA-256." }
    : state.status === "missing"
      ? { title: "Market data unavailable", detail: `UNKNOWN · No validated local market catalog is available (${state.reason}). No candle rows are inferred.` }
      : { title: "Market data validation failed", detail: `ERROR · ${state.reason}. Candle rows are withheld.` };
  const tone = state.status === "error" ? "error" : "muted";
  return (
    <section className="market-empty-state panel" aria-live="polite" role="status">
      <div className="panel-heading">
        <div><p className="eyebrow">PUBLIC MARKET DATA / READ ONLY</p><h2>{copy.title}</h2></div>
        <span className={`status-label status-${tone}`}>{state.status === "error" ? "ERROR" : state.status === "loading" ? "LOADING" : "UNKNOWN"}</span>
      </div>
      <p>{copy.detail}</p>
      {state.status === "error" && <button type="button" className="text-button" onClick={onRetry}>Retry market catalog read</button>}
    </section>
  );
}

function overlayPath(candles: Candle[], analytics: AnalyticsRow[], field: OverlayField, y: (value: number) => number, chartWindow: ChartWindow) {
  let isNewSegment = true;
  const commands: string[] = [];
  analytics.forEach((row, index) => {
    if (row.gap_before) isNewSegment = true;
    const value = row[field];
    if (value === null) {
      isNewSegment = true;
      return;
    }
    const x = PLOT.left + marketChartCenterX(candles[index].source_open_time_ms, chartWindow, plotWidth);
    commands.push(`${isNewSegment ? "M" : "L"}${x.toFixed(2)},${y(value).toFixed(2)}`);
    isNewSegment = false;
  });
  return commands.join(" ");
}

function CandleChart({
  chartWindow,
  analytics,
  visibleOverlays,
  selectedTimestampMs,
  mode,
  onSelectCandle,
}: {
  chartWindow: ChartWindow;
  analytics: AnalyticsRow[];
  visibleOverlays: Record<OverlayKey, boolean>;
  selectedTimestampMs: number;
  mode: ChartMode;
  onSelectCandle?: (timestampMs: number) => void;
}) {
  const { candles, slot_count: slotCount } = chartWindow;
  if (candles.length === 0) return null;
  const visibleOverlayValues = OVERLAYS.flatMap(({ key, field }) => visibleOverlays[key]
    ? analytics.flatMap((row) => row[field] === null ? [] : [row[field]]) : []);
  const domain = calculateMarketPriceDomain(candles, visibleOverlayValues);
  const priceRange = domain.max - domain.min;
  const y = (price: number) => PLOT.top + ((domain.max - price) / priceRange) * plotHeight;
  const slotWidth = plotWidth / slotCount;
  const bodyWidth = Math.max(1, Math.min(6, slotWidth * 0.72));
  const gridValues = Array.from({ length: 5 }, (_, index) => domain.max - ((domain.max - domain.min) * index) / 4);
  const activeOverlayLabels = OVERLAYS.filter(({ key }) => visibleOverlays[key]).map(({ label }) => label);
  const timeTicks = createMarketTimeTicks(chartWindow);
  const firstCandle = candles[0];
  const lastCandle = candles.at(-1)!;
  const includesMultipleDays = firstCandle.start_utc.slice(0, 10) !== lastCandle.start_utc.slice(0, 10);
  const selectedCandle = candles.find((candle) => candle.source_open_time_ms === selectedTimestampMs);
  const dayBoundaries = candles.flatMap((candle, index) => index > 0
    && candle.start_utc.slice(0, 10) !== candles[index - 1].start_utc.slice(0, 10) ? [candle] : []);
  const gaps = candles.flatMap((candle, index) => index > 0
    && candle.source_open_time_ms - candles[index - 1].source_open_time_ms > MARKET_CANDLE_INTERVAL_MS ? [candle] : []);

  function selectFromPlot(event: MouseEvent<HTMLDivElement>) {
    if (!onSelectCandle) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width <= 0) return;
    const plotStart = bounds.left + (PLOT.left / VIEW_WIDTH) * bounds.width;
    const plotDisplayWidth = (plotWidth / VIEW_WIDTH) * bounds.width;
    const slot = Math.floor(Math.min(0.999999, Math.max(0, (event.clientX - plotStart) / plotDisplayWidth)) * slotCount);
    const timestamp = chartWindow.start_time_ms + (slot * MARKET_CANDLE_INTERVAL_MS);
    const candle = candles.find((item) => item.source_open_time_ms === timestamp);
    if (candle) onSelectCandle(candle.source_open_time_ms);
  }

  return (
    <div className="market-chart-frame">
      <div className="market-axis-label-column" aria-hidden="true">
        {gridValues.map((value, index) => {
          const yPosition = PLOT.top + (plotHeight * index) / 4;
          return <span key={index} className="market-axis-label" style={{ top: `${(yPosition / VIEW_HEIGHT) * 100}%` }}>{formatPrice(value)}</span>;
        })}
      </div>
      <div className={`market-chart-plot ${onSelectCandle ? "market-chart-plot-selectable" : ""}`} onClick={selectFromPlot}>
        <svg className="market-candle-chart" viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={`${mode === "explore" ? "Explore" : "Replay"} chart for BTCUSDT 5-minute historical candles from ${formatFullTime(firstCandle.start_utc)} through ${formatFullTime(lastCandle.start_utc)}. ${candles.length} observed candles in ${slotCount} source-time slots. Price axis spans ${formatPrice(domain.min)} to ${formatPrice(domain.max)} USDT. Visible overlays: ${activeOverlayLabels.join(", ") || "none"}.`}>
          {gridValues.map((value, index) => {
            const yPosition = PLOT.top + (plotHeight * index) / 4;
            return <line key={index} className="market-grid-line" x1={PLOT.left} x2={VIEW_WIDTH - PLOT.right} y1={yPosition} y2={yPosition} />;
          })}
          <line className="market-axis-line" x1={PLOT.left} x2={PLOT.left} y1={PLOT.top} y2={VIEW_HEIGHT - PLOT.bottom} />
          <line className="market-axis-line" x1={PLOT.left} x2={VIEW_WIDTH - PLOT.right} y1={VIEW_HEIGHT - PLOT.bottom} y2={VIEW_HEIGHT - PLOT.bottom} />
          {dayBoundaries.map((candle) => {
            const x = PLOT.left + marketChartBoundaryX(candle.source_open_time_ms, chartWindow, plotWidth);
            return <line key={`day-${candle.source_open_time_ms}`} className="market-day-boundary" x1={x} x2={x} y1={PLOT.top} y2={VIEW_HEIGHT - PLOT.bottom}><title>UTC day begins {candle.start_utc.slice(0, 10)}</title></line>;
          })}
          {gaps.map((candle) => {
            const x = PLOT.left + marketChartBoundaryX(candle.source_open_time_ms, chartWindow, plotWidth);
            return <line key={`gap-${candle.source_open_time_ms}`} className="market-gap-marker" x1={x} x2={x} y1={PLOT.top} y2={VIEW_HEIGHT - PLOT.bottom}><title>Missing source interval before {formatFullTime(candle.start_utc)}; no candle was created</title></line>;
          })}
          {selectedCandle && <line className="market-cursor-line" x1={PLOT.left + marketChartCenterX(selectedCandle.source_open_time_ms, chartWindow, plotWidth)} x2={PLOT.left + marketChartCenterX(selectedCandle.source_open_time_ms, chartWindow, plotWidth)} y1={PLOT.top} y2={VIEW_HEIGHT - PLOT.bottom} />}
          {candles.map((candle) => {
            const x = PLOT.left + marketChartCenterX(candle.source_open_time_ms, chartWindow, plotWidth);
            const isUp = candle.close >= candle.open;
            const candleTop = Math.min(y(candle.open), y(candle.close));
            const candleBottom = Math.max(y(candle.open), y(candle.close));
            const bodyHeight = Math.max(1, candleBottom - candleTop);
            return (
              <g key={candle.source_open_time_ms} className={isUp ? "market-candle market-candle-up" : "market-candle market-candle-down"}>
                <title>{formatFullTime(candle.start_utc)} · O {formatPrice(candle.open)} · H {formatPrice(candle.high)} · L {formatPrice(candle.low)} · C {formatPrice(candle.close)} · V {formatVolume(candle.volume)} BTC</title>
                <rect className="market-candle-hit-target" x={x - (slotWidth / 2)} y={PLOT.top} width={slotWidth} height={plotHeight} />
                <line className="market-candle-wick" x1={x} x2={x} y1={y(candle.high)} y2={y(candle.low)} />
                <rect className="market-candle-body" x={x - bodyWidth / 2} y={candleTop} width={bodyWidth} height={bodyHeight}>
                </rect>
              </g>
            );
          })}
          {OVERLAYS.filter(({ key }) => visibleOverlays[key]).map(({ key, field, className }) => (
            <path key={key} className={`market-indicator-line ${className}`} d={overlayPath(candles, analytics, field, y, chartWindow)} />
          ))}
        </svg>
      </div>
      <span className="market-time-axis-label">UTC</span>
      <div className="market-time-axis" aria-hidden="true">
        {timeTicks.map((tick, index) => (
          <span key={tick.slot_index} className={index === 0 ? "market-time-tick market-time-tick-first" : index === timeTicks.length - 1 ? "market-time-tick market-time-tick-last" : "market-time-tick"} style={{ left: `${(tick.slot_index / Math.max(1, slotCount - 1)) * 100}%` }}>
            {formatTimeTick(tick.timestamp_ms, includesMultipleDays)}
          </span>
        ))}
      </div>
    </div>
  );
}

function VolumeChart({ chartWindow, analytics }: { chartWindow: ChartWindow; analytics: AnalyticsRow[] }) {
  const { candles, slot_count: slotCount } = chartWindow;
  const height = 72;
  const top = 5;
  const bottom = 66;
  const chartHeight = bottom - top;
  const slotWidth = plotWidth / slotCount;
  const maxVolume = marketChartVolumeScaleMax([
    ...candles.map((candle) => candle.volume),
    ...analytics.flatMap((row) => row.average_base_volume_20 === null ? [] : [row.average_base_volume_20]),
  ]);
  const volumeScale = maxVolume || 1;
  let started = false;
  const averageCommands: string[] = [];
  for (let index = 0; index < analytics.length; index += 1) {
    const row = analytics[index];
    if (row.gap_before) started = false;
    if (row.average_base_volume_20 === null) {
      started = false;
      continue;
    }
    const x = PLOT.left + marketChartCenterX(candles[index].source_open_time_ms, chartWindow, plotWidth);
    const y = bottom - (row.average_base_volume_20 / volumeScale) * chartHeight;
    averageCommands.push(`${started ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`);
    started = true;
  }

  return (
    <div className="market-volume-panel">
      <div className="market-volume-heading"><strong>BASE VOLUME · BTC</strong><span><i className="market-volume-legend" aria-hidden="true" />20-bar average</span></div>
      <div className="market-volume-axis" aria-hidden="true"><span>{formatVolume(maxVolume)}</span><span>0</span></div>
      <svg className="market-volume-chart" viewBox={`0 0 ${VIEW_WIDTH} ${height}`} preserveAspectRatio="none" role="img" aria-label={`Base-asset volume in BTC for ${candles.length} visible historical candles across ${slotCount} source-time slots. The 20-candle average is shown where available.`}>
        <line className="market-volume-grid" x1={PLOT.left} x2={VIEW_WIDTH - PLOT.right} y1={top} y2={top} />
        <line className="market-volume-grid" x1={PLOT.left} x2={VIEW_WIDTH - PLOT.right} y1={bottom} y2={bottom} />
        {candles.flatMap((candle, index) => index > 0
          && candle.start_utc.slice(0, 10) !== candles[index - 1].start_utc.slice(0, 10)
          ? [<line key={`volume-day-${candle.source_open_time_ms}`} className="market-day-boundary" x1={PLOT.left + marketChartBoundaryX(candle.source_open_time_ms, chartWindow, plotWidth)} x2={PLOT.left + marketChartBoundaryX(candle.source_open_time_ms, chartWindow, plotWidth)} y1={top} y2={bottom} />]
          : [])}
        {candles.map((candle) => {
          const center = PLOT.left + marketChartCenterX(candle.source_open_time_ms, chartWindow, plotWidth);
          const barHeight = (candle.volume / volumeScale) * chartHeight;
          return <rect key={candle.source_open_time_ms} className="market-volume-bar" x={center - slotWidth / 2 + Math.min(0.6, slotWidth * 0.1)} y={bottom - barHeight} width={Math.max(0.25, slotWidth - Math.min(1.2, slotWidth * 0.2))} height={barHeight}>
            <title>{formatFullTime(candle.start_utc)} · {formatVolume(candle.volume)} BTC</title>
          </rect>;
        })}
        {averageCommands.length > 0 && <path className="market-volume-average" d={averageCommands.join(" ")} />}
      </svg>
    </div>
  );
}

function OverlayControls({
  visibleOverlays,
  onToggle,
}: {
  visibleOverlays: Record<OverlayKey, boolean>;
  onToggle: (key: OverlayKey) => void;
}) {
  return (
    <fieldset className="market-overlay-controls">
      <legend>Technical overlays · calculated from visible history through each candle</legend>
      {OVERLAYS.map(({ key, label, className }) => (
        <label key={key} className="market-overlay-option">
          <input type="checkbox" checked={visibleOverlays[key]} onChange={() => onToggle(key)} />
          <i className={`market-overlay-key ${className}`} aria-hidden="true" />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function MetricGroup({
  title,
  analytics,
  entries,
}: {
  title: string;
  analytics: AnalyticsRow;
  entries: { label: string; key: keyof AnalyticsRow; requiredBars: number; format: (value: number) => string }[];
}) {
  return (
    <section className="market-statistics-group">
      <h3>{title}</h3>
      <dl className="market-metric-grid">
        {entries.map((entry) => {
          const value = analytics[entry.key];
          const available = analytics.contiguous_candle_count >= entry.requiredBars && typeof value === "number";
          return (
            <div className="market-metric-row" key={entry.key}>
              <dt>{entry.label}</dt>
              <dd>{available ? <strong>{entry.format(value)}</strong> : <span className="market-metric-unavailable">UNAVAILABLE · {entry.requiredBars} contiguous candle(s) required</span>}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function MarketStatistics({ analytics, mode }: { analytics: AnalyticsRow; mode: ChartMode }) {
  return (
    <section className="panel market-statistics" aria-label="Selected historical market-only metrics">
      <div className="panel-heading"><div><p className="eyebrow">{mode === "replay" ? "CAUSAL PREFIX / THROUGH CURSOR" : "HISTORICAL INSPECTION / SELECTED CANDLE"}</p><h2>Market price and volume metrics</h2></div><span className="market-statistics-version">METRICS V1</span></div>
      <div className="market-statistics-groups">
        <MetricGroup title="Price movement" analytics={analytics} entries={[
          { label: "1-bar close change", key: "close_to_close_change", requiredBars: 2, format: formatSignedPrice },
          { label: "1-bar market return", key: "simple_return", requiredBars: 2, format: (value) => formatPercent(value) },
          { label: "Candle range", key: "candle_range", requiredBars: 1, format: (value) => `${formatPrice(value)} USDT` },
          { label: "Range / open", key: "candle_range_percent", requiredBars: 1, format: (value) => `${value.toFixed(3)}%` },
        ]} />
        <MetricGroup title="Moving averages · USDT" analytics={analytics} entries={[
          { label: "SMA 10", key: "sma_10", requiredBars: 10, format: formatPrice },
          { label: "SMA 20", key: "sma_20", requiredBars: 20, format: formatPrice },
          { label: "EMA 10", key: "ema_10", requiredBars: 10, format: formatPrice },
          { label: "EMA 20", key: "ema_20", requiredBars: 20, format: formatPrice },
        ]} />
        <MetricGroup title="Volatility and liquidity" analytics={analytics} entries={[
          { label: "20-return realized vol", key: "realized_volatility_20", requiredBars: 21, format: (value) => formatMagnitudePercent(value, 4) },
          { label: "Base volume", key: "base_volume", requiredBars: 1, format: (value) => `${formatVolume(value)} BTC` },
          { label: "20-bar avg volume", key: "average_base_volume_20", requiredBars: 20, format: (value) => `${formatVolume(value)} BTC` },
        ]} />
      </div>
      <p className="market-statistics-note">Market return measures source-price movement over one candle. Strategy return needs an accepted strategy/run baseline; realized PnL needs verified fills, fees, and position state. Both strategy return and realized PnL remain UNKNOWN here. These values are market-derived statistics only.</p>
    </section>
  );
}

function MarketEvidence({ dataset }: { dataset: MarketDataset }) {
  const { catalog } = dataset;
  return (
    <details className="market-source-evidence">
      <summary>Source integrity evidence · {catalog.days.length} UTC days</summary>
      <p>Catalog SHA-256: <code>{dataset.catalog_sha256}</code> · VERIFIED. Combined normalized candle SHA-256: <code>{catalog.ingestion.normalized_candles_sha256}</code> · Static public archives; not a live price source.</p>
      <div className="market-day-evidence-list">
        {catalog.days.map((day: MarketDay) => (
          <details key={day.date_utc} className="market-day-evidence">
            <summary>{day.date_utc} · {day.status} · {day.completeness.observed_interval_count}/{day.completeness.expected_interval_count} intervals · {day.completeness.missing_intervals_utc.length} missing</summary>
            <dl>
              <div><dt>Public archive</dt><dd><a href={day.source.archive_url} target="_blank" rel="noreferrer">Binance USD-M Futures BTCUSDT 5m · {day.source.archive_filename}</a></dd></div>
              <div><dt>Companion checksum</dt><dd><a href={day.source.checksum_url} target="_blank" rel="noreferrer">Publisher checksum file</a> · {day.source.checksum_verified ? "VERIFIED" : "UNVERIFIED"} · <code>{day.source.official_sha256 ?? "UNKNOWN"}</code></dd></div>
              <div><dt>Archive SHA-256</dt><dd><code>{day.source.archive_sha256 ?? "UNKNOWN"}</code></dd></div>
              <div><dt>Checksum file SHA-256</dt><dd><code>{day.source.checksum_file_sha256 ?? "UNKNOWN"}</code></dd></div>
              <div><dt>CSV SHA-256</dt><dd><code>{day.source.csv_sha256 ?? "UNKNOWN"}</code></dd></div>
              <div><dt>Normalized rows SHA-256</dt><dd><code>{day.ingestion.normalized_candles_sha256 ?? "UNKNOWN"}</code></dd></div>
              <div><dt>Archive / CSV size</dt><dd>{day.source.archive_bytes?.toLocaleString() ?? "UNKNOWN"} B / {day.source.csv_bytes?.toLocaleString() ?? "UNKNOWN"} B · {day.source.csv_member ?? "CSV unavailable"}</dd></div>
              <div><dt>Archive modified</dt><dd>{day.source.archive_last_modified_utc ? formatFullTime(day.source.archive_last_modified_utc) : "UNKNOWN"}</dd></div>
              <div><dt>Acquisition captured</dt><dd>{day.acquisition.archive_captured_at_utc ? `${formatFullTime(day.acquisition.archive_captured_at_utc)} archive · ${day.acquisition.checksum_captured_at_utc ? formatFullTime(day.acquisition.checksum_captured_at_utc) : "UNKNOWN"} checksum` : day.acquisition.source_origin === "EXISTING_ACCEPTED" ? "UNKNOWN · original accepted archive has no capture timestamp" : "NOT ACQUIRED"}</dd></div>
              <div><dt>Source response</dt><dd>Archive HTTP {day.source.archive_http_status ?? "UNKNOWN"} · checksum HTTP {day.source.checksum_http_status ?? "UNKNOWN"} · no redirects · observed {day.source.metadata_observed_at_utc ? formatFullTime(day.source.metadata_observed_at_utc) : "UNKNOWN"} · ETags <code>{day.source.archive_etag ?? "UNKNOWN"}</code> / <code>{day.source.checksum_etag ?? "UNKNOWN"}</code></dd></div>
              <div><dt>Coverage</dt><dd>{day.completeness.complete ? "COMPLETE · 288/288 · no missing intervals" : `${day.status} · ${day.completeness.observed_interval_count}/288 · missing ${day.completeness.missing_intervals_utc.length} interval(s)${day.reason_code ? ` · ${day.reason_code}` : ""}`}</dd></div>
              <div><dt>Cataloged partition</dt><dd><code>{day.ingestion.day_data_path ?? "UNKNOWN · no normalized rows retained"}</code></dd></div>
            </dl>
          </details>
        ))}
      </div>
      <p>Binance public-data terms · CC BY-NC-SA 4.0 · attributed local noncommercial research only.</p>
    </details>
  );
}

function EmptyCatalogState({ dataset }: { dataset: MarketDataset }) {
  const { catalog } = dataset;
  return (
    <section className="market-empty-state panel" aria-live="polite" role="status">
      <div className="panel-heading">
        <div><p className="eyebrow">PUBLIC MARKET DATA / READ ONLY</p><h2>Catalog verified; no candle rows are available</h2></div>
        <span className="status-label status-muted">{catalog.source_status} · 0 / {catalog.completeness.expected_interval_count.toLocaleString()} ROWS</span>
      </div>
      <p>The pinned catalog and its completeness record are valid, but no daily candle partitions contain available rows. Missing data remains explicit; no chart or replay is inferred.</p>
      <MarketEvidence dataset={dataset} />
    </section>
  );
}

function MarketMethodology() {
  return (
    <details className="market-methodology">
      <summary>Calculation method and limitations</summary>
      <p>Version qo.market-analytics.v1 uses verified BTCUSDT 5m source candles. Explore calculations are indexed to the selected candle and use only prior contiguous source rows. Replay recomputes against its current causal prefix and does not reuse Explore rows. The chart draws at most the last {MARKET_CHART_WINDOW_ROWS} source-time slots in Replay; missing intervals remain blank.</p>
      <ul>
        <li>1-bar change = current close − previous contiguous close; market return = current close / previous close − 1.</li>
        <li>SMA 10/20 use contiguous closes. EMA 10/20 start from an SMA seed, then use alpha = 2 / (period + 1).</li>
        <li>20-return realized volatility = square root of summed squared close-to-close log returns. It uses 20 contiguous five-minute returns, is not annualized, and displays as percent.</li>
        <li>Candle range = high − low; range percent = 100 × range / open. Volume is source base-asset BTC; average volume is the trailing 20-candle arithmetic mean including the selected candle.</li>
        <li>Missing five-minute intervals reset returns and rolling windows. No candles are filled; insufficient history remains unavailable; invalid or non-finite OHLCV is rejected.</li>
      </ul>
      <p>The admitted catalog covers 2026-09-15 through 2026-10-14 UTC. This short, single-market sample does not support claims about strategy performance, long-term behavior, or predictive market regimes.</p>
    </details>
  );
}

function ReadyMarketData({ dataset }: { dataset: MarketDataset }) {
  const { catalog } = dataset;
  const { days } = catalog;
  const { candles } = dataset;
  const [mode, setMode] = useState<ChartMode>("explore");
  const [selectedDayIndex, setSelectedDayIndex] = useState(() => Math.max(0, days.findIndex((day) => day.completeness.observed_interval_count > 0)));
  const [cursorIndex, setCursorIndex] = useState(0);
  const [inspectedTimestampMs, setInspectedTimestampMs] = useState<number | null>(null);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [playing, setPlaying] = useState(false);
  const [zoomFactor, setZoomFactor] = useState<(typeof MARKET_EXPLORE_ZOOM_LEVELS)[number]>(1);
  const [panOffsetSlots, setPanOffsetSlots] = useState(0);
  const [visibleOverlays, setVisibleOverlays] = useState<Record<OverlayKey, boolean>>({ sma10: false, sma20: true, ema10: false, ema20: true });

  const selectedExploreDay = days[selectedDayIndex];
  const selectedExploreCandles = useMemo(() => candles.filter((candle: Candle) => candle.start_utc.slice(0, 10) === selectedExploreDay.date_utc), [candles, selectedExploreDay.date_utc]);
  const selectedDayStartMs = Date.parse(`${selectedExploreDay.date_utc}T00:00:00.000Z`);
  const exploreWindow = useMemo(() => selectMarketExploreWindow(selectedExploreCandles, selectedDayStartMs, zoomFactor, panOffsetSlots), [panOffsetSlots, selectedDayStartMs, selectedExploreCandles, zoomFactor]);
  const defaultExploreCandle = exploreWindow.candles.at(-1)!;
  const selectedExploreCandle = exploreWindow.candles.find((candle: Candle) => candle.source_open_time_ms === inspectedTimestampMs) ?? defaultExploreCandle;
  const exploreDayLastGlobalIndex = candles.findIndex((candle: Candle) => candle.source_open_time_ms >= selectedDayStartMs + 86_400_000);
  const exploreAnalyticsEndIndex = exploreDayLastGlobalIndex < 0 ? candles.length : exploreDayLastGlobalIndex;
  const exploreAnalytics = useMemo(() => mode === "explore" ? calculateMarketAnalytics(selectMarketAnalyticsInput(candles, "explore", 0, exploreAnalyticsEndIndex)) : [], [candles, exploreAnalyticsEndIndex, mode]);
  const selectedExploreGlobalIndex = candles.findIndex((candle: Candle) => candle.source_open_time_ms === selectedExploreCandle.source_open_time_ms);
  const selectedExploreAnalytics = exploreAnalytics[selectedExploreGlobalIndex];
  const exploreChartAnalytics = exploreAnalytics.filter((row: AnalyticsRow) => row.source_open_time_ms >= exploreWindow.start_time_ms && row.source_open_time_ms <= exploreWindow.end_time_ms);

  const replayFrame = useMemo(() => createPublicMarketMultidayFrame(candles, cursorIndex), [cursorIndex, candles]);
  const replayAnalytics = useMemo(() => mode === "replay" ? calculateMarketAnalytics(selectMarketAnalyticsInput(candles, "replay", cursorIndex, 1)) : [], [cursorIndex, candles, mode]);
  const replayChartWindow = useMemo(() => selectMarketChartWindow(
    replayFrame.visible_candles,
    replayFrame.current_candle.source_open_time_ms,
    Date.parse(catalog.period.start_utc),
  ), [catalog.period.start_utc, replayFrame.current_candle.source_open_time_ms, replayFrame.visible_candles]);
  const replayChartAnalytics = replayAnalytics.filter((row) => row.source_open_time_ms >= replayChartWindow.start_time_ms);

  const currentDayIndex = mode === "explore" ? selectedDayIndex : days.findIndex((day: MarketDay) => day.date_utc === replayFrame.current_candle.start_utc.slice(0, 10));
  const currentDay = days[currentDayIndex];
  const activeWindow: ChartWindow = mode === "explore" ? exploreWindow : replayChartWindow;
  const activeChartAnalytics = mode === "explore" ? exploreChartAnalytics : replayChartAnalytics;
  const selectedCandle: Candle = mode === "explore" ? selectedExploreCandle : replayFrame.current_candle;
  const selectedAnalytics = mode === "explore" ? selectedExploreAnalytics : replayAnalytics.at(-1)!;
  const chartGaps = activeWindow.candles.slice(1).filter((candle: Candle, index: number) => (
    candle.source_open_time_ms - activeWindow.candles[index].source_open_time_ms > catalog.resolution.interval_ms
  )).length;
  const exploreObservedIndex = Math.max(0, exploreWindow.candles.findIndex((candle: Candle) => candle.source_open_time_ms === selectedExploreCandle.source_open_time_ms));
  const canPan = (exploreWindow.max_offset_slots ?? 0) > 0;

  function adjacentAvailableDayIndex(direction: -1 | 1) {
    for (let index = currentDayIndex + direction; index >= 0 && index < days.length; index += direction) {
      if (days[index].completeness.observed_interval_count > 0) return index;
    }
    return currentDayIndex;
  }

  useEffect(() => {
    if (!playing || cursorIndex >= candles.length - 1) return undefined;
    const timer = window.setTimeout(() => {
      const next = advanceMarketReplayCursor(cursorIndex, candles.length);
      setCursorIndex(next.cursor_index);
      if (next.at_end) setPlaying(false);
    }, Math.max(80, 600 / speed));
    return () => window.clearTimeout(timer);
  }, [cursorIndex, candles.length, playing, speed]);

  function selectDate(dayIndex: number) {
    const day = days[dayIndex];
    if (!day) return;
    const firstIndex = candles.findIndex((candle: Candle) => candle.start_utc.slice(0, 10) === day.date_utc);
    const dayCandles = candles.filter((candle: Candle) => candle.start_utc.slice(0, 10) === day.date_utc);
    if (firstIndex < 0 || dayCandles.length === 0) return;
    setPlaying(false);
    if (mode === "replay") {
      setCursorIndex(firstIndex);
    } else {
      setSelectedDayIndex(dayIndex);
      setInspectedTimestampMs(dayCandles.at(-1)!.source_open_time_ms);
      setZoomFactor(1);
      setPanOffsetSlots(0);
    }
  }

  function selectMode(nextMode: ChartMode) {
    if (nextMode === mode) return;
    setPlaying(false);
    if (nextMode === "replay") {
      const startIndex = candles.findIndex((candle: Candle) => candle.start_utc.slice(0, 10) === selectedExploreDay.date_utc);
      setCursorIndex(Math.max(0, startIndex));
    } else {
      const dayIndex = days.findIndex((day: MarketDay) => day.date_utc === replayFrame.current_candle.start_utc.slice(0, 10));
      const dayCandles = candles.filter((candle: Candle) => candle.start_utc.slice(0, 10) === replayFrame.current_candle.start_utc.slice(0, 10));
      if (dayIndex >= 0) {
        setSelectedDayIndex(dayIndex);
        setInspectedTimestampMs(dayCandles.at(-1)?.source_open_time_ms ?? replayFrame.current_candle.source_open_time_ms);
        setZoomFactor(1);
        setPanOffsetSlots(0);
      }
    }
    setMode(nextMode);
  }

  function toggleOverlay(key: OverlayKey) {
    setVisibleOverlays((currentVisibility) => toggleMarketOverlayVisibility(currentVisibility, key));
  }

  function stepReplay(step: -1 | 1) {
    setPlaying(false);
    setCursorIndex((index) => Math.max(0, Math.min(candles.length - 1, index + step)));
  }

  function startPlayback() {
    if (cursorIndex >= candles.length - 1) setCursorIndex(0);
    setPlaying(true);
  }

  function panTo(offset: number) {
    const maxOffset = exploreWindow.max_offset_slots ?? 0;
    const nextOffset = Math.min(maxOffset, Math.max(0, offset));
    setPanOffsetSlots(nextOffset);
    const nextWindow = selectMarketExploreWindow(selectedExploreCandles, selectedDayStartMs, zoomFactor, nextOffset);
    setInspectedTimestampMs(nextWindow.candles.at(-1)!.source_open_time_ms);
  }

  function changeZoom(nextZoom: (typeof MARKET_EXPLORE_ZOOM_LEVELS)[number]) {
    const nextWindowSlots = 288 / nextZoom;
    const nextMaxOffset = 288 - nextWindowSlots;
    const nextOffset = Math.min(nextMaxOffset, panOffsetSlots);
    setZoomFactor(nextZoom);
    setPanOffsetSlots(nextOffset);
    const nextWindow = selectMarketExploreWindow(selectedExploreCandles, selectedDayStartMs, nextZoom, nextOffset);
    setInspectedTimestampMs(nextWindow.candles.at(-1)!.source_open_time_ms);
  }

  const replayAtEnd = cursorIndex === candles.length - 1;
  const chartStartCandle = activeWindow.candles[0];
  const chartEndCandle = activeWindow.candles.at(-1)!;
  const replayProgress = `${replayFrame.visible_candles.length.toLocaleString()} / ${candles.length.toLocaleString()}`;

  return (
    <section className="market-data-workspace" aria-label="Read-only historical market data explorer">
      <div className="market-mode-banner">
        <span className="market-mode-marker" aria-hidden="true">M</span>
        <div><strong>MARKET HISTORY · READ ONLY</strong><span>Static BTCUSDT archive · No live feed, strategy run, orders, fills, or PnL</span></div>
        <span className={`status-label ${catalog.source_status === "AVAILABLE" ? "status-verified" : "status-muted"}`}>{catalog.source_status} · {candles.length.toLocaleString()} ROWS</span>
      </div>

      <article className="panel market-chart-panel">
        <div className="panel-heading market-heading">
          <div><p className="eyebrow">BINANCE USD-M FUTURES / BTCUSDT / 5m</p><h2>Historical market chart</h2><p className="market-subtitle">2026-09-15—2026-10-14 UTC · Fixed public archives · Historical market information only</p></div>
          <div className="market-data-status"><span className={`status-label ${catalog.source_status === "AVAILABLE" ? "status-verified" : "status-muted"}`}>SOURCE {catalog.source_status}</span><small>{catalog.completeness.observed_interval_count.toLocaleString()}/{catalog.completeness.expected_interval_count.toLocaleString()} rows · {days.length} days · {catalog.completeness.missing_interval_count.toLocaleString()} missing intervals</small></div>
        </div>

        <p className="market-first-use-hint">Start in Explore to inspect a complete date. Switch to Replay to reveal only the historical prefix through the cursor.</p>

        <div className="market-mode-controls" role="group" aria-label="Chart viewing mode">
          <button type="button" className={mode === "explore" ? "market-mode-choice active" : "market-mode-choice"} aria-pressed={mode === "explore"} onClick={() => selectMode("explore")}>
            <strong>Explore</strong><span>Explore — View all loaded historical candles</span>
          </button>
          <button type="button" className={mode === "replay" ? "market-mode-choice active" : "market-mode-choice"} aria-pressed={mode === "replay"} onClick={() => selectMode("replay")}>
            <strong>Replay</strong><span>Replay — Reveal candles one at a time</span>
          </button>
        </div>
        <p className="market-mode-description">{mode === "explore" ? "RETROSPECTIVE VIEW · The complete selected UTC date is visible. Metrics belong to the selected candle; later candles on the chart do not enter its calculations." : "CAUSAL VIEW · Only source candles and metrics through this cursor are displayed. The future portion of the selected date remains hidden."}</p>

        <div className="market-day-navigation" role="group" aria-label={mode === "explore" ? "Historical UTC date navigation" : "Replay UTC date navigation"}>
          <button type="button" onClick={() => selectDate(adjacentAvailableDayIndex(-1))} disabled={currentDayIndex <= 0}>← Previous day</button>
          <label htmlFor="market-day-select">{mode === "explore" ? "Historical date" : "Jump to UTC date"}</label>
          <select id="market-day-select" aria-label={mode === "explore" ? "Select historical UTC date" : "Jump replay cursor to UTC date"} value={currentDay.date_utc} onChange={(event) => selectDate(days.findIndex((day: MarketDay) => day.date_utc === event.target.value))}>
            {days.map((day: MarketDay) => <option key={day.date_utc} value={day.date_utc} disabled={day.completeness.observed_interval_count === 0}>{day.date_utc} · {day.status} · {day.completeness.observed_interval_count}/288</option>)}
          </select>
          <button type="button" onClick={() => selectDate(adjacentAvailableDayIndex(1))} disabled={currentDayIndex >= days.length - 1}>Next day →</button>
          <span className="market-day-coverage">{days.length} UTC days · {candles.length.toLocaleString()} source rows</span>
        </div>

        {mode === "explore" ? (
          <div className="market-explore-controls" role="group" aria-label="Explore chart zoom and pan">
            <div className="market-zoom-buttons">
              <span>Visible date window</span>
              {MARKET_EXPLORE_ZOOM_LEVELS.map((level) => <button key={level} type="button" aria-pressed={zoomFactor === level} onClick={() => changeZoom(level)}>{level === 1 ? "Full day" : `${288 / level} candles`}</button>)}
            </div>
            <label className="market-pan-control" htmlFor="market-pan"><span>Pan within selected date</span><input id="market-pan" type="range" min={0} max={exploreWindow.max_offset_slots ?? 0} step={1} value={panOffsetSlots} disabled={!canPan} onChange={(event) => panTo(Number(event.target.value))} /><output htmlFor="market-pan">{panOffsetSlots} / {exploreWindow.max_offset_slots ?? 0} slots</output></label>
          </div>
        ) : (
          <div className="market-replay-readout" aria-live="polite"><span>REPLAY CURSOR</span><strong>{formatFullTime(replayFrame.current_candle.start_utc)}</strong><span>{replayProgress} candles through cursor</span></div>
        )}

        <OverlayControls visibleOverlays={visibleOverlays} onToggle={toggleOverlay} />
        <CandleChart
          chartWindow={activeWindow}
          analytics={activeChartAnalytics}
          visibleOverlays={visibleOverlays}
          selectedTimestampMs={selectedCandle.source_open_time_ms}
          mode={mode}
          onSelectCandle={mode === "explore" ? setInspectedTimestampMs : undefined}
        />
        <VolumeChart chartWindow={activeWindow} analytics={activeChartAnalytics} />
        <p className="market-chart-window-note">{mode === "explore"
          ? `${currentDay.date_utc} UTC · ${activeWindow.candles.length} observed candles in ${activeWindow.slot_count} source-time slots · ${chartGaps} visible gap(s) · select a candle on the chart or with the inspector slider.`
          : `${chartStartCandle.start_utc.slice(0, 10)} ${chartStartCandle.start_utc.slice(11, 16)}—${chartEndCandle.start_utc.slice(0, 10)} ${chartEndCandle.start_utc.slice(11, 16)} UTC · ${activeWindow.candles.length} observed candles in ${activeWindow.slot_count} slots · ${chartGaps} gap(s) · maximum ${MARKET_CHART_WINDOW_ROWS} source-time slots.`}</p>

        {mode === "explore" ? (
          <div className="market-explore-inspector-control">
            <label htmlFor="market-inspect-candle">Inspect candle within visible Explore window</label>
            <input id="market-inspect-candle" type="range" min={0} max={Math.max(0, activeWindow.candles.length - 1)} step={1} value={exploreObservedIndex} onChange={(event) => setInspectedTimestampMs(activeWindow.candles[Number(event.target.value)].source_open_time_ms)} />
            <output htmlFor="market-inspect-candle">{exploreObservedIndex + 1} / {activeWindow.candles.length} observed candles</output>
          </div>
        ) : (
          <div className="market-transport" role="group" aria-label="Causal historical replay controls">
            <div className="market-transport-buttons">
              <button type="button" className="market-play-button" aria-label={playing ? "Pause replay" : "Play replay"} onClick={() => playing ? setPlaying(false) : startPlayback()}>{playing ? "Ⅱ Pause" : "▷ Play"}</button>
              <button type="button" aria-label="Step backward one candle" onClick={() => stepReplay(-1)} disabled={cursorIndex === 0}>← Step</button>
              <button type="button" aria-label="Step forward one candle" onClick={() => stepReplay(1)} disabled={replayAtEnd}>Step →</button>
              <button type="button" aria-label="Restart replay at the first source candle" onClick={() => { setPlaying(false); setCursorIndex(0); }}>↺ Restart</button>
              <label className="market-speed-select"><span>Speed</span><select aria-label="Replay speed" value={speed} onChange={(event) => setSpeed(Number(event.target.value) as (typeof SPEEDS)[number])}>{SPEEDS.map((value) => <option key={value} value={value}>{value}×</option>)}</select></label>
            </div>
            <div className="market-timeline-control">
              <label htmlFor="market-timeline">30-day causal timeline</label>
              <input id="market-timeline" type="range" min={0} max={candles.length - 1} step={1} value={cursorIndex} onChange={(event) => { setPlaying(false); setCursorIndex(Number(event.target.value)); }} />
              <output htmlFor="market-timeline">{cursorIndex + 1} / {candles.length}</output>
            </div>
            <p className="market-end-state" role="status">{replayAtEnd ? "END OF DATA · Replay is paused. Press Restart to return to the first candle." : playing ? "PLAYING · future candles and values remain hidden." : "PAUSED · Step or move the timeline to inspect the causal prefix."}</p>
          </div>
        )}
      </article>

      <MarketStatistics analytics={selectedAnalytics} mode={mode} />

      <div className="market-detail-grid">
        <article className="panel market-inspector">
          <div className="panel-heading"><div><p className="eyebrow">{mode === "explore" ? "SELECTED SOURCE CANDLE" : "SOURCE CANDLE / REPLAY CURSOR"}</p><h2>OHLCV inspection</h2></div><span className="source-stamp">{formatFullTime(selectedCandle.start_utc)}</span></div>
          <dl className="market-ohlcv-grid">
            <div><dt>OPEN · USDT</dt><dd>{formatPrice(selectedCandle.open)}</dd></div>
            <div><dt>HIGH · USDT</dt><dd>{formatPrice(selectedCandle.high)}</dd></div>
            <div><dt>LOW · USDT</dt><dd>{formatPrice(selectedCandle.low)}</dd></div>
            <div><dt>CLOSE · USDT</dt><dd>{formatPrice(selectedCandle.close)}</dd></div>
            <div><dt>BASE VOLUME</dt><dd>{formatVolume(selectedCandle.volume)} BTC</dd></div>
          </dl>
          <p className="market-time-semantics">Source open: <code>{selectedCandle.source_open_time_ms}</code> · Source close (inclusive): <code>{selectedCandle.source_close_time_ms}</code> · Normalized end (exclusive): <code>{selectedCandle.end_utc_exclusive}</code></p>
        </article>
        <aside className="panel market-help-panel">
          <div className="panel-heading"><div><p className="eyebrow">FIRST-TIME GUIDE</p><h2>How to use this chart</h2></div><span className="market-help-mark" aria-hidden="true">?</span></div>
          <ol>
            <li>Choose any admitted UTC date with verified candle rows.</li>
            <li>Use Explore for the complete day; zoom to 2× or 4× and pan across that date.</li>
            <li>Toggle SMA/EMA overlays, then click a candle or move the inspector slider to read OHLCV.</li>
            <li>Switch to Replay to reveal source candles through a single cursor.</li>
            <li>Use Play, Pause, Step, Restart, speed, or the historical timeline.</li>
            <li>Market return is price movement. Strategy return and realized PnL require separate verified strategy and execution evidence.</li>
          </ol>
        </aside>
      </div>

      <details className="market-evidence-panel">
        <summary>Source, integrity, and calculation details <span>Verified archive evidence and method notes</span></summary>
        <p>The fixed public dataset contains {candles.length.toLocaleString()} BTCUSDT five-minute observations from 2026-09-15 through 2026-10-14 UTC. Each row is shown only after the pinned catalog and normalized daily digests verify. It does not represent live market state.</p>
        <MarketEvidence dataset={dataset} />
        <MarketMethodology />
      </details>
      <p className="market-boundary-note">This workspace performs retrospective market inspection or causal historical market replay only. It creates no strategy run, order, fill, signal, PnL, bot event, engine runtime, or market collection. Strategy Replay V1 allowlists remain empty.</p>
    </section>
  );
}

export default function MarketDataExplorer() {
  const [readState, setReadState] = useState<ReadState>({ status: "loading" });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    void fetch("/api/public-market-catalog", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json())
      .then((payload: unknown) => resolvePublicMarketCatalogReadState(payload))
      .then((state) => { if (mounted) setReadState(state as ReadState); })
      .catch(() => { if (mounted) setReadState({ status: "error", reason: "PUBLIC_MARKET_CATALOG_READ_FAILED" }); });
    return () => { mounted = false; controller.abort(); };
  }, [reload]);

  function retryCatalog() {
    setReadState({ status: "loading" });
    setReload((current) => current + 1);
  }

  if (readState.status === "empty") return <EmptyCatalogState dataset={readState.dataset} />;
  if (readState.status !== "ready") return <EmptyMarketState state={readState} onRetry={retryCatalog} />;
  return <ReadyMarketData dataset={readState.dataset} />;
}
