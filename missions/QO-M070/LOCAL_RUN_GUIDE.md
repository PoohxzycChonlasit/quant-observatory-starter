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

Open `http://127.0.0.1:3000`. Stop it with **Ctrl+C** in the same PowerShell window. If port 3000 is occupied, use `npm run dev -- --port 3101` and open `http://127.0.0.1:3101`.

## Production build and server

```powershell
npm run build
npm run start
```

Open `http://127.0.0.1:3000`; stop the server with **Ctrl+C**. The production server was also started and shut down for this acceptance run on `127.0.0.1:3107`.

## Safety and expected data state

These commands start only the local Observatory web app. They do not start, stop, execute, or modify a trading engine or collector. The app makes read-only calls to the existing approved Futures and Polymarket local evidence adapters; OV1 source identity remains `UNKNOWN`. If an approved local source is unavailable, its status should remain unknown or report a bounded error. No credentials are needed.

Historical replay remains `PARTIAL`, no dataset is approved, Analytics has no eligible run metrics, and the Observatory journal is empty. Display preferences and optional incident acknowledgments use browser-local storage.
