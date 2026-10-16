# QO-AC001 Mission 6 — Local Storage and Operations

Status: **PARTIAL**

## Objective and boundary

Improve safe Windows launch, build identity and readiness, lock recovery, bounded local research backup/restore, and operator guidance. Changes stayed within the Observatory repository and local user profile. No engine source, trading process, order path, credential, external service, or market host was accessed or changed.

The implementation began from `main` at `913aaddf7329b6109c7587d106ceed45535c8546`. The implementation and origin-check fixes are committed as `c462a4b` and `8fa51f6`.

## Delivered

- `npm run qo:serve` now uses an exclusive loopback-port reservation, a versioned runner lock, isolated `.next-qo-full-web` output, source/build identity checks, and readiness bound to the exact spawned Next.js process. Development readiness requires the expected `UNKNOWN / RUNNER_BUILD_ID_MISSING` response, package version, and child PID. Production readiness requires the compiled build ID, configured port, package version, and child PID.
- `npm run qo:status` reports the fixed lock and selected-port state without treating PID presence as process identity. `npm run qo:recover-lock` only removes a new-schema lock after the recorded PID is absent, the fixed Next CLI scan is clear, the recorded port is free, and the lock is unchanged across repeated checks. It never terminates a process. Legacy and malformed locks fail closed.
- Foreground shutdown forwards Ctrl+C to the owned child and retains the lock if shutdown cannot be confirmed. A bounded 256 KiB lifecycle log records non-secret operation codes under `.qo-runtime/runner-events.jsonl`.
- Added a visible, non-admin PowerShell launcher and an optional Desktop shortcut installer. The shortcut installer does not overwrite an existing shortcut or change execution policy.
- Research Lab backup uses the fixed local route and `qo.research-lab-backup.v1`. Restore validates the entire bundle and capacity before writes, treats exact IDs as idempotent, rejects divergent-ID conflicts, and only appends to the fixed Observatory-local store. The UI and API agree on the 20 MiB + 64 KiB request cap. Market candles are not included.
- User-authored journal-note restore merges validated notes without deleting existing entries and rejects divergent duplicate IDs. Source-backed Trade Journal records remain separate.
- Added the backup contract and updated the two local run guides.

Independent read-only launcher and storage reviews found four actionable issues: development readiness accepted any 2xx response, interrupt exceptions could release the lock, the UI import limit exceeded the API limit, and valid same-origin restore requests were rejected by the runtime origin comparison. These were fixed in `8fa51f6` or `c462a4b`; focused regression tests cover process-bound readiness, store validation and loopback/host origin checks, and code review confirms the UI cap matches the server limit.

## Verification evidence

- Focused command: `node --test tests\local-runner-contract.test.mjs tests\research-lab.test.mjs tests\local-journal-notes.test.mjs tests\reporting-workspace.test.mjs` — **35 passed, 0 failed, 1 skipped**. The symlink test is skipped because this Windows account cannot create a test symlink.
- `npm run lint` — **PASS**.
- `npm run typecheck` — **PASS**.
- `node --check scripts\qo-local.mjs`, `node --check scripts\qo-local-contract.mjs`, `node --check src\lib\research-lab-http.js`, and `git diff --check` — **PASS**.
- A current-root `readReportingIndexAtRoot` check returned **31** fixed documents; QO-AC001 M6 was `AVAILABLE` / `VERIFIED` with declared status `PARTIAL`. Both PowerShell scripts parsed with zero errors.
- The root runner status reported `LEGACY_PRESENT`, PID 32948, command `node scripts/qo-local.mjs serve --port 3003`, with port 3003 `OCCUPIED`. Process inspection found child PID 17300 running the fixed Next.js CLI with `--hostname 127.0.0.1 --port 3003`; `Get-NetTCPConnection` bound that child to `127.0.0.1:3003`. Its identity endpoint returned `VERIFIED`, build `adde6cf0-938e-4736-a0e9-f117fc0468d8`, source HEAD `44be913cb19719f217ebd3ebeb3f99f7edb27e7d`, and build time `2026-10-16T14:21:35.781Z`. The legacy lock has no port field. The process and its output were left untouched.
- A separate temporary checkout at `8fa51f627113ab15c97c85e31459b30023c8e325` ran `npm run qo:serve -- --port 3101`. Its isolated production build completed and printed `BUILD_VERIFIED` for build `35d7bdce-a5de-41e5-8dde-857214774f45` and `READY` only after the build identity endpoint reported the same source, build ID, version `0.1.0`, port 3101, and spawned process ID 8484. The endpoint returned that identity on direct read. `GET /api/research-lab/backup` returned HTTP 200 and an empty valid bundle; an empty same-origin restore returned HTTP 200; an `evil.invalid` origin returned HTTP 403.
- In the isolated checkout, Ctrl+C in the attached terminal was followed by `npm run qo:status -- --port 3101`, which reported `runner_lock: ABSENT` and port `FREE`. A separate non-PTY interrupt check left a stale new-schema lock; `npm run qo:recover-lock` removed it only after its recorded PID was absent and port free. No process was terminated.
- The shortcut was created at `C:\Users\POOHXYZ\Desktop\Quant Observatory Research Workstation.lnk`; its target, visible PowerShell arguments, and working directory were inspected. It was not launched because the root repository has the active legacy runner.

## Partial status and remaining limitations

The new launcher and backup flow pass focused checks and an isolated production launch, but the normal root workspace still has the pre-existing legacy runner on port 3003. A root launch attempt failed closed on the legacy lock before starting a build. Its lock cannot be safely auto-recovered, and no terminal session for that owner process is attached here. Starting the new root launcher or rebuilding the root output would collide with that live instance, so no root build was attempted and the process was not stopped. The owner must close that exact runner from its original foreground console before the root workspace can use the new launcher on port 3003.

No browser was opened under the active browser-access denial. The desktop shortcut was inspected but not run. These are not visual or owner-workflow acceptance claims.

Residual risks:

- The Windows process scan matches Node command lines containing the exact absolute Next.js CLI path. Relative/alternate invocations can be missed; the repeated process/lock checks still have a time-of-check/time-of-use race.
- File identity checks and atomic per-record writes do not exclude hostile concurrent parent-directory replacement. A disk failure partway through a multi-run restore can leave earlier records restored; the API reports persisted IDs for safe idempotent retry.
- Research run hashes are unkeyed consistency checks, not authentication. User notes remain browser-profile local and unencrypted; simultaneous cross-tab compare/write remains non-transactional.
- The existing Futures Git metadata/index race remains a disclosed project risk and was not exercised.

## Next bounded action

Continue to Mission 7 reliability/security/UX work while preserving the legacy runner. Mission 9 may build and exercise the committed launcher only in a separate isolated output until the owner closes the root runner; stop without deleting or overwriting its output.
