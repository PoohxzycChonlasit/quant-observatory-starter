# QO-M070 Local Run Guide

## Requirements

- Windows PowerShell.
- Node.js 20.9 or newer and npm. Verified here with Node.js `v24.15.0` and npm `11.12.1`.
- No API key, wallet, broker credential, paid service, protected dataset, or trading-engine process is required to start the Observatory UI.

## Development server

From `C:\quant\quant-observatory-starter`:

```powershell
npm install
npm run dev
```

Open `http://127.0.0.1:3003`. Stop it with **Ctrl+C** in the same PowerShell window. If port 3003 is occupied, use `npm run dev -- --port 3101` and open `http://127.0.0.1:3101`.

## Production build and server

```powershell
npm run build
npm run start
```

Open `http://127.0.0.1:3003`; stop the server with **Ctrl+C**. The production server was also started and shut down for this acceptance run on `127.0.0.1:3107`.

## One-command foreground launch

Use `npm run qo:serve` to build and start the isolated production output on `127.0.0.1:3003`. It checks the selected port before building and prints `READY` only after the local build-identity endpoint verifies the served build. Keep that PowerShell window open and press **Ctrl+C** in it to stop. The optional owner shortcut can be created with `scripts\Create-Quant-Observatory-Shortcut.ps1`; it opens the same foreground launcher in a visible PowerShell window and does not request administrator access.

For a read-only lock and port snapshot, run `npm run qo:status -- --port 3003`. `npm run qo:recover-lock` removes only a new-schema lock when its recorded PID is absent and its recorded port is free; it never terminates a process. Legacy or malformed locks need manual process and listener inspection. A PID-presence result alone does not verify process identity.

## Safety and expected data state

These commands start only the local Observatory web app. They do not start, stop, execute, or modify a trading engine or collector. The app makes read-only calls to the existing approved Futures and Polymarket local evidence adapters; OV1 source identity remains `UNKNOWN`. If an approved local source is unavailable, its status should remain unknown or report a bounded error. No credentials are needed.

Historical replay remains `PARTIAL`, no dataset is approved, Analytics has no eligible run metrics, and the Observatory journal is empty. Display preferences and optional incident acknowledgments use browser-local storage.
