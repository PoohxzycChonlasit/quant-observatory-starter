# Quant Observatory — Owner Handoff

## Release state

The campaign delivers a local-first, read-only research workspace with verified historical public market data, descriptive market analytics, a separate hypothetical offline Research Lab, fixed-source reporting, and guarded foreground local operations. The final release status and exact evidence are in `RELEASE_CANDIDATE_REPORT.md`.

The release is not a live trading system. Futures, Polymarket and OV1 engine activity, research outcomes, runtime telemetry, trades, orders, fills and realized PnL remain UNKNOWN or SOURCE_BLOCKED as shown in `SOURCE_AUTHORIZATION_MATRIX.md` and the project Integration Matrix. Strategy Replay V1 production source allowlists remain empty.

## Safe local operation

The campaign found the root legacy launcher lock **ABSENT**, but port 3003 is occupied by PID 17300 running `next start --hostname 127.0.0.1 --port 3003`, parent PID 32948. The process/build-output ownership relationship is unresolved. The campaign left both processes and `.next-qo-full-web` untouched.

To launch the current main checkout after the existing owner-controlled process has been stopped from its original foreground console:

1. From `C:\quant\quant-observatory-starter`, run `npm run qo:status` and verify the requested port is free and no runner owns the fixed build output.
2. Run `npm run qo:serve -- --port 3003` in the foreground. Wait for `BUILD_VERIFIED` and `READY` with the matching source/build identity before using the app.
3. Press Ctrl+C in that same console to shut down. Run `npm run qo:status` and confirm the lock is `ABSENT` and port is `FREE`.

The launcher binds to `127.0.0.1`, refuses occupied ports, and does not take over an unknown process. If the prior console/process cannot be safely identified and stopped, do not kill it or rebuild `.next-qo-full-web`; keep the release in its isolated checkout until ownership is resolved. No admin rights, background service, or scheduled task is required.

The production launcher may rebuild its fixed `.next-qo-full-web` output. `npm run build` alone only prepares output and does not start the service; use the foreground `qo:serve` command for a complete build/start workflow after output ownership is clear. For development, `npm run dev -- --port 3002` uses `.next-qo-dev` and also refuses a busy port.

## Data, licensing, and use

- The catalog contains Binance USD-M Futures BTCUSDT 5-minute public history for 2026-09-15 through 2026-10-14 UTC: 30 complete daily archives, 8,640 candles, zero reported gaps, catalog SHA-256 `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28`.
- The accepted source terms are CC BY-NC-SA 4.0 for attribution and noncommercial local research. Do not publish or commercially redistribute these datasets.
- Research Lab results are `HYPOTHETICAL_OFFLINE_SIMULATION`; they are not realized PnL, source-engine backtests, live results, or validated out-of-sample performance. Saved run Markdown reports include exact source references and limitations.
- User-authored local journal notes are separate from engine trade events. Run backups do not include market candle partitions.

## Acceptance still requiring owner observation

The browser policy prevented this campaign from verifying rendered Light/Dark themes, desktop/mobile layout, 375px rendering, 125% zoom, keyboard-only navigation, or visible download behavior. No screenshots or owner browser attestation are included. If desired, review those flows using the safe launcher above and record the tested build ID.

Do not treat the following as complete: live engine integration, Strategy Replay V1 admission, live trading, public deployment, commercial use, or agent/runtime telemetry. Those require new, exact owner authorization and source-specific evidence.

## Closeout files

- `RELEASE_CANDIDATE_REPORT.md` — exact final tests, build/runtime evidence, Git state, and limitations.
- `SECURITY_REVIEW.md` — source boundary and residual local risks.
- `RESOURCE_RELIABILITY_REPORT.md` — bounded data/compute evidence and measurements.
- `E2E_ACCEPTANCE_MATRIX.md` — twelve workflow evidence and browser/source-blocked status.
