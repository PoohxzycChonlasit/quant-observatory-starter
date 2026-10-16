"use client";

import { useEffect, useMemo, useState } from "react";
import { resolvePublicMarketCatalogReadState } from "@/lib/public-market-catalog-contract.js";
import { calculateMarketResearchAnalytics } from "@/lib/market-research-analytics.js";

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
  completeness: { observed_interval_count: number; expected_interval_count: number; missing_intervals_utc: string[]; complete: boolean };
};
type MarketDataset = {
  catalog_sha256: string;
  catalog: {
    dataset_id: string;
    source_status: string;
    period: { start_utc: string; end_utc_exclusive: string };
    days: MarketDay[];
    completeness: { expected_interval_count: number; observed_interval_count: number; missing_interval_count: number; complete: boolean };
    ingestion: { normalized_candles_sha256: string };
  };
  candles: Candle[];
};
type Analytics = ReturnType<typeof calculateMarketResearchAnalytics>;
type ReadState =
  | { status: "loading" }
  | { status: "missing" | "error"; reason: string }
  | { status: "empty"; dataset: MarketDataset }
  | { status: "ready"; dataset: MarketDataset };
type WindowChoice = "30d" | "7d" | "1d";
type DailyMetric = "return" | "range" | "volume";
type HourMetric = "absolute-return" | "range" | "volume";

const WINDOW_CHOICES: { value: WindowChoice; label: string; rows: number }[] = [
  { value: "30d", label: "Full 30 days", rows: 8_640 },
  { value: "7d", label: "Latest 7 days", rows: 2_016 },
  { value: "1d", label: "Latest UTC day", rows: 288 },
];

function formatPrice(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "UNKNOWN";
  return `${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;
}

function formatNumber(value: number | null | undefined, digits = 3) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "INSUFFICIENT HISTORY";
  return value.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

function formatPercent(value: number | null | undefined, digits = 3) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "INSUFFICIENT HISTORY";
  return `${(value * 100).toFixed(digits)}%`;
}

function selectedDailyValue(day: Analytics["daily"][number], metric: DailyMetric) {
  if (metric === "return") return day.close_to_close_return === null ? null : day.close_to_close_return * 100;
  if (metric === "range") return day.price_range_percent;
  return day.base_volume_btc;
}

function dailyMetricLabel(metric: DailyMetric) {
  if (metric === "return") return "Daily close-to-close price return · percent";
  if (metric === "range") return "Daily high-low price range · percent of open";
  return "Daily base volume · BTC";
}

function DailyComparisonChart({ days, metric }: { days: Analytics["daily"]; metric: DailyMetric }) {
  const values = days.map((day) => selectedDailyValue(day, metric));
  const present = values.filter((value): value is number => value !== null && Number.isFinite(value));
  const maxMagnitude = Math.max(0, ...present.map(Math.abs));
  const isSigned = metric === "return";
  const baseline = isSigned ? 81 : 143;
  const scale = maxMagnitude === 0 ? 0 : (isSigned ? 58 : 121) / maxMagnitude;
  const slotWidth = 860 / Math.max(1, days.length);
  const barWidth = Math.max(2, Math.min(18, slotWidth * 0.58));
  const labels = days.length > 1 ? [days[0], days[Math.floor((days.length - 1) / 2)], days.at(-1)] : [days[0]];

  return (
    <div className="market-analytics-chart-wrap">
      <svg className="market-analytics-chart" viewBox="0 0 900 178" role="img" aria-label={`Daily market comparison: ${dailyMetricLabel(metric)} for ${days.length} UTC dates`}>
        <path className="market-analytics-grid" d="M30 30H890M30 81H890M30 143H890" />
        {isSigned && <path className="market-analytics-zero" d="M30 81H890" />}
        {days.map((day, index) => {
          const value = values[index];
          const x = 30 + (index * slotWidth) + ((slotWidth - barWidth) / 2);
          if (value === null || !Number.isFinite(value)) return <g key={day.date_utc} />;
          const height = maxMagnitude === 0 ? 0 : Math.max(1, Math.abs(value) * scale);
          const y = isSigned && value < 0 ? baseline : baseline - height;
          return (
            <g key={day.date_utc}>
              <rect className={value < 0 ? "market-analytics-bar-down" : "market-analytics-bar-up"} x={x} y={y} width={barWidth} height={height} rx="1">
                <title>{`${day.date_utc}: ${formatNumber(value, 4)}${metric === "volume" ? " BTC" : "%"} · ${day.candle_count}/288 candles`}</title>
              </rect>
            </g>
          );
        })}
        {labels.filter((day): day is Analytics["daily"][number] => day !== undefined).map((day) => {
          const index = days.findIndex((entry) => entry.date_utc === day.date_utc);
          const x = 30 + (index * slotWidth) + (slotWidth / 2);
          return <text className="market-analytics-axis-text" key={day.date_utc} x={x} y="169" textAnchor="middle">{day.date_utc.slice(5)}</text>;
        })}
      </svg>
      <p className="market-analytics-chart-note">{dailyMetricLabel(metric)} · {present.length}/{days.length} dates have values. Daily close returns require a contiguous prior-day close.</p>
    </div>
  );
}

function HourProfileChart({ hours, metric }: { hours: Analytics["utc_hour_profile"]; metric: HourMetric }) {
  const valueForHour = (hour: Analytics["utc_hour_profile"][number]) => (
    metric === "absolute-return" ? hour.mean_absolute_log_return
      : metric === "range" ? hour.mean_5m_range_percent
        : hour.mean_base_volume_btc
  );
  const values = hours.map(valueForHour).filter((value): value is number => value !== null && Number.isFinite(value));
  const maxValue = Math.max(0, ...values);
  const slotWidth = 860 / 24;
  const barWidth = 15;
  const labels = [0, 6, 12, 18, 23];

  return (
    <div className="market-analytics-chart-wrap">
      <svg className="market-analytics-chart" viewBox="0 0 900 178" role="img" aria-label={`UTC hour profile for ${metric.replaceAll("-", " ")}`}>
        <path className="market-analytics-grid" d="M30 30H890M30 85H890M30 143H890" />
        {hours.map((hour) => {
          const value = valueForHour(hour);
          if (value === null || !Number.isFinite(value)) return <g key={hour.utc_hour} />;
          const height = maxValue === 0 ? 0 : Math.max(1, (value / maxValue) * 115);
          const x = 30 + (hour.utc_hour * slotWidth) + ((slotWidth - barWidth) / 2);
          const label = String(hour.utc_hour).padStart(2, "0");
          const displayValue = metric === "absolute-return"
            ? formatPercent(value, 5)
            : metric === "range" ? `${formatNumber(value, 5)}%` : `${formatNumber(value, 5)} BTC`;
          return (
            <g key={hour.utc_hour}>
              <rect className="market-analytics-bar-hour" x={x} y={143 - height} width={barWidth} height={height} rx="1">
                <title>{`${label}:00 UTC · ${displayValue} · ${hour.observation_count} candles · ${hour.return_observation_count} returns`}</title>
              </rect>
            </g>
          );
        })}
        {labels.map((hour) => <text className="market-analytics-axis-text" key={hour} x={30 + (hour * slotWidth) + (slotWidth / 2)} y="169" textAnchor="middle">{String(hour).padStart(2, "0")}:00</text>)}
      </svg>
      <p className="market-analytics-chart-note">Groups use each candle’s UTC source-open hour. Returns exclude the first candle and any candle after a source gap.</p>
    </div>
  );
}

function ReadStatePanel({ state, onOpenMarketData, onRetry }: { state: Exclude<ReadState, { status: "ready" | "empty" }>; onOpenMarketData: () => void; onRetry: () => void }) {
  const label = state.status === "loading" ? "LOADING" : state.status === "missing" ? "UNKNOWN" : "ERROR";
  const text = state.status === "loading"
    ? "Verifying the fixed public market catalog and normalized rows."
    : state.status === "missing"
      ? `UNKNOWN · No validated public market catalog is available (${state.reason}).`
      : `ERROR · ${state.reason}. Market analytics are withheld.`;
  return (
    <section className="panel market-analytics-panel" aria-live="polite" role="status">
      <div className="panel-heading"><div><p className="eyebrow">PUBLIC MARKET / DESCRIPTIVE ANALYTICS</p><h2>Market history summary</h2></div><span className={`status-label status-${state.status === "error" ? "error" : "muted"}`}>{label}</span></div>
      <p className="market-analytics-state-copy">{text}</p>
      {state.status !== "loading" && <p className="market-analytics-provenance"><button type="button" className="text-button" onClick={onOpenMarketData}>Open source catalog details</button>{state.status === "error" && <button type="button" className="text-button" onClick={onRetry}>Retry market analytics read</button>}</p>}
    </section>
  );
}

function EmptyCatalogPanel({ dataset, onOpenMarketData }: { dataset: MarketDataset; onOpenMarketData: () => void }) {
  return (
    <section className="panel market-analytics-panel" aria-live="polite" role="status">
      <div className="panel-heading"><div><p className="eyebrow">PUBLIC MARKET / DESCRIPTIVE ANALYTICS</p><h2>No verified candle rows</h2></div><span className="status-label status-muted">{dataset.catalog.source_status} · EMPTY</span></div>
      <p className="market-analytics-state-copy">The pinned catalog is verified, but no day contains an available candle partition. No summary bars or zero-return series are substituted.</p>
      <p className="market-analytics-provenance">Catalog SHA-256 <code>{dataset.catalog_sha256}</code> · {dataset.catalog.completeness.missing_interval_count.toLocaleString()} missing intervals.</p>
      <p className="market-analytics-provenance"><button type="button" className="text-button" onClick={onOpenMarketData}>Inspect day-level source evidence</button></p>
    </section>
  );
}

function MarketAnalyticsReady({ dataset, onOpenMarketData, onRetry }: { dataset: MarketDataset; onOpenMarketData: () => void; onRetry: () => void }) {
  const [windowChoice, setWindowChoice] = useState<WindowChoice>("30d");
  const [dailyMetric, setDailyMetric] = useState<DailyMetric>("return");
  const [hourMetric, setHourMetric] = useState<HourMetric>("absolute-return");
  const selectedWindow = WINDOW_CHOICES.find((choice) => choice.value === windowChoice) ?? WINDOW_CHOICES[0];
  const selectedCandles = useMemo(() => dataset.candles.slice(-selectedWindow.rows), [dataset.candles, selectedWindow.rows]);
  const analysis = useMemo(() => calculateMarketResearchAnalytics(selectedCandles), [selectedCandles]);
  const latest = analysis.summary.latest;
  const returnDistribution = analysis.summary.log_return_distribution;
  const volatilityDistribution = analysis.summary.realized_volatility_20_distribution;
  const dailyCoverage = `${analysis.daily.filter((day) => day.complete).length}/${analysis.daily.length} complete UTC days`;

  if (!latest) {
    return <ReadStatePanel state={{ status: "error", reason: "MARKET_ANALYTICS_LATEST_ROW_MISSING" }} onOpenMarketData={onOpenMarketData} onRetry={onRetry} />;
  }

  return (
    <section className="market-analytics-panel panel" aria-label="Verified public market analytics">
      <div className="panel-heading market-analytics-heading">
        <div><p className="eyebrow">PUBLIC HISTORICAL MARKET / DESCRIPTIVE ONLY</p><h2>BTCUSDT market analytics</h2><p>Market-price statistics from verified Binance USD-M Futures candles. These are not engine performance, strategy returns, or portfolio drawdown.</p></div>
        <span className="status-label status-verified">{analysis.source_observation_count.toLocaleString()} SOURCE ROWS</span>
      </div>

      <div className="market-analytics-toolbar">
        <label htmlFor="market-analytics-window"><span>ANALYSIS WINDOW</span><select id="market-analytics-window" value={windowChoice} onChange={(event) => setWindowChoice(event.target.value as WindowChoice)}>
          {WINDOW_CHOICES.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
        </select></label>
        <p>Range: {analysis.source_start_utc.slice(0, 10)} to {analysis.source_end_utc_exclusive} (end exclusive, UTC) · {analysis.timestamp_gap_count} timestamp gaps · {analysis.missing_interval_count} missing intervals</p>
      </div>

      <div className="market-analytics-stat-grid">
        <article><span>HISTORICAL PRICE RANGE</span><strong>{formatPrice(analysis.summary.price_range.low)}—{formatPrice(analysis.summary.price_range.high)}</strong><small>{formatNumber(analysis.summary.price_range.absolute, 2)} USDT absolute · {formatNumber(analysis.summary.price_range.percent_of_low, 2)}% of low</small></article>
        <article><span>5M LOG RETURNS · DISTRIBUTION</span><strong>Median {formatPercent(returnDistribution.median)}</strong><small>n={returnDistribution.count.toLocaleString()} · p05 {formatPercent(returnDistribution.p05)} · p95 {formatPercent(returnDistribution.p95)}</small></article>
        <article><span>20-RETURN REALIZED VOL · DISTRIBUTION</span><strong>p95 {formatPercent(volatilityDistribution.p95)}</strong><small>Unannualized · n={volatilityDistribution.count.toLocaleString()} valid windows</small></article>
        <article><span>TRAILING 288-CLOSE MARKET-PRICE DRAWDOWN</span><strong>{formatPercent(latest.market_price_max_drawdown_288)}</strong><small>Close-to-prior-peak over trailing 24h window · not portfolio drawdown</small></article>
        <article><span>ROLLING REALIZED VOLATILITY · UNANNUALIZED</span><strong>20 {formatPercent(latest.realized_volatility_20)} · 60 {formatPercent(latest.realized_volatility_60)} · 288 {formatPercent(latest.realized_volatility_288)}</strong><small>Windows count contiguous 5m log returns; value at final observed candle</small></article>
        <article><span>ROLLING BASE VOLUME · BTC</span><strong>60-bar mean {formatNumber(latest.rolling_volume_mean_60, 3)}</strong><small>Population SD {formatNumber(latest.rolling_volume_standard_deviation_60, 3)} BTC · last 60 contiguous candles</small></article>
        <article><span>CAUSAL DESCRIPTIVE TAGS · NOT SIGNALS</span><strong>{latest.descriptive_regime.price_location_vs_sma_20.replaceAll("_", " ")}</strong><small>288-return volatility: {latest.descriptive_regime.volatility_vs_prior_median_288.replaceAll("_", " ")}</small></article>
      </div>

      <div className="market-analytics-viz-grid">
        <article className="market-analytics-viz panel-alt">
          <div className="panel-heading"><div><p className="eyebrow">UTC DAILY AGGREGATION</p><h3>Daily comparison</h3><small>{dailyCoverage} · daily bars are retrospective</small></div>
            <label htmlFor="market-analytics-daily-metric"><span>VIEW</span><select id="market-analytics-daily-metric" value={dailyMetric} onChange={(event) => setDailyMetric(event.target.value as DailyMetric)}>
              <option value="return">Close return</option><option value="range">Price range</option><option value="volume">Base volume</option>
            </select></label>
          </div>
          <DailyComparisonChart days={analysis.daily} metric={dailyMetric} />
          <details className="market-analytics-data-table">
            <summary>Inspect daily values</summary>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable daily market analytics table">
              <table><caption className="visually-hidden">Daily BTCUSDT market aggregation in UTC</caption><thead><tr><th scope="col">UTC day</th><th scope="col">Bars</th><th scope="col">Close return</th><th scope="col">Range % of open</th><th scope="col">5m realized vol</th><th scope="col">Market-price drawdown</th><th scope="col">Volume BTC</th></tr></thead>
                <tbody>{analysis.daily.map((day) => <tr key={day.date_utc}><th scope="row">{day.date_utc}</th><td>{day.candle_count}/{day.expected_candle_count}{day.complete ? " · COMPLETE" : " · PARTIAL"}</td><td>{formatPercent(day.close_to_close_return)}</td><td>{formatNumber(day.price_range_percent, 3)}%</td><td>{formatPercent(day.realized_volatility_5m)}</td><td>{formatPercent(day.market_price_max_drawdown)}</td><td>{formatNumber(day.base_volume_btc, 3)}</td></tr>)}</tbody>
              </table>
            </div>
          </details>
        </article>

        <article className="market-analytics-viz panel-alt">
          <div className="panel-heading"><div><p className="eyebrow">INTRADAY PROFILE</p><h3>UTC hour-of-day comparison</h3><small>Aggregated across {analysis.utc_hour_profile.reduce((total, hour) => total + hour.observation_count, 0).toLocaleString()} observed candles</small></div>
            <label htmlFor="market-analytics-hour-metric"><span>VIEW</span><select id="market-analytics-hour-metric" value={hourMetric} onChange={(event) => setHourMetric(event.target.value as HourMetric)}>
              <option value="absolute-return">Mean absolute log return</option><option value="range">Mean 5m range %</option><option value="volume">Mean base volume</option>
            </select></label>
          </div>
          <HourProfileChart hours={analysis.utc_hour_profile} metric={hourMetric} />
          <div className="market-analytics-data-table">
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable UTC hour profile table">
              <table><caption className="visually-hidden">UTC hour-of-day descriptive market profile</caption><thead><tr><th scope="col">UTC hour</th><th scope="col">Candles</th><th scope="col">Returns</th><th scope="col">Mean |log return|</th><th scope="col">Mean range %</th><th scope="col">Mean volume BTC</th></tr></thead>
                <tbody>{analysis.utc_hour_profile.map((hour) => <tr key={hour.utc_hour}><th scope="row">{String(hour.utc_hour).padStart(2, "0")}:00</th><td>{hour.observation_count}</td><td>{hour.return_observation_count}</td><td>{formatPercent(hour.mean_absolute_log_return, 4)}</td><td>{formatNumber(hour.mean_5m_range_percent, 3)}%</td><td>{formatNumber(hour.mean_base_volume_btc, 3)}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
        </article>
      </div>

      <div className="market-analytics-timeframes">
        <strong>COMPLETE UTC TIMEFRAME BARS</strong>
        <span>15m · {analysis.timeframes.m15.complete_bar_count.toLocaleString()} complete / {analysis.timeframes.m15.missing_bucket_count.toLocaleString()} missing / {analysis.timeframes.m15.incomplete_bucket_count.toLocaleString()} partial</span>
        <span>1h · {analysis.timeframes.h1.complete_bar_count.toLocaleString()} complete / {analysis.timeframes.h1.missing_bucket_count.toLocaleString()} missing / {analysis.timeframes.h1.incomplete_bucket_count.toLocaleString()} partial</span>
        <span>{formatNumber(latest.rolling_volume_mean_20, 3)} BTC rolling 20-bar mean</span>
      </div>

      <details className="market-analytics-methodology">
        <summary>Formula, units, initialization, and limitations</summary>
        <ul>
          <li>Log return = ln(current close / previous contiguous close), dimensionless and displayed as percent. First rows and post-gap rows have no return.</li>
          <li>Rolling realized volatility = square root of summed squared 5m log returns over 20, 60, or 288 contiguous returns. It is unannualized and remains unavailable until the full window is present.</li>
          <li>Trailing 288-close market-price drawdown = the most negative close / prior in-window close peak − 1 over the trailing 24 hours. It is price-path drawdown, never strategy or portfolio drawdown.</li>
          <li>Rolling volume means and population standard deviations use trailing 20 or 60 contiguous candles, include the selected candle, and are measured in base-asset BTC.</li>
          <li>Daily bars group by UTC date. Intraday realized volatility requires 288 observed candles and all 287 within-day returns; incomplete days keep that metric unavailable. Return distributions use linear-interpolated 5th, 50th, and 95th percentiles.</li>
          <li>UTC-hour groups use the source candle open hour. 15m and 1h bars are UTC-aligned and are emitted only when all 3 or 12 source candles exist; gaps are counted, never filled.</li>
          <li>Regime descriptors compare price with the trailing 20-candle SMA and 288-return volatility with the median of the preceding 288 available volatility windows. These explicit labels are descriptive only and have no predictive or profitability meaning.</li>
        </ul>
      </details>

      <p className="market-analytics-boundary">Full selected-window aggregates are retrospective. Per-candle metrics are computed from the candle prefix only. The sample is 30 UTC days of one instrument and does not support long-horizon or predictive claims. Engine performance and simulation results remain separate and UNKNOWN.</p>
      <div className="market-analytics-footer"><span>CATALOG SHA-256 <code>{dataset.catalog_sha256}</code></span><button type="button" className="text-button" onClick={onOpenMarketData}>Open source candles and provenance</button></div>
    </section>
  );
}

export default function MarketAnalyticsSummary({ onOpenMarketData }: { onOpenMarketData: () => void }) {
  const [state, setState] = useState<ReadState>({ status: "loading" });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    void fetch("/api/public-market-catalog", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json())
      .then((payload: unknown) => resolvePublicMarketCatalogReadState(payload))
      .then((result) => {
        if (!mounted) return;
        const resolved = result as ReadState;
        if (resolved.status === "ready" || resolved.status === "empty") {
          setState(resolved);
        } else if (resolved.status === "missing" || resolved.status === "error") {
          setState(resolved);
        } else {
          setState({ status: "error", reason: "PUBLIC_MARKET_CATALOG_STATE_INVALID" });
        }
      })
      .catch(() => { if (mounted) setState({ status: "error", reason: "PUBLIC_MARKET_CATALOG_READ_FAILED" }); });
    return () => { mounted = false; controller.abort(); };
  }, [reload]);

  function retryCatalog() {
    setState({ status: "loading" });
    setReload((current) => current + 1);
  }

  if (state.status === "empty") return <EmptyCatalogPanel dataset={state.dataset} onOpenMarketData={onOpenMarketData} />;
  if (state.status !== "ready") return <ReadStatePanel state={state} onOpenMarketData={onOpenMarketData} onRetry={retryCatalog} />;
  return <MarketAnalyticsReady dataset={state.dataset} onOpenMarketData={onOpenMarketData} onRetry={retryCatalog} />;
}
