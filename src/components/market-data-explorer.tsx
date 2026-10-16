"use client";

import { useEffect, useMemo, useState } from "react";
import candleDocument from "@/data/public-market/btcusdt-5m-2026-10-01.json";
import { createPublicMarketFrame, resolvePublicMarketReadState } from "@/lib/public-market-contract.js";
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

function formatTime(value: string) {
  return value.slice(11, 16) + " UTC";
}

function formatFullTime(value: string) {
  return value.replace("T", " ").replace(".000Z", " UTC");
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

function overlayPath(candles: Candle[], analytics: AnalyticsRow[], field: OverlayField, y: (value: number) => number) {
  const startMs = Date.parse("2026-10-01T00:00:00.000Z");
  const slotWidth = plotWidth / 288;
  let isNewSegment = true;
  const commands: string[] = [];
  analytics.forEach((row, index) => {
    const value = row[field];
    if (value === null) {
      isNewSegment = true;
      return;
    }
    const candleIndex = Math.round((candles[index].source_open_time_ms - startMs) / 300_000);
    const x = PLOT.left + (candleIndex + 0.5) * slotWidth;
    commands.push(`${isNewSegment ? "M" : "L"}${x.toFixed(2)},${y(value).toFixed(2)}`);
    isNewSegment = false;
  });
  return commands.join(" ");
}

function CandleChart({
  candles,
  analytics,
  visibleOverlays,
}: {
  candles: Candle[];
  analytics: AnalyticsRow[];
  visibleOverlays: Record<OverlayKey, boolean>;
}) {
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
  const startMs = Date.parse("2026-10-01T00:00:00.000Z");
  const slotWidth = plotWidth / 288;
  const bodyWidth = Math.max(2.2, Math.min(5, slotWidth * 0.72));
  const gridValues = Array.from({ length: 5 }, (_, index) => maxPrice - ((maxPrice - minPrice) * index) / 4);
  const activeOverlayLabels = OVERLAYS.filter(({ key }) => visibleOverlays[key]).map(({ label }) => label);

  return (
    <div className="market-chart-frame">
      <div className="market-axis-label-column" aria-hidden="true">
        {gridValues.map((value, index) => {
          const yPosition = PLOT.top + (plotHeight * index) / 4;
          return <span key={index} className="market-axis-label" style={{ top: `${(yPosition / VIEW_HEIGHT) * 100}%` }}>{formatPrice(value)}</span>;
        })}
      </div>
      <div className="market-chart-plot">
      <svg className="market-candle-chart" viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={`BTCUSDT 5 minute historical candlesticks through ${formatFullTime(candles.at(-1)!.start_utc)}. Price range ${formatPrice(minPrice)} to ${formatPrice(maxPrice)}. Visible overlays: ${activeOverlayLabels.join(", ") || "none"}.`}>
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
        {candles.map((candle) => {
          const index = Math.round((candle.source_open_time_ms - startMs) / 300_000);
          const x = PLOT.left + (index + 0.5) * slotWidth;
          const isUp = candle.close >= candle.open;
          const candleTop = Math.min(y(candle.open), y(candle.close));
          const candleBottom = Math.max(y(candle.open), y(candle.close));
          const bodyHeight = Math.max(1, candleBottom - candleTop);
          return (
            <g key={candle.source_open_time_ms} className={isUp ? "market-candle market-candle-up" : "market-candle market-candle-down"}>
              <line className="market-candle-wick" x1={x} x2={x} y1={y(candle.high)} y2={y(candle.low)} />
              <rect className="market-candle-body" x={x - bodyWidth / 2} y={candleTop} width={bodyWidth} height={bodyHeight} />
            </g>
          );
        })}
        {OVERLAYS.filter(({ key }) => visibleOverlays[key]).map(({ key, field, className }) => (
          <path key={key} className={`market-indicator-line ${className}`} d={overlayPath(candles, analytics, field, y)} />
        ))}
      </svg>
      <span className="market-time-label market-time-start" aria-hidden="true">00:00</span>
      <span className="market-time-label market-time-end" aria-hidden="true">{formatTime(candles.at(-1)!.start_utc)}</span>
      </div>
    </div>
  );
}

function VolumeChart({ candles, analytics }: { candles: Candle[]; analytics: AnalyticsRow[] }) {
  const width = 960;
  const height = 84;
  const top = 8;
  const bottom = 70;
  const chartHeight = bottom - top;
  const slotWidth = width / 288;
  const startMs = Date.parse("2026-10-01T00:00:00.000Z");
  const maxVolume = Math.max(0, ...candles.map((candle) => candle.volume), ...analytics.flatMap((row) => row.average_base_volume_20 === null ? [] : [row.average_base_volume_20]));
  const scaleMax = maxVolume || 1;
  let started = false;
  const averageCommands: string[] = [];
  for (let index = 0; index < analytics.length; index += 1) {
    const row = analytics[index];
    if (row.average_base_volume_20 === null) {
      started = false;
      continue;
    }
    const candleIndex = Math.round((candles[index].source_open_time_ms - startMs) / 300_000);
    const x = (candleIndex + 0.5) * slotWidth;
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
        {candles.map((candle) => {
          const candleIndex = Math.round((candle.source_open_time_ms - startMs) / 300_000);
          const barHeight = (candle.volume / scaleMax) * chartHeight;
          return <rect key={candle.source_open_time_ms} className="market-volume-bar" x={candleIndex * slotWidth + 0.6} y={bottom - barHeight} width={Math.max(1, slotWidth - 1.2)} height={barHeight}>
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
  const { source, completeness } = dataset;
  return (
    <details className="market-source-evidence">
      <summary>Source and integrity evidence</summary>
      <dl>
        <div><dt>Public source</dt><dd><a href={source.archive_url} target="_blank" rel="noreferrer">Binance USD-M Futures archive</a></dd></div>
        <div><dt>Archive SHA-256</dt><dd><code>{source.archive_sha256}</code></dd></div>
        <div><dt>Publisher checksum</dt><dd><code>{source.official_sha256}</code> · VERIFIED</dd></div>
        <div><dt>Rendered candle rows SHA-256</dt><dd><code>{dataset.ingestion.normalized_candles_sha256}</code> · VERIFIED</dd></div>
        <div><dt>Archive / CSV</dt><dd>{source.archive_bytes.toLocaleString()} B / {source.csv_bytes.toLocaleString()} B · {source.csv_member}</dd></div>
        <div><dt>Archive modified</dt><dd>{formatFullTime(source.archive_last_modified_utc)}</dd></div>
        <div><dt>Rows</dt><dd>{completeness.observed_interval_count}/{completeness.expected_interval_count} 5m intervals · {completeness.complete ? "COMPLETE" : "INCOMPLETE"}</dd></div>
        <div><dt>Raw retention</dt><dd><code>{source.raw_storage_path}</code></dd></div>
        <div><dt>Terms</dt><dd>Binance public-data terms · CC BY-NC-SA 4.0 · local noncommercial research attribution</dd></div>
        <div><dt>CSV SHA-256</dt><dd><code>{source.csv_sha256}</code></dd></div>
      </dl>
    </details>
  );
}

function MarketMethodology() {
  return (
    <details className="market-methodology">
      <summary>Calculation method and limitations</summary>
      <p>Version qo.market-analytics.v1 uses only verified BTCUSDT 5m source candles through the selected cursor. Calculations retain full precision; display formatting is rounded.</p>
      <ul>
        <li>1-bar change = current close − previous contiguous close; price return = current close / previous close − 1.</li>
        <li>SMA 10/20 use the current close and prior contiguous closes. EMA 10/20 start from an SMA seed, then use alpha = 2 / (period + 1).</li>
        <li>20-return realized volatility = square root of summed squared close-to-close log returns. It uses 20 contiguous five-minute returns, is not annualized, and displays as percent.</li>
        <li>Candle range = high − low; range percent = 100 × range / open. Volume is source base-asset BTC; average volume is the trailing 20-candle arithmetic mean including the selected candle.</li>
        <li>Missing intervals reset returns and rolling windows. No candles are filled. Insufficient history remains unavailable; invalid or non-finite OHLCV is rejected.</li>
      </ul>
      <p>Only one UTC day is available. This sample does not support claims about strategy performance, long-term behavior, or market regimes. Source terms remain CC BY-NC-SA 4.0 for local noncommercial research with attribution.</p>
    </details>
  );
}

function ReadyMarketData({ dataset }: { dataset: MarketDataset }) {
  const [cursorIndex, setCursorIndex] = useState(dataset.candles.length - 1);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [playing, setPlaying] = useState(false);
  const [visibleOverlays, setVisibleOverlays] = useState<Record<OverlayKey, boolean>>({ sma10: false, sma20: true, ema10: false, ema20: true });
  const frame = useMemo(() => createPublicMarketFrame(dataset.candles, cursorIndex), [dataset.candles, cursorIndex]);
  const analyticsSeries = useMemo(() => calculateMarketAnalytics(frame.visible_candles), [frame.visible_candles]);
  const current = frame.current_candle;
  const selectedAnalytics = analyticsSeries.at(-1)!;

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

  return (
    <section className="market-data-workspace" aria-label="Market-only historical data explorer">
      <div className="market-mode-banner">
        <span className="market-mode-marker" aria-hidden="true">M</span>
        <div><strong>MARKET ONLY · HISTORICAL</strong><span>Not bot replay · Not backtest · Not live market monitoring</span></div>
        <span className="status-label status-verified">SOURCE AVAILABLE</span>
      </div>

      <article className="panel market-chart-panel">
        <div className="panel-heading market-heading">
          <div><p className="eyebrow">BINANCE USD-M FUTURES / BTCUSDT / 5m</p><h2>Historical candlesticks</h2><p className="market-subtitle">2026-10-01 UTC · Fixed daily archive · No trading engine or strategy events</p></div>
          <div className="market-data-status"><span className="status-label status-verified">AVAILABLE</span><small>{dataset.completeness.observed_interval_count}/{dataset.completeness.expected_interval_count} intervals · {dataset.completeness.complete ? "COMPLETE" : "INCOMPLETE"}</small></div>
        </div>
        <div className="market-time-readout"><span>PLAYBACK CURSOR</span><strong>{formatFullTime(current.start_utc)}</strong><span>{frame.visible_candles.length} / {dataset.candles.length} CANDLES VISIBLE</span></div>
        <OverlayControls visibleOverlays={visibleOverlays} onToggle={toggleOverlay} />
        <CandleChart candles={frame.visible_candles} analytics={analyticsSeries} visibleOverlays={visibleOverlays} />
        <VolumeChart candles={frame.visible_candles} analytics={analyticsSeries} />
        <div className="market-transport" role="group" aria-label="Historical playback controls">
          <div className="market-transport-buttons">
            <button type="button" className="market-play-button" aria-label={playing ? "Pause playback" : frame.at_end ? "Restart playback from beginning" : "Play playback"} onClick={() => playing ? setPlaying(false) : startPlayback()}>{playing ? "Ⅱ Pause" : frame.at_end ? "↺ Restart" : "▷ Play"}</button>
            <button type="button" aria-label="Step backward one candle" onClick={() => step(-1)} disabled={cursorIndex === 0}>← Step</button>
            <button type="button" aria-label="Step forward one candle" onClick={() => step(1)} disabled={frame.at_end}>Step →</button>
            <label className="market-speed-select"><span>Speed</span><select aria-label="Playback speed" value={speed} onChange={(event) => setSpeed(Number(event.target.value) as (typeof SPEEDS)[number])}>{SPEEDS.map((value) => <option key={value} value={value}>{value}×</option>)}</select></label>
          </div>
          <div className="market-timeline-control">
            <label htmlFor="market-timeline">Timeline</label>
            <input id="market-timeline" type="range" min={0} max={dataset.candles.length - 1} step={1} value={cursorIndex} aria-label="Playback timeline" onChange={(event) => { setPlaying(false); setCursorIndex(Number(event.target.value)); }} />
            <output htmlFor="market-timeline">{cursorIndex + 1}/{dataset.candles.length}</output>
          </div>
          <p className="market-end-state" role="status">{frame.at_end ? "END OF DATA · PLAYBACK PAUSED. Restart begins at the first candle." : playing ? "PLAYING · candles after the cursor are withheld from the chart and inspector." : "PAUSED · step or move the timeline to inspect historical candles."}</p>
        </div>
      </article>

      <MarketStatistics analytics={selectedAnalytics} />

      <div className="market-detail-grid">
        <article className="panel market-inspector">
          <div className="panel-heading"><div><p className="eyebrow">SOURCE CANDLE / CURRENT CURSOR</p><h2>OHLCV inspection</h2></div><span className="source-stamp">{formatTime(current.start_utc)}</span></div>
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
          <div className="panel-heading"><div><p className="eyebrow">PUBLIC SOURCE / FIXED LOCAL COPY</p><h2>Verified provenance</h2></div><span className="status-label status-verified">ARCHIVE SHA MATCH</span></div>
          <p>The publisher checksum matches the stored archive SHA-256. The normalized candle rows are displayed only after their pinned content digest also verifies. Source terms: CC BY-NC-SA 4.0 · local noncommercial research with attribution.</p>
          <div className="market-source-facts"><span>DATA DATE <strong>2026-10-01 UTC</strong></span><span>INTERVAL <strong>5 MINUTES</strong></span><span>OBSERVATIONS <strong>{dataset.candles.length}</strong></span></div>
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
    void resolvePublicMarketReadState(candleDocument).then((state) => {
      if (mounted) setReadState(state as ReadState);
    });
    return () => { mounted = false; };
  }, []);

  if (readState.status !== "ready") return <EmptyMarketState state={readState} />;
  return <ReadyMarketData dataset={readState.dataset} />;
}
