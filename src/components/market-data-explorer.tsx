"use client";

import { useEffect, useMemo, useState } from "react";
import candleDocument from "@/data/public-market/btcusdt-5m-2026-10-01.json";
import { createPublicMarketFrame, resolvePublicMarketReadState } from "@/lib/public-market-contract.js";

const SPEEDS = [0.5, 1, 2, 4] as const;
const VIEW_WIDTH = 960;
const VIEW_HEIGHT = 320;
const PLOT = { left: 0, right: 14, top: 18, bottom: 31 };
const plotWidth = VIEW_WIDTH - PLOT.left - PLOT.right;
const plotHeight = VIEW_HEIGHT - PLOT.top - PLOT.bottom;

type MarketDataset = typeof candleDocument;
type Candle = MarketDataset["candles"][number];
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

function CandleChart({ candles }: { candles: Candle[] }) {
  if (candles.length === 0) return null;
  const low = Math.min(...candles.map((candle) => candle.low));
  const high = Math.max(...candles.map((candle) => candle.high));
  const padding = Math.max((high - low) * 0.08, Math.abs(high) * 0.00005);
  const minPrice = low - padding;
  const maxPrice = high + padding;
  const priceRange = maxPrice - minPrice || 1;
  const y = (price: number) => PLOT.top + ((maxPrice - price) / priceRange) * plotHeight;
  const startMs = Date.parse("2026-10-01T00:00:00.000Z");
  const slotWidth = plotWidth / 288;
  const bodyWidth = Math.max(2.2, Math.min(5, slotWidth * 0.72));
  const gridValues = Array.from({ length: 5 }, (_, index) => maxPrice - ((maxPrice - minPrice) * index) / 4);

  return (
    <div className="market-chart-frame">
      <div className="market-axis-label-column" aria-hidden="true">
        {gridValues.map((value, index) => {
          const yPosition = PLOT.top + (plotHeight * index) / 4;
          return <span key={index} className="market-axis-label" style={{ top: `${(yPosition / VIEW_HEIGHT) * 100}%` }}>{formatPrice(value)}</span>;
        })}
      </div>
      <div className="market-chart-plot">
      <svg className="market-candle-chart" viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={`BTCUSDT 5 minute historical candlesticks through ${formatFullTime(candles.at(-1)!.start_utc)}. Price range ${formatPrice(minPrice)} to ${formatPrice(maxPrice)}.`}>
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
      </svg>
      <span className="market-time-label market-time-start" aria-hidden="true">00:00</span>
      <span className="market-time-label market-time-end" aria-hidden="true">{formatTime(candles.at(-1)!.start_utc)}</span>
      </div>
    </div>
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

function ReadyMarketData({ dataset }: { dataset: MarketDataset }) {
  const [cursorIndex, setCursorIndex] = useState(dataset.candles.length - 1);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [playing, setPlaying] = useState(false);
  const frame = useMemo(() => createPublicMarketFrame(dataset.candles, cursorIndex), [dataset.candles, cursorIndex]);
  const current = frame.current_candle;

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
        <CandleChart candles={frame.visible_candles} />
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
          <p>The publisher checksum matches the stored archive SHA-256. The normalized candle rows are displayed only after their pinned content digest also verifies.</p>
          <div className="market-source-facts"><span>DATA DATE <strong>2026-10-01 UTC</strong></span><span>INTERVAL <strong>5 MINUTES</strong></span><span>OBSERVATIONS <strong>{dataset.candles.length}</strong></span></div>
          <MarketEvidence dataset={dataset} />
        </aside>
      </div>
      <p className="market-boundary-note">This view contains historical market candles only. It creates no run ID, strategy, signal, order, fill, PnL, bot event, or runtime claim. Strategy Replay V1 remains empty and unchanged.</p>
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
