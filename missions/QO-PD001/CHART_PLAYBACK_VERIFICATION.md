# QO-PD001 — Chart and playback verification

## Product separation

`Market Data` is a dedicated side-rail workspace implemented in `src/components/market-data-explorer.tsx`. It is separate from Trading Terminal, strategy Replay V1, Analytics, and all engine status adapters. The view labels the series `MARKET ONLY · HISTORICAL`, states that it is not bot replay, backtest, or live monitoring, and identifies Binance USD-M Futures, BTCUSDT, 5m, and `2026-10-01 UTC`.

The initial cursor opens at the final source candle so the actual chart is visible on entry. The end-of-data state explains that restart begins at the first candle. Selecting restart starts at index zero; the current candle, OHLCV inspector, and chart are cursor-gated. The chart's SVG candle group count was observed at 1 for cursor index 0, 2 for index 1, 6 for index 5, and 288 at the final index. No later candle is drawn before its cursor position.

## Browser verification

The production build was served locally at `http://127.0.0.1:3106/` and reviewed in Edge using the CUA browser controls. The explicit viewport API confirmed exact `window.innerWidth=375`, `window.innerHeight=812`, `devicePixelRatio=1` for mobile and `1280×900` for desktop. The price/time labels are separate CSS-pixel text around the SVG plot, so they remain readable rather than inheriting the chart's nonuniform mobile scaling.

| View | Verified behavior |
|---|---|
| Desktop 1280×900, Light | Market Data navigation, three-engine status strip, full 288-candle chart, end cursor, step controls, speed selector and source identity are visible and readable. |
| Desktop 1280×900, Dark | Same content and control state remain readable with the locked graphite/cyan/neutral-gray palette. |
| Mobile 375×812, Light | Responsive mast, three-engine strip, market-only banner, source status, chart and controls render in a single column; source/terms details expand and wrap. |
| Mobile 375×812, Dark | Same responsive behavior and evidence detail remain readable in the graphite theme. The active navigation item scrolls into view when the selected section survives a viewport resize. |

At 375×812, `document.documentElement.scrollWidth=360`, `document.body.scrollWidth=360`, and the chart frame width was 342 CSS pixels. The 15-pixel difference from viewport width is the browser's vertical scroll gutter; the document itself does not overflow horizontally. The mobile navigation rail scrolls horizontally by design; it is an internal nav scroller, not document overflow.

Interaction checks at the production 375×812 viewport:

- Stepping backward/forward updated the source cursor, OHLCV values, and visible candle count.
- Setting the speed selector to `4×` changed the active playback cadence. Play advanced the cursor; Pause stopped it.
- Moving the timeline to Home displayed candle 0 only. Moving to End displayed all 288 source candles and the last OHLCV values.
- End-of-data disabled step-forward, presented an explicit paused end label, and exposed restart-from-beginning behavior.
- The expanded evidence panel showed exact archive URL, matching publisher SHA-256, byte lengths, source `Last-Modified`, row count, retention path, terms attribution, and CSV digest.
- The browser recomputed the pinned normalized-row SHA-256 before setting the local artifact to `AVAILABLE`. The evidence panel distinguishes the publisher's archive checksum from the separately verified rendered-candle digest.
- Playback controls expose the named `Historical playback controls` group to assistive technology.
- The Replay V1 canvas and allowlist were not modified or populated.

No page console errors were recorded. Edge emitted warnings from an installed wallet-provider extension content script; those entries were on `chrome-extension://…/contentscript.js`, not from the local Observatory page.

Actual screenshots were reviewed from the browser screenshot API in-session. The CUA tool exposed captured image bytes to the review session but no local screenshot export path, so this report does not claim saved screenshot files.

## Performance observations and limits

The verified series is 288 candles and the chart renders at most 288 SVG candle groups. It adds no chart package, polling, worker, or external request. Playback uses one bounded timer and clamps/pauses at the final index. The local interaction checks verified prompt cursor and chart updates but are not a frame-rate benchmark. FPS, long-task rate, memory use, and browser zoom at 125% were not measured.
