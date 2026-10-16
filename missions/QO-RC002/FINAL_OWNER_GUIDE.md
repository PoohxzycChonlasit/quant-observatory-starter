# QO-RC002 — Final owner acceptance guide

## Prepared release

Use the isolated release checkout, which contains the tested production build and one clearly labeled QA-created hypothetical run:

    C:\quant\quant-observatory-rc002-release

Expected build ID: 88cbfebb-26af-4c09-a8c5-4d45f5e42510
Expected source revision: b804a2ad60a4ef445feb0535d3258e9cb9b0006e
Expected URL: http://127.0.0.1:3101

## Start

Open PowerShell and run:

    Set-Location C:\quant\quant-observatory-rc002-release
    npm run qo:status -- --port 3101

Continue only if the runner lock is ABSENT and port 3101 is FREE. Then run:

    npm run start -- --port 3101

Keep that same PowerShell window open. Wait for READY with build ID 88cbfebb-26af-4c09-a8c5-4d45f5e42510, then open http://127.0.0.1:3101. The build identity endpoint is http://127.0.0.1:3101/api/build-identity and should report VERIFIED.

If port 3101 is occupied, leave its owner untouched. Inspect the listener, then choose and explicitly check another free port from 3000–3999 before using npm run start -- --port <port>. Do not kill an unknown process or silently change ports.

## One consolidated owner session

1. Confirm the visible Overview keeps Futures workflow evidence separate from research, freshness, and runtime UNKNOWN; Polymarket and OV1 limitations should remain visible.
2. Open Market Data and inspect catalog dates, attribution, license, and source digest. Explore and Replay here are historical market playback, not engine Strategy Replay.
3. Open Market Analytics and review the descriptive market-only metrics.
4. Open Research Lab. Inspect the QA-created run as a hypothetical example, then run one bounded experiment using the displayed offline configuration. Confirm its HYPOTHETICAL_OFFLINE_SIMULATION label, assumptions, source hashes, and unknown timestamps.
5. Open the saved run’s report/export, then Reports to inspect indexed evidence. The Research Lab run is not engine PnL or a source-engine backtest.
6. Export a local Research Lab backup. Do not restore unrelated data during this acceptance session.
7. Review Incidents, Missions, Journal, and Settings. An empty journal or UNKNOWN engine state is not evidence that an engine had no activity.
8. In the same PowerShell window running the server, press Ctrl+C and wait for it to exit. Then run:

       npm run qo:status -- --port 3101

   Confirm the runner lock is ABSENT and the port is FREE. If Ctrl+C stopped the server but left a lock, first run `npm run qo:status -- --port 3101` and verify the lock is versioned, its recorded PID is absent, and its recorded port is free. Only then use the supported guarded cleanup:

       npm run qo:recover-lock -- --port 3101

   Recheck status. This command removes only the stale lock after repeating its process and port checks; it does not terminate a process. If those checks do not match, stop and leave the lock/process untouched.

The release uses static historical data and local hypothetical calculations only. The catalog is licensed for attributed noncommercial local research; do not publish or commercially redistribute it.

## Acceptance record

Rendered browser acceptance remains OWNER_VISUAL_ACCEPTANCE_PENDING. Record the actual build ID, browser, viewport, theme, keyboard observations, and any defects after the owner session. This mission does not claim owner observation.
