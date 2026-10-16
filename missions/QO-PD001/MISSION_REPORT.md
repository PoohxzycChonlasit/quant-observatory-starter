# QO-PD001 — First verified historical Futures market chart

**Closeout: PARTIAL**

The bounded archive acquisition, contract validation, and market-only playback succeeded. The mission closes `PARTIAL` because the official Binance Public Data README and terms were read from `github.com`, outside the mission's strict public-network allowlist of `data.binance.vision`. This read-only preflight deviation is documented in [SECURITY_REVIEW.md](SECURITY_REVIEW.md). Only the approved archive and checksum URLs were used to acquire data.

## Repository and scope

- Repository: `C:\quant\quant-observatory-starter`
- Branch: `main`
- Baseline HEAD: `12b4a937af43955af505617c760dae3f11f0de65`; the baseline worktree was clean.
- This mission changed only the Observatory. No Futures, Polymarket, or OV1 trading repository was opened or modified.
- No collector, WebSocket, continuous polling, account/API, credential, wallet, order endpoint, source code, backtest, protected outcome, or restricted dataset was accessed or activated.
- No later mission was started. QO-M060 remains `PARTIAL` and Replay V1's production source allowlist remains empty.

## Source and data result

One completed daily archive was acquired from Binance Public Data:

- Market family: Binance USD-M Futures
- Symbol and interval: `BTCUSDT`, `5m`
- Data day: `2026-10-01 UTC`
- Archive: [BTCUSDT-5m-2026-10-01.zip](https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-10-01.zip)
- Publisher checksum: [BTCUSDT-5m-2026-10-01.zip.CHECKSUM](https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-10-01.zip.CHECKSUM)
- Archive SHA-256: `10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e` — matches the publisher checksum and filename binding.
- Normalized candle rows SHA-256: `e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb` — recomputed in the browser before the rows become available.
- Extracted CSV SHA-256: `77f4af057831db20ac57bfc50fee3c73a63d0b474d21c89e08d51ec1f2588243`
- Parsed result: 288 ordered, unique, aligned five-minute candles covering the UTC day; no rows were synthesized.
- Source times remain in epoch milliseconds. The archived close is inclusive (`open + 299,999 ms`); the contract preserves it and independently computes the half-open end (`open + 300,000 ms`).
- Raw ZIP and publisher checksum are retained in `missions/QO-PD001/data/raw/`; normalized records are in `src/data/public-market/btcusdt-5m-2026-10-01.json`.

This is one static historical market sample. It does not establish current prices, a bot workflow, research result, runtime, orders, fills, PnL, or a specific expiry/perpetual subtype. Binance's published dataset terms are CC BY-NC-SA 4.0, with attribution and noncommercial limits; the dataset is provided as-is without an accuracy/completeness guarantee.

## Implemented components

- `scripts/ingest_public_market_zip.py`: fixed-source, offline transformer with 5 MiB archive/extraction limits, a 2,000-row cap, strict checksum binding, exact ZIP member and CSV schema checks, ZIP safety/CRC checks, timestamp/OHLC validation, and explicit missing-interval reporting.
- `src/lib/public-market-contract.js`: validates `qo.public-market-candles.v1`, its fixed provenance, timestamps and candles; recomputes a pinned digest for the normalized rows before availability; keeps loading, missing, and error states distinct; projects only the candle prefix through the cursor.
- `src/components/market-data-explorer.tsx`: adds a separate historical Market Data workspace with a genuine SVG chart from the verified rows, source identity/evidence, OHLCV inspection, timeline, play/pause, stepping, 0.5×–4× speed, restart, and explicit end-of-data behavior.
- `src/components/observatory-shell.tsx` and `src/app/globals.css`: integrate the workspace into the existing pixel-inspired Light/Dark shell and responsive layout.
- Tests: `tests/test_public_market_ingest.py` and `tests/public-market-contract.test.mjs`.
- Evidence and status: `SOURCE_VERIFICATION.md`, `MARKET_DATA_CONTRACT.md`, `CHART_PLAYBACK_VERIFICATION.md`, `SECURITY_REVIEW.md`, `docs/PROJECT_STATUS.md`, and `docs/INTEGRATION_MATRIX.md`.

The new market-candle schema is not Replay V1. No engine status was inferred from this market artifact and no Replay V1 allowlist was populated.

## Verification

| Command | Result |
|---|---|
| `npm test` | PASS — 72 tests, 0 failures |
| `npm run lint` | PASS — exit code 0 |
| `npm run typecheck` | PASS — exit code 0 |
| `npm run build` | PASS — Next.js 16.4.0 production build; static `/` and existing dynamic API routes generated |
| `py -3 scripts/validate_starter.py` | PASS — required docs, design hash, roles, mission dependency DAG, and safe defaults |
| `py -3 -m unittest discover -s tests -v` | PASS — 24 tests, 0 failures |
| `git diff --check` | PASS — no whitespace errors |

Production browser QA used the local build in Edge at desktop `1280×900` and exact mobile `375×812`, in both Light and Dark themes. The 288-candle chart and evidence details rendered; the page remained within its responsive layout. At 375px the document/body measured 360px because of the browser's vertical scrollbar gutter; the chart frame measured 342px and there was no document-level horizontal overflow. The mobile navigation's horizontal scrolling is internal to that rail.

Playback checks covered start/restart, pause, stepping, speed selection, timeline movement, OHLCV updates, and end behavior. After the lint fix, playback was set to candle 287, started at 4×, advanced to candle 288 and automatically paused; step-forward was disabled. The SVG contained exactly the cursor prefix (including 1 candle at index 0, 2 at index 1, 6 at index 5, and 288 at the end). The final browser read recorded no page console errors. Browser screenshots were visually reviewed in-session but the available tool provided no local image export path, so no screenshot files are claimed or included.

The implementation adds no chart dependency or polling. It renders at most 288 SVG candle groups and uses a bounded playback timer. FPS, memory use, long-task rate, and 125% browser zoom were not measured; no frame-rate benchmark is claimed.

Independent read-only source review compared the preserved archive, extracted CSV, and normalized data, confirming that all 288 normalized timestamps and OHLCV values match the CSV. The UI review findings were addressed and the digest failure behavior, mobile layout, accessible playback group, cursor bounds, and end auto-pause were rechecked.

## Remaining limitations and risks

- The GitHub-hosted official documentation lookup violated the explicit network host restriction. This is the reason for `PARTIAL`; no acquisition followed a redirect or contacted an unapproved host.
- The official checksum verifies consistency with Binance's companion file, not independent exchange-ledger authenticity. Binance's terms make no accuracy or completeness guarantee.
- The UI bundle contains only one UTC day of public market data and is not a live feed or an engine/research evidence source. Reuse or redistribution must respect the source license.
- Futures Git metadata/index race and local parent-path replacement risk previously recorded in the integration evidence remain; this mission did not exercise or modify the Futures adapter.
- No saved browser screenshot, 125% zoom check, or quantitative performance benchmark is available.
- Replay's eligible historical source artifact, source provenance, and strategy replay semantics remain unresolved under QO-M060; this mission does not unblock it.

## Git handoff and next scope

The baseline is recorded above. The authorized local closeout commit contains this report and the mission changes; the exact resulting HEAD and clean/dirty state are reported in the owner handoff. No push, deploy, publication, or later mission is authorized by QO-PD001.

Any future mission should be separately authorized and narrowly identify the exact eligible historical artifact and safe source paths needed to resolve the existing Replay blocker. QO-PD001 itself stops here.
