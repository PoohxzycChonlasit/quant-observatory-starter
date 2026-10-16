# QO-UX001 — Version and launch diagnosis

## Verdict

**Classification: `STALE_RUNNING_APP` is the best-supported explanation for the reported one-day screenshot.** The running production process on port 3001 started before both the current three-day commit and the production build now on disk. The screenshot itself was not available as an image, and browser inspection is prohibited for this mission, so its exact process and rendered DOM cannot be independently bound to PID 33352.

## Observed evidence

| Item | Verified observation |
|---|---|
| Repository | `C:\quant\quant-observatory-starter` |
| Branch / HEAD at preflight | `main` / `40b919cc502968c6b35c757e386b08de3c748cc6` |
| HEAD commit time | `2026-10-16T19:34:02+07:00` |
| Worktree at preflight | Clean |
| Next.js / Node.js | `next 16.4.0` / `node v24.15.0` |
| App entry | `src/app/page.tsx` renders the Observatory shell at `/`; choose **Market Data** in the local navigation |
| Running listener | `127.0.0.1:3001`, PID `33352`, command resolves to this repository's `next start --hostname 127.0.0.1 --port 3001` |
| Process start | `2026-10-16T18:44:27.8178676+07:00`, before current HEAD and before the current `.next/BUILD_ID` write |
| Build metadata on disk | `.next/BUILD_ID` `ZUdYl3FRkGrbFVO1aVBy3`, last written `2026-10-16T19:32:29.4056655+07:00` |
| Ports checked | 3001 occupied; 3000 and 3002 free at preflight |

The current committed component imports `src/data/public-market/btcusdt-5m-2026-09-30--2026-10-02.json`. That file contains 864 rows across three dates (288 each), and its recorded normalized-row digest is `8996cf1c50c31dba4a1e06e818b340322d957a0969134f39bef687a79c49a8ab`. The whole JSON file SHA-256 is `24f0539a321da850070b054f4619dae790956f2f98fe3d13aca4268776bca7c7`.

The source at HEAD has a three-day progress denominator. The reported `168/288` counter therefore does not match the current application-level replay cursor, while a 288-slot chart window is a separate intentional rendering bound. A prior single-day build is consistent with the reported counter. The observed server predates the current source commit and build metadata, which supports the stale-process explanation. No historical bundle content was recovered, so the exact older build identity remains unknown.

## Launch configuration

`package.json` provides `npm run dev` (`next dev --hostname 127.0.0.1`) and `npm start` (`next start --hostname 127.0.0.1`). Port 3001 is already occupied by the observed production process. The owner checklist uses development port 3002 and does not stop or replace that process.

## Limits

No browser was opened, no request was sent to the running server, and no process was terminated. The screenshot description was supplied in the mission text, but no screenshot file was attached. The current root source and static data are verified; the process-to-screenshot association and actual pixels remain `UNVERIFIED` under the browser policy.
