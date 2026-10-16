# QO-MA001 — browser and interaction verification

## Production browser checks

The production build was served locally with `npm run start -- --port 3001` and inspected in Microsoft Edge at `http://127.0.0.1:3001/`. No network feed, collector, source-engine process, or external market request was started by this mission.

| Check | Result and evidence |
|---|---|
| Desktop Light | PASS — market workspace and verified 288-candle chart rendered in the approved warm-light theme. |
| Desktop Dark | PASS — same content and semantic series rendered in graphite theme. |
| Source gate and evidence detail | PASS — UI showed `SOURCE AVAILABLE` only after the normalized digest gate. Expanded source details showed archive/checksum/row digests, row count, source timestamp, raw retention, and attribution. |
| Methodology detail | PASS — expanded disclosure showed return definitions, SMA/EMA seed, realized-volatility method/no annualization, range denominator, volume window, gap policy, and one-day limits. |
| Overlay controls | PASS — checking SMA 10 updated its accessible state and the chart's accessible name listed SMA 10 alongside enabled overlays. |
| Cursor-driven metrics | PASS — stepping backward from candle 288 to 287 changed the cursor, visible chart/volume prefix, selected OHLCV and every metric. Stepping forward restored candle 288 and disabled further stepping. |
| Playback and restart | PASS — restart moved the cursor to candle 1 and entered playing state; playback advanced while the chart and volume stayed prefix-gated. Pause stopped advancement. |
| Warm-up state | PASS — at the initial candle, returns and rolling metrics displayed `INSUFFICIENT HISTORY` with observed/required contiguous bars, never zero. |
| Error states | PARTIAL — missing, malformed, and changed-digest contract cases pass deterministic tests, but the production browser was not switched away from the valid bundled source to render the error panel. |
| Screenshots | Browser screenshots were visually inspected during the session. CUA did not provide a local export path; no screenshot files are claimed. |

## Viewport limitations

- **375×812 mobile: `UNVERIFIED`.** The Edge/CUA session did not expose a viewport-size control. A fixed-width local iframe harness was attempted, but the browser URL policy rejected the `data:` URL and explicitly prohibited workarounds or alternate browser surfaces. No further attempt was made.
- **125% zoom: `UNVERIFIED`.** The browser session did not expose a reliable zoom control; keyboard shortcuts did not provide a verifiable zoom state.
- **Performance:** no FPS, memory, CPU, or latency benchmark was collected.

The mobile and zoom limits remain open verification items. No desktop screenshot is persisted as an artifact.
