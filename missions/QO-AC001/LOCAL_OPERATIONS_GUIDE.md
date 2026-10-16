# Local Operations Guide

## Start and stop

The shortest supported launch is `npm run qo:serve` from `C:\quant\quant-observatory-starter`. It builds the isolated production output and serves only on `127.0.0.1`, default port `3003`. Wait for `READY: verified build <id>` before opening `http://127.0.0.1:3003`. The build identity endpoint is `http://127.0.0.1:3003/api/build-identity`.

Keep the foreground PowerShell window open. Press **Ctrl+C in that same window** and wait for the launcher to exit before starting another instance or rebuilding. The launcher forwards the interrupt to its owned Next.js child and removes only its lock identity. Do not stop a process by PID unless its exact command and listener ownership have been independently verified.

An optional desktop shortcut is installed with:

```powershell
& .\scripts\Create-Quant-Observatory-Shortcut.ps1
```

It opens a visible PowerShell window and uses the same foreground launcher. It does not set an execution policy or request administrator access. If the desktop shortcut already exists, the installer leaves it unchanged and reports the path.

## Port and lock checks

Read the runner and selected port before acting:

```powershell
npm run qo:status -- --port 3003
Get-NetTCPConnection -LocalPort 3003 -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess
$processId = [int](Read-Host "Listener PID from the previous command")
Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -eq $processId } | Select-Object ProcessId, ParentProcessId, ExecutablePath, CommandLine
```

The status command reports process presence as `PRESENT_UNVERIFIED`; only the process inspection establishes its command. An occupied port is left alone. Choose another free port in `3000–3999` with `npm run qo:serve -- --port 3101`.

`npm run qo:recover-lock` is limited to `qo.local-runner-lock.v1`. On Windows it removes the exact fixed lock only when the recorded PID is absent, no Node process command line references this repository's fixed Next CLI, the recorded port is free, and the lock is unchanged across repeated checks. It never terminates a process. Legacy or malformed locks are never auto-removed. Inspect the exact `Win32_Process` command line, listener PID, and fixed Next CLI references; only after the runner and its child are confirmed absent and every recorded/listening port is free may an owner remove `.qo-runtime\active-runner.json` manually. The pre-bind port reservation narrows but cannot eliminate the handoff race when Next.js takes the port.

The supported runner serializes its own build/start/dev processes with `.qo-runtime/active-runner.json`. It cannot detect unsupported direct Next.js processes that use the same build output on another port; establish that the output is unused before running an isolated build outside the supported launcher.

## Local data and backups

- Research Lab run manifests are retained under `.qo-runtime/research-lab/runs/` with a cap of 20 records, 2 MiB per record, and 20 MiB total. Older runs are not automatically deleted.
- In Research Lab, **Export runs JSON** downloads a validated `qo.research-lab-backup.v1` bundle. **Restore runs JSON** validates the entire import before writing. Identical run IDs are idempotent; conflicts fail without overwrite; new records append into the fixed local store. The import file and request body are capped at 20 MiB + 64 KiB. The backup contains run manifests and provenance, not the 30-day candle catalog.
- Local research notes are browser-profile data, separate from the source-backed Trade Journal. **Export notes JSON** and **Restore notes JSON** preserve user-authored notes. Restore merges while retaining existing notes and rejects divergent duplicate IDs. Local storage is not encrypted or shared between browser profiles.
- Backups do not authenticate their authors. Research digests are unkeyed self-consistency checks. Preserve the catalog's CC BY-NC-SA 4.0 attributed noncommercial-use limitations; do not publish or commercially redistribute it.

## Diagnostics and logs

The foreground runner writes bounded, non-secret lifecycle/error codes to `.qo-runtime/runner-events.jsonl` (maximum 256 KiB). It records startup, exit, readiness failure and successful stale-lock recovery. It does not record request bodies, note contents, market rows, or credentials. A log write failure is reported to the foreground console and does not make the application appear ready.

If readiness is not verified within 30 seconds, the launcher sends an interrupt to its child and waits up to 10 seconds. Development readiness requires the expected `UNKNOWN/RUNNER_BUILD_ID_MISSING` response, package version, and spawned child PID; production readiness requires the exact build ID, port, package version, and spawned child PID. If shutdown cannot be confirmed, it retains the runner lock rather than advertising the output as free. Inspect the exact process and recorded port before recovery.
