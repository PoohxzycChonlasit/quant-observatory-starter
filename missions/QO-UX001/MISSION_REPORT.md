# QO-UX001 — Market chart repair and usability

## Closeout

**Status: `PARTIAL` — `ENGINEERING_COMPLETE`; `VISUAL_ACCEPTANCE_PENDING`.** The bounded UI, mode, chart-model, and regression work is complete. Automated checks are recorded in `TEST_VERIFICATION.md`. The browser policy forbids retrying the previously denied UI access or using alternate automation, so Light/Dark, viewport, 375px mobile, 125% zoom, and rendered error-state acceptance remain `UNVERIFIED`.

Authorization was limited to QO-MARKET-UX-001 / QO-UX001. No later mission was started.

## Repository and diagnosis

- Repository: `C:\quant\quant-observatory-starter`.
- Baseline: branch `main`, HEAD `40b919cc502968c6b35c757e386b08de3c748cc6`, clean at preflight.
- The current root route loads the Observatory shell; select **Market Data**.
- The current committed dataset is 864 rows, 288 for each of 2026-09-30, 2026-10-01, and 2026-10-02 UTC. Normalized-row SHA-256 is `8996cf1c50c31dba4a1e06e818b340322d957a0969134f39bef687a79c49a8ab`; whole JSON SHA-256 is `24f0539a321da850070b054f4619dae790956f2f98fe3d13aca4268776bca7c7`.
- A `next start` process for this repository was observed on `127.0.0.1:3001` (PID 33352), started at 18:44:27 +07. Current HEAD was committed at 19:34:02 +07, and `.next/BUILD_ID` was written at 19:32:29 +07. This makes a stale running app the best-supported explanation for the reported one-day `168/288` screenshot. The screenshot image and exact browser process were unavailable, so the screenshot-to-PID link is not independently verified. See `VERSION_LAUNCH_DIAGNOSIS.md`.

## Implementation

- Added explicit Explore and Replay modes with the requested visible labels. Explore defaults to a full selected UTC day and supports date navigation, bounded 2×/4× zoom, pan, chart selection, overlays, and an accessible inspection slider.
- Replay recalculates only from the cursor prefix, fits short prefixes to their actual source time, caps long views at 288 source-time slots, and provides play, pause, step, restart, speed, cursor time, and progress.
- Improved price/time axes, true high/low domain padding, UTC ticks, selected-candle focus, OHLCV hover titles, synchronized BTC volume, and responsive control/layout rules.
- Added concise How to Use instructions and collapsed source/formula evidence. Clarified market return vs strategy return vs realized PnL.
- Kept canonical candles, pinned source digests, source contracts, strategy Replay V1 allowlists, engine repositories, and market-collection/trading paths unchanged.
- Full file list: `src/components/market-data-explorer.tsx`, `src/lib/market-chart-model.js`, `src/app/globals.css`, `src/components/observatory-shell.tsx`, and `tests/market-chart-model.test.mjs`, plus the seven mission records and project status/matrix entries.

## Verification

See `TEST_VERIFICATION.md` for the exact commands and outcomes. The chart-specific deterministic suite covers date windows, zoom/pan, price extrema, flat/extreme domains, zero volume, missing slots, midnight ticks, overlay toggles, analytics separation, replay prefix bounds, and cursor stop behavior. Existing PD001/MA001/MD002 integrity and analytics checks remain in the full suite.

No screenshot or browser visual PASS is claimed. Owner launch and visual steps are in `OWNER_VISUAL_CHECKLIST.md`; use port 3002 so the existing 3001 process is left untouched.

## Risks and preserved state

- The exact screenshot source process remains unverified; the running 3001 production process predates both the current source commit and `.next` build and should be restarted by the owner before relying on it.
- The accepted Futures adapter's previously recorded Git metadata/index race risk remains; QO-UX001 did not access or exercise the adapter.
- QO-M060 remains `PARTIAL`; Strategy Replay V1 production allowlists remain empty; engine runtime and research statuses remain `UNKNOWN`.
- Binance data terms remain CC BY-NC-SA 4.0 for attributed noncommercial local research. This mission added no data or redistribution.

## Git handoff

Implementation commit: `cf493e502827bc0a3dc83b99b9f988cae02e38ad`. This mission report, project status, integration matrix, and supporting evidence are in the separate closeout documentation commit. The final closeout HEAD and clean/dirty state are reported in the owner handoff. No push, deploy, merge, or later mission is authorized.
