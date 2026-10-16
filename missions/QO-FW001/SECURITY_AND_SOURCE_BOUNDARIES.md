# QO-FW001 security and source boundaries

## Authorized surfaces used

- Observatory repository files, fixed local campaign/mission metadata, fixed local report registry files, local tests, and local build outputs.
- Existing accepted market candle artifact only through the pre-existing application and its tests; QO-FW001 did not collect or alter market data.
- Production HTTP smoke limited to `/api/build-identity`, `/api/mission-center`, and `/api/reporting-workspace` on the QO-FW001-owned local server.
- Existing source claims are carried forward from accepted reports and `docs/INTEGRATION_MATRIX.md`. They are not fresh observations by QO-FW001.

## Explicitly not accessed or activated

- No Futures, Polymarket, or OV1 source repository path was read or written in this mission. `/api/global-status` was not called because it reads the configured source repositories.
- No new source adapter, source permission, credentials, wallet, protected/restricted outcome, runtime feed, research run, trade event, order, fill, or engine PnL was created or accessed.
- No public market data was acquired; no collector, trading engine, replay campaign, paper promotion, deployment, or publishing action was run.
- Existing source evidence remains as previously accepted: Futures workflow-document status only; Polymarket committed README/schema integrity only; OV1 identity remains `UNKNOWN`. Engine research, freshness, runtime, performance, and trades remain `UNKNOWN`/`EMPTY` as their contracts require. Strategy Replay production allowlists remain empty and QO-M060 remains `PARTIAL`.

## Fixed-path and integrity controls

- Reports are selected by fixed registry ID. Preview and download require the current indexed lowercase SHA-256; arbitrary path parameters are not accepted. The preview returns escaped plain text, `nosniff`, and `no-store` headers. Missing, changed, malformed, and unknown report inputs have explicit failure behavior.
- Mission campaign and mission files are fixed local metadata. The QO-FW001 manifest keeps `owner_authorized: false` and prohibited capabilities false. The attached instruction reference is identified separately; no missionctl authorization receipt, tracker start/finish, or timestamp is invented.
- Build identity uses a fixed output directory and manifest. `QO_BUILD_ID` is the generated Next `BUILD_ID`, and the API checks the runtime value, manifest, and compiled output value before returning `VERIFIED`. Other launch methods, missing evidence, or mismatch remain `UNKNOWN`.
- The runner creates an exclusive lock, binds only to loopback, refuses occupied ports, and does not kill any process. Its stale lock behavior is fail-closed.

## Residual risks

- Existing Futures Git metadata/index race remains; QO-FW001 did not access or stress it.
- Mission/report path checks cannot atomically prevent a hostile concurrent replacement of a parent directory. No risky path mutation was attempted.
- The local runner lock is not a hostile-user security boundary. QO-FW001 observed that Ctrl+C through a non-interactive session can stop the process without clearing the lock. The task inspected the recorded PID and port, confirmed the PID was absent and 3003 unbound, removed only its own stale lock, then verified that Ctrl+C from an interactive terminal stops the server and clears the lock. Automatic stale-lock deletion remains disabled because it could remove a live owner's lock.
- The local build manifest and `BUILD_ID` provide consistency evidence for the output loaded by the local Next server, not cryptographic attestation against a privileged local actor.
- No automated browser observation is permitted; responsive layout, Light/Dark rendering of new controls, 125% zoom, and readable error/UNKNOWN states need owner visual acceptance.
