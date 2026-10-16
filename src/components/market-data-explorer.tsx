"use client";

import { useEffect, useMemo, useState } from "react";
import candleDocument from "@/data/public-market/btcusdt-5m-2026-09-30--2026-10-02.json";
import { createPublicMarketMultidayFrame, resolvePublicMarketMultidayReadState } from "@/lib/public-market-multiday-contract.js";
import { MARKET_CHART_WINDOW_ROWS, marketChartBoundaryX, marketChartCenterX, selectMarketChartWindow } from "@/lib/market-chart-window.js";
import { calculateMarketAnalytics } from "@/lib/market-analytics.js";

const SPEEDS = [0.5, 1, 2, 4] as const;
const VIEW_WIDTH = 960;
const VIEW_HEIGHT = 320;
const PLOT = { left: 0, right: 14, top: 18, bottom: 31 };
const plotWidth = VIEW_WIDTH - PLOT.left - PLOT.right;
const plotHeight = VIEW_HEIGHT - PLOT.top - PLOT.bottom;
const OVERLAYS: { key: OverlayKey; field: OverlayField; label: string; className: string }[] = [
  { key: "sma10", field: "sma_10", label: "SMA 10", className: "market-overlay-sma-10" },
  { key: "sma20", field: "sma_20", label: "SMA 20", className: "market-overlay-sma-20" },
  { key: "ema10", field: "ema_10", label: "EMA 10", className: "market-overlay-ema-10" },
  { key: "ema20", field: "ema_20", label: "EMA 20", className: "market-overlay-ema-20" },
];

type MarketDataset = typeof candleDocument;
type Candle = MarketDataset["candles"][number];
type MarketDay = MarketDataset["days"][number];
type ChartWindow = { candles: Candle[]; start_time_ms: number; end_time_ms: number; slot_count: number };
type AnalyticsRow = ReturnType<typeof calculateMarketAnalytics>[number];
type OverlayKey = "sma10" | "sma20" | "ema10" | "ema20";
type OverlayField = "sma_10" | "sma_20" | "ema_10" | "ema_20";
type ReadState =
  | { status: "loading" }
  | { status: "missing"; reason: string }
  | { status: "error"; reason: string }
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

function formatWindowTime(value: string) {
  return `${value.slice(5, 10)} ${value.slice(11, 16)} UTC`;
}

function EmptyMarketState({ state }: { state: Exclude<ReadState, { status: "ready" }> }) {
  const copy = state.status === "loading"
    ? { title: "Checking local market data", detail: "Verifying the normalized candle rows against their pinned SHA-256." }
    : state.status === "missing"
      ? { title: "Market data unavailable", detail: "UNKNOWN · No approved local public-market archive is configured." }
      : { title: "Market data validation failed", detail: `ERROR · ${state.reason}. Candle rows are withheld.` };
  const tone = state.status === "error" ? "error" : "unknown";
  return (
    <section className="market-empty-state panel" aria-live="polite" role="status">
      <div className="panel-heading">
        <div><p className="eyebrow">PUBLIC MARKET DATA / READ ONLY</p><h2>{copy.title}</h2></div>
        <span className={`status-label status-${tone}`}>{state.status === "error" ? "ERROR" : state.status === "loading" ? "LOADING" : "UNKNOWN"}</span>
      </div>
      <p>{copy.detail}</p>
    </section>
  );
}

function overlayPath(candles: Candle[], analytics: AnalyticsRow[], field: OverlayField, y: (value: number) => number, window: ChartWindow) {
  let isNewSegment = true;
  const commands: string[] = [];
  analytics.forEach((row, index) => {
    if (row.gap_before) isNewSegment = true;
    const value = row[field];
    if (value === null) {
      isNewSegment = true;
      return;
    }
    const x = PLOT.left + marketChartCenterX(candles[index].source_open_time_ms, window, plotWidth);
    commands.push(`${isNewSegment ? "M" : "L"}${x.toFixed(2)},${y(value).toFixed(2)}`);
    isNewSegment = false;
  });
  return commands.join(" ");
}

function CandleChart({
  window,
  analytics,
  visibleOverlays,
}: {
  window: ChartWindow;
  analytics: AnalyticsRow[];
  visibleOverlays: Record<OverlayKey, boolean>;
}) {
  const { candles, slot_count: slotCount } = window;
  if (candles.length === 0) return null;
  const visibleOverlayValues = OVERLAYS.flatMap(({ key, field }) => visibleOverlays[key]
    ? analytics.flatMap((row) => row[field] === null ? [] : [row[field]]) : []);
  const low = Math.min(...candles.map((candle) => candle.low), ...visibleOverlayValues);
  const high = Math.max(...candles.map((candle) => candle.high), ...visibleOverlayValues);
  const padding = Math.max((high - low) * 0.08, Math.abs(high) * 0.00005);
  const minPrice = low - padding;
  const maxPrice = high + padding;
  const priceRange = maxPrice - minPrice || 1;
  const y = (price: number) => PLOT.top + ((maxPrice - price) / priceRange) * plotHeight;
  const slotWidth = plotWidth / slotCount;
  const bodyWidth = Math.max(2.2, Math.min(5, slotWidth * 0.72));
  const gridValues = Array.from({ length: 5 }, (_, index) => maxPrice - ((maxPrice - minPrice) * index) / 4);
  const activeOverlayLabels = OVERLAYS.filter(({ key }) => visibleOverlays[key]).map(({ label }) => label);
  const dayBoundaries = candles.flatMap((candle, index) => index > 0
    && candle.start_utc.slice(0, 10) !== candles[index - 1].start_utc.slice(0, 10) ? [index] : []);
  const firstCandle = candles[0];
  const lastCandle = candles.at(-1)!;

  return (
    <div className="market-chart-frame">
      <div className="market-axis-label-column" aria-hidden="true">
        {gridValues.map((value, index) => {
          const yPosition = PLOT.top + (plotHeight * index) / 4;
          return <span key={index} className="market-axis-label" style={{ top: `${(yPosition / VIEW_HEIGHT) * 100}%` }}>{formatPrice(value)}</span>;
        })}
      </div>
      <div className="market-chart-plot">
      <svg className="market-candle-chart" viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={`BTCUSDT 5 minute historical candlesticks from ${formatFullTime(firstCandle.start_utc)} through ${formatFullTime(lastCandle.start_utc)}. The chart shows at most ${MARKET_CHART_WINDOW_ROWS} five minute slots and preserves blank gaps. Price range ${formatPrice(minPrice)} to ${formatPrice(maxPrice)}. Visible overlays: ${activeOverlayLabels.join(", ") || "none"}.`}>
        {gridValues.map((value, index) => {
          const yPosition = PLOT.top + (plotHeight * index) / 4;
          return (
            <g key={index}>
              <line className="market-grid-line" x1={PLOT.left} x2={VIEW_WIDTH - PLOT.right} y1={yPosition} y2={yPosition} />
            </g>
          );
        })}
        <line className="market-axis-line" x1={PLOT.left} x2={PLOT.left} y1={PLOT.top} y2={VIEW_HEIGHT - PLOT.bottom} />
        <line className="market-axis-line" x1={PLOT.left} x2={VIEW_WIDTH - PLOT.right} y1={VIEW_HEIGHT - PLOT.bottom} y2={VIEW_HEIGHT - PLOT.bottom} />
        {dayBoundaries.map((index) => {
          const x = PLOT.left + marketChartBoundaryX(candles[index].source_open_time_ms, window, plotWidth);
          return <line key={`day-${candles[index].source_open_time_ms}`} className="market-day-boundary" x1={x} x2={x} y1={PLOT.top} y2={VIEW_HEIGHT - PLOT.bottom}><title>UTC day begins {candles[index].start_utc.slice(0, 10)}</title></line>;
        })}
        {candles.map((candle) => {
          const candleIndex = Math.round((candle.source_open_time_ms - window.start_time_ms) / 300_000);
          const x = PLOT.left + marketChartCenterX(candle.source_open_time_ms, window, plotWidth);
          const isUp = candle.close >= candle.open;
          const candleTop = Math.min(y(candle.open), y(candle.close));
          const candleBottom = Math.max(y(candle.open), y(candle.close));
          const bodyHeight = Math.max(1, candleBottom - candleTop);
          return (
            <g key={candle.source_open_time_ms} className={isUp ? "market-candle market-candle-up" : "market-candle market-candle-down"}>
              <line className="market-candle-wick" x1={x} x2={x} y1={y(candle.high)} y2={y(candle.low)} />
              <rect className="market-candle-body" data-slot={candleIndex} x={x - bodyWidth / 2} y={candleTop} width={bodyWidth} height={bodyHeight} />
            </g>
          );
        })}
        {OVERLAYS.filter(({ key }) => visibleOverlays[key]).map(({ key, field, className }) => (
          <path key={key} className={`market-indicator-line ${className}`} d={overlayPath(candles, analytics, field, y, window)} />
        ))}
      </svg>
      <span className="market-time-label market-time-start" aria-hidden="true">{formatWindowTime(firstCandle.start_utc)}</span>
      <span className="market-time-label market-time-end" aria-hidden="true">{formatWindowTime(lastCandle.start_utc)}</span>
      </div>
    </div>
  );
}

function VolumeChart({ window, analytics }: { window: ChartWindow; analytics: AnalyticsRow[] }) {
  const { candles, slot_count: slotCount } = window;
  const width = 960;
  const height = 84;
  const top = 8;
  const bottom = 70;
  const chartHeight = bottom - top;
  const slotWidth = width / slotCount;
  const maxVolume = Math.max(0, ...candles.map((candle) => candle.volume), ...analytics.flatMap((row) => row.average_base_volume_20 === null ? [] : [row.average_base_volume_20]));
  const scaleMax = maxVolume || 1;
  let started = false;
  const averageCommands: string[] = [];
  for (let index = 0; index < analytics.length; index += 1) {
    const row = analytics[index];
    if (row.gap_before) started = false;
    if (row.average_base_volume_20 === null) {
      started = false;
      continue;
    }
    const x = marketChartCenterX(candles[index].source_open_time_ms, window, width);
    const y = bottom - (row.average_base_volume_20 / scaleMax) * chartHeight;
    averageCommands.push(`${started ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`);
    started = true;
  }
  const averagePath = averageCommands.join(" ");

  return (
    <div className="market-volume-panel">
      <div className="market-volume-heading"><strong>BASE VOLUME · BTC</strong><span><i className="market-volume-legend" aria-hidden="true" />20-bar average</span></div>
      <svg className="market-volume-chart" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`Base-asset volume in BTC for ${candles.length} visible historical candles, with a trailing 20-candle average where available.`}>
        <line className="market-volume-grid" x1="0" x2={width} y1={top} y2={top} />
        <line className="market-volume-grid" x1="0" x2={width} y1={bottom} y2={bottom} />
        {candles.flatMap((candle, index) => index > 0
          && candle.start_utc.slice(0, 10) !== candles[index - 1].start_utc.slice(0, 10)
          ? [<line key={`volume-day-${candle.source_open_time_ms}`} className="market-day-boundary" x1={marketChartBoundaryX(candle.source_open_time_ms, window, width)} x2={marketChartBoundaryX(candle.source_open_time_ms, window, width)} y1={top} y2={bottom} />]
          : [])}
        {candles.map((candle) => {
          const center = marketChartCenterX(candle.source_open_time_ms, window, width);
          const barHeight = (candle.volume / scaleMax) * chartHeight;
          return <rect key={candle.source_open_time_ms} className="market-volume-bar" x={center - slotWidth / 2 + 0.6} y={bottom - barHeight} width={Math.max(1, slotWidth - 1.2)} height={barHeight}>
            <title>{formatFullTime(candle.start_utc)} · {formatVolume(candle.volume)} BTC</title>
          </rect>;
        })}
        {averagePath && <path className="market-volume-average" d={averagePath} />}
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
      <legend>Moving-average overlays</legend>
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
  entries,
  analytics,
}: {
  title: string;
  entries: { label: string; key: keyof AnalyticsRow; requiredBars: number; format: (value: number) => string }[];
  analytics: AnalyticsRow;
}) {
  return (
    <section className="market-statistics-group">
      <h3>{title}</h3>
      <dl className="market-metric-grid">
        {entries.map(({ label, key, requiredBars, format }) => {
          const value = analytics[key];
          const available = typeof value === "number";
          const status = analytics.gap_before ? "GAP · WINDOW RESET" : `INSUFFICIENT HISTORY · ${analytics.contiguous_candle_count}/${requiredBars} bars`;
          return (
            <div key={label} className="market-metric-row">
              <dt>{label}</dt>
              <dd>{available ? <strong>{format(value)}</strong> : <span className="market-metric-unavailable">{status}</span>}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function MarketStatistics({ analytics }: { analytics: AnalyticsRow }) {
  return (
    <section className="panel market-statistics" aria-label="Cursor-selected historical market metrics">
      <div className="panel-heading"><div><p className="eyebrow">CURSOR-SELECTED / MARKET-DERIVED</p><h2>Price and volume statistics</h2></div><span className="market-statistics-version">METRICS V1</span></div>
      <div className="market-statistics-groups">
        <MetricGroup title="Price movement" analytics={analytics} entries={[
          { label: "1-bar close change", key: "close_to_close_change", requiredBars: 2, format: formatSignedPrice },
          { label: "1-bar price return", key: "simple_return", requiredBars: 2, format: (value) => formatPercent(value) },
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
      <p className="market-statistics-note">SMA/EMA and average volume use the current candle plus 9/19 prior contiguous candles. RV20 uses 20 contiguous five-minute returns (21 candles). Warm-up values stay unavailable; these are market-derived, not strategy returns.</p>
    </section>
  );
}

function MarketEvidence({ dataset }: { dataset: MarketDataset }) {
  return (
    <details className="market-source-evidence">
      <summary>Source and integrity evidence · all three UTC days</summary>
      <p>Combined normalized candle SHA-256: <code>{dataset.ingestion.normalized_candles_sha256}</code> · VERIFIED</p>
      <div className="market-day-evidence-list">
        {dataset.days.map((day: MarketDay) => (
          <details key={day.date_utc} className="market-day-evidence">
            <summary>{day.date_utc} · {day.status} · {day.completeness.observed_interval_count}/{day.completeness.expected_interval_count} intervals · {day.completeness.missing_intervals_utc.length} missing</summary>
            <dl>
              <div><dt>Public archive</dt><dd><a href={day.source.archive_url} target="_blank" rel="noreferrer">Binance USD-M Futures BTCUSDT 5m · {day.source.archive_filename}</a></dd></div>
              <div><dt>Companion checksum</dt><dd><a href={day.source.checksum_url} target="_blank" rel="noreferrer">Publisher checksum file</a> · {day.source.checksum_verified ? "VERIFIED" : "UNVERIFIED"} · <code>{day.source.official_sha256}</code></dd></div>
              <div><dt>Archive SHA-256</dt><dd><code>{day.source.archive_sha256}</code></dd></div>
              <div><dt>Checksum file SHA-256</dt><dd><code>{day.source.checksum_file_sha256}</code></dd></div>
              <div><dt>CSV SHA-256</dt><dd><code>{day.source.csv_sha256}</code></dd></div>
              <div><dt>Normalized rows SHA-256</dt><dd><code>{day.ingestion.normalized_candles_sha256}</code></dd></div>
              <div><dt>Archive / CSV size</dt><dd>{day.source.archive_bytes.toLocaleString()} B / {day.source.csv_bytes.toLocaleString()} B · {day.source.csv_member}</dd></div>
              <div><dt>Archive modified</dt><dd>{formatFullTime(day.source.archive_last_modified_utc)}</dd></div>
              <div><dt>Acquisition captured</dt><dd>{day.acquisition.archive_captured_at_utc ? `${formatFullTime(day.acquisition.archive_captured_at_utc)} archive · ${day.acquisition.checksum_captured_at_utc ? formatFullTime(day.acquisition.checksum_captured_at_utc) : "UNKNOWN"} checksum` : "UNKNOWN · original accepted single-day record has no capture timestamp"}</dd></div>
              <div><dt>Source response</dt><dd>Archive HTTP {day.source.archive_http_status} · checksum HTTP {day.source.checksum_http_status} · no redirects · observed {formatFullTime(day.source.metadata_observed_at_utc)} · ETags <code>{day.source.archive_etag}</code> / <code>{day.source.checksum_etag}</code></dd></div>
              <div><dt>Coverage</dt><dd>{day.completeness.complete ? "COMPLETE · 288/288 · no missing intervals" : `INCOMPLETE · missing: ${day.completeness.missing_intervals_utc.join(", ") || "not reported"}`}</dd></div>
              <div><dt>Raw archive retained</dt><dd><code>{day.source.raw_storage_path}</code></dd></div>
            </dl>
          </details>
        ))}
      </div>
      <p>Binance public-data terms · CC BY-NC-SA 4.0 · attributed local noncommercial research only.</p>
    </details>
  );
}

function MarketMethodology() {
  return (
    <details className="market-methodology">
      <summary>Calculation method and limitations</summary>
      <p>Version qo.market-analytics.v1 uses verified BTCUSDT 5m source candles through the selected cursor. Calculations retain full precision; display formatting is rounded. The three UTC days form one continuous historical series; midnight alone does not reset indicators. The chart draws at most the last {MARKET_CHART_WINDOW_ROWS} source-time slots while analytics use the full available cursor prefix.</p>
      <ul>
        <li>1-bar change = current close − previous contiguous close; price return = current close / previous close − 1.</li>
        <li>SMA 10/20 use the current close and prior contiguous closes. EMA 10/20 start from an SMA seed, then use alpha = 2 / (period + 1).</li>
        <li>20-return realized volatility = square root of summed squared close-to-close log returns. It uses 20 contiguous five-minute returns, is not annualized, and displays as percent.</li>
        <li>Candle range = high − low; range percent = 100 × range / open. Volume is source base-asset BTC; average volume is the trailing 20-candle arithmetic mean including the selected candle.</li>
        <li>Missing five-minute intervals reset returns and rolling windows. No candles are filled, and chart spacing preserves empty intervals. Insufficient history remains unavailable; invalid or non-finite OHLCV is rejected.</li>
      </ul>
      <p>The sample covers only 2026-09-30 through 2026-10-02 UTC. It does not support claims about strategy performance, long-term behavior, or market regimes. Source terms remain CC BY-NC-SA 4.0 for local noncommercial research with attribution.</p>
    </details>
  );
}

function ReadyMarketData({ dataset }: { dataset: MarketDataset }) {
  const [cursorIndex, setCursorIndex] = useState(dataset.candles.length - 1);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [playing, setPlaying] = useState(false);
  const [visibleOverlays, setVisibleOverlays] = useState<Record<OverlayKey, boolean>>({ sma10: false, sma20: true, ema10: false, ema20: true });
  const frame = useMemo(() => createPublicMarketMultidayFrame(dataset.candles, cursorIndex), [dataset.candles, cursorIndex]);
  const analyticsSeries = useMemo(() => calculateMarketAnalytics(frame.visible_candles), [frame.visible_candles]);
  const current = frame.current_candle;
  const selectedAnalytics = analyticsSeries.at(-1)!;
  const selectedDayIndex = dataset.days.findIndex((day: MarketDay) => day.date_utc === current.start_utc.slice(0, 10));
  const selectedDay = dataset.days[selectedDayIndex];
  const chartWindow = useMemo(() => selectMarketChartWindow(
    frame.visible_candles,
    current.source_open_time_ms,
    Date.parse(dataset.period.start_utc),
  ), [current.source_open_time_ms, dataset.period.start_utc, frame.visible_candles]);
  const chartAnalytics = analyticsSeries.filter((row) => row.source_open_time_ms >= chartWindow.start_time_ms);
  const chartGaps = chartWindow.candles.slice(1).filter((candle, index) => (
    candle.source_open_time_ms - chartWindow.candles[index].source_open_time_ms > dataset.resolution.interval_ms
  )).length;

  useEffect(() => {
    if (!playing) return undefined;
    const atEnd = cursorIndex >= dataset.candles.length - 1;
    const timer = window.setTimeout(() => {
      if (atEnd) {
        setPlaying(false);
        return;
      }
      setCursorIndex(cursorIndex + 1);
    }, atEnd ? 0 : Math.max(30, 500 / speed));
    return () => window.clearTimeout(timer);
  }, [cursorIndex, dataset.candles.length, playing, speed]);

  function startPlayback() {
    if (frame.at_end) setCursorIndex(0);
    setPlaying(true);
  }

  function step(delta: -1 | 1) {
    setPlaying(false);
    setCursorIndex((index) => Math.max(0, Math.min(dataset.candles.length - 1, index + delta)));
  }

  function toggleOverlay(key: OverlayKey) {
    setVisibleOverlays((currentVisibility) => ({ ...currentVisibility, [key]: !currentVisibility[key] }));
  }

  function selectDay(dayIndex: number) {
    const day = dataset.days[dayIndex];
    if (!day) return;
    const firstIndex = dataset.candles.findIndex((candle: Candle) => candle.start_utc.slice(0, 10) === day.date_utc);
    if (firstIndex >= 0) {
      setPlaying(false);
      setCursorIndex(firstIndex);
    }
  }

  return (
    <section className="market-data-workspace" aria-label="Market-only historical data explorer">
      <div className="market-mode-banner">
        <span className="market-mode-marker" aria-hidden="true">M</span>
        <div><strong>MARKET ONLY · HISTORICAL</strong><span>Not bot replay · Not backtest · Not live market monitoring</span></div>
        <span className="status-label status-verified">3 SOURCE DAYS AVAILABLE</span>
      </div>

      <article className="panel market-chart-panel">
        <div className="panel-heading market-heading">
          <div><p className="eyebrow">BINANCE USD-M FUTURES / BTCUSDT / 5m</p><h2>Historical candlesticks</h2><p className="market-subtitle">2026-09-30—2026-10-02 UTC · Fixed public archives · No trading engine or strategy events</p></div>
          <div className="market-data-status"><span className="status-label status-verified">AVAILABLE</span><small>{dataset.completeness.observed_interval_count}/{dataset.completeness.expected_interval_count} intervals · {dataset.days.length} complete days · {dataset.completeness.missing_intervals_utc.length} gaps</small></div>
        </div>
        <div className="market-day-navigation" role="group" aria-label="Historical UTC day navigation">
          <button type="button" onClick={() => selectDay(selectedDayIndex - 1)} disabled={selectedDayIndex <= 0}>← Previous day</button>
          <label htmlFor="market-day-select">UTC date</label>
          <select id="market-day-select" aria-label="Select historical UTC date" value={selectedDay.date_utc} onChange={(event) => selectDay(dataset.days.findIndex((day: MarketDay) => day.date_utc === event.target.value))}>
            {dataset.days.map((day: MarketDay) => <option key={day.date_utc} value={day.date_utc}>{day.date_utc} · {day.status} · {day.completeness.observed_interval_count}/288</option>)}
          </select>
          <button type="button" onClick={() => selectDay(selectedDayIndex + 1)} disabled={selectedDayIndex >= dataset.days.length - 1}>Next day →</button>
          <span className="market-day-coverage">{dataset.days.length} / 3 days · {dataset.completeness.observed_interval_count.toLocaleString()} / {dataset.completeness.expected_interval_count.toLocaleString()} 5m rows</span>
        </div>
        <div className="market-time-readout"><span>PLAYBACK CURSOR</span><strong>{formatFullTime(current.start_utc)}</strong><span>{frame.visible_candles.length.toLocaleString()} / {dataset.candles.length.toLocaleString()} CANDLES THROUGH CURSOR</span></div>
        <OverlayControls visibleOverlays={visibleOverlays} onToggle={toggleOverlay} />
        <CandleChart window={chartWindow} analytics={chartAnalytics} visibleOverlays={visibleOverlays} />
        <VolumeChart window={chartWindow} analytics={chartAnalytics} />
        <p className="market-chart-window-note">Chart window: {chartWindow.slot_count} source-time slots · {chartWindow.candles.length} observed candles · {chartGaps} gap(s) · indicators retain continuous cursor history.</p>
        <div className="market-transport" role="group" aria-label="Historical playback controls">
          <div className="market-transport-buttons">
            <button type="button" className="market-play-button" aria-label={playing ? "Pause playback" : frame.at_end ? "Restart playback from beginning" : "Play playback"} onClick={() => playing ? setPlaying(false) : startPlayback()}>{playing ? "Ⅱ Pause" : frame.at_end ? "↺ Restart" : "▷ Play"}</button>
            <button type="button" aria-label="Step backward one candle" onClick={() => step(-1)} disabled={cursorIndex === 0}>← Step</button>
            <button type="button" aria-label="Step forward one candle" onClick={() => step(1)} disabled={frame.at_end}>Step →</button>
            <label className="market-speed-select"><span>Speed</span><select aria-label="Playback speed" value={speed} onChange={(event) => setSpeed(Number(event.target.value) as (typeof SPEEDS)[number])}>{SPEEDS.map((value) => <option key={value} value={value}>{value}×</option>)}</select></label>
          </div>
          <div className="market-timeline-control">
            <label htmlFor="market-timeline">3-day timeline</label>
            <input id="market-timeline" type="range" min={0} max={dataset.candles.length - 1} step={1} value={cursorIndex} aria-label="Playback timeline" onChange={(event) => { setPlaying(false); setCursorIndex(Number(event.target.value)); }} />
            <output htmlFor="market-timeline">{selectedDay.date_utc} · {cursorIndex + 1}/{dataset.candles.length}</output>
          </div>
          <p className="market-end-state" role="status">{frame.at_end ? "END OF DATA · PLAYBACK PAUSED. Restart begins at the first candle." : playing ? "PLAYING · candles and calculated values after the cursor are withheld." : "PAUSED · step or move the timeline to inspect historical candles."}</p>
        </div>
      </article>

      <MarketStatistics analytics={selectedAnalytics} />

      <div className="market-detail-grid">
        <article className="panel market-inspector">
          <div className="panel-heading"><div><p className="eyebrow">SOURCE CANDLE / CURRENT CURSOR</p><h2>OHLCV inspection</h2></div><span className="source-stamp">{formatFullTime(current.start_utc)}</span></div>
          <dl className="market-ohlcv-grid">
            <div><dt>OPEN</dt><dd>{formatPrice(current.open)}</dd></div>
            <div><dt>HIGH</dt><dd>{formatPrice(current.high)}</dd></div>
            <div><dt>LOW</dt><dd>{formatPrice(current.low)}</dd></div>
            <div><dt>CLOSE</dt><dd>{formatPrice(current.close)}</dd></div>
            <div><dt>VOLUME</dt><dd>{formatVolume(current.volume)} BTC</dd></div>
          </dl>
          <p className="market-time-semantics">Source open: <code>{current.source_open_time_ms}</code> · Source close (inclusive): <code>{current.source_close_time_ms}</code> · Normalized end (exclusive): <code>{current.end_utc_exclusive}</code></p>
        </article>
        <aside className="panel market-source-card">
          <div className="panel-heading"><div><p className="eyebrow">PUBLIC SOURCE / FIXED LOCAL COPY</p><h2>Verified provenance</h2></div><span className="status-label status-verified">3 ARCHIVES SHA MATCH</span></div>
          <p>The publisher checksum matches the stored archive SHA-256. The normalized candle rows are displayed only after their pinned content digest also verifies. Source terms: CC BY-NC-SA 4.0 · local noncommercial research with attribution.</p>
          <div className="market-source-facts"><span>UTC COVERAGE <strong>2026-09-30—2026-10-02</strong></span><span>INTERVAL <strong>5 MINUTES</strong></span><span>OBSERVATIONS <strong>{dataset.candles.length.toLocaleString()}</strong></span></div>
          <MarketEvidence dataset={dataset} />
          <MarketMethodology />
        </aside>
      </div>
      <p className="market-boundary-note">Price changes and returns here are historical market statistics, not bot strategy results or trading returns. This view creates no run ID, signal, order, fill, PnL, bot event, or runtime claim. Strategy Replay V1 remains empty and unchanged.</p>
    </section>
  );
}

export default function MarketDataExplorer() {
  const [readState, setReadState] = useState<ReadState>({ status: "loading" });

  useEffect(() => {
    let mounted = true;
    void resolvePublicMarketMultidayReadState(candleDocument).then((state) => {
      if (mounted) setReadState(state as ReadState);
    });
    return () => { mounted = false; };
  }, []);

  if (readState.status !== "ready") return <EmptyMarketState state={readState} />;
  return <ReadyMarketData dataset={readState.dataset} />;
}
