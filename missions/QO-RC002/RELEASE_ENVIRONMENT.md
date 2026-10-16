# QO-RC002 — Release environment

## Verified release candidate

The candidate was built from clean source revision b804a2ad60a4ef445feb0535d3258e9cb9b0006e on main, in a detached task-owned worktree:

    C:\quant\quant-observatory-rc002-release

The release worktree remains at that tested application revision. RC002 closeout documents are committed separately to main and do not change application build inputs.

| Property | Verified value |
|---|---|
| Source revision | b804a2ad60a4ef445feb0535d3258e9cb9b0006e |
| Worktree state at build | Clean; dirty_at_build=false |
| Build command | npm run build |
| Next.js | 16.4.0, Turbopack |
| Node.js / npm | v24.15.0 / 11.12.1 |
| Next BUILD_ID | 88cbfebb-26af-4c09-a8c5-4d45f5e42510 |
| Package version | 0.1.0 |
| Runtime URL | http://127.0.0.1:3101 |
| Runtime identity | VERIFIED; source and build identities matched |
| Final smoke processes | Runner lock PID 28872; Next child/listener PID 23836 |
| Output directory | Release worktree .next-qo-full-web |

The runtime bound only to 127.0.0.1:3101 and returned VERIFIED build identity. Earlier smoke launches recorded EXIT_130 and cleared their locks normally. On the final API smoke, Ctrl+C stopped the listener and the recorded runner PID 28872 was absent, but the launcher did not append a `runner_exit` event or clear its lock. `npm run qo:status -- --port 3101` confirmed PID 28872 ABSENT and port 3101 FREE. The supported `npm run qo:recover-lock -- --port 3101` command rechecked those conditions and recorded `stale_lock_recovered`; no process was terminated. The final state is runner lock ABSENT and port FREE.

The clean dependency install used npm ci --no-audit --no-fund and added 337 lockfile-pinned packages. npm emitted peer dependency warnings because eslint 10.12.0 is outside several Next ESLint plugins’ declared peer range. Lint passed. This remains a dependency-maintenance item, not a verified release failure.

## Isolation and ownership

At preflight, the root checkout was clean at baseline revision 5e2857fa06e5c026b53d3fc86ce5f63c7007e7a0. Its .next-qo-full-web output retained build ID adde6cf0-938e-4736-a0e9-f117fc0468d8. The root runner lock was absent, historical PIDs 32948 and 17300 were no longer present, and ports 3003 and 3101 were free. The root output was not rebuilt or replaced; its build ID remains adde6cf0-938e-4736-a0e9-f117fc0468d8 and port 3003 is still free.

The fresh release worktree had no existing runner lock, build output, or task-owned process. It was advanced from the expected baseline to b804a2ad60a4ef445feb0535d3258e9cb9b0006e for the narrow Windows checkout fix described in PRODUCTION_VERIFICATION.md. Its .next-qo-full-web output and .qo-runtime files belong to that worktree. The latter contains the bounded QA Research Lab run recorded in PRODUCTION_VERIFICATION.md and the local lifecycle log. No source trading repository was edited, built, or executed.

The worktree was created detached at the expected baseline, then advanced to the exact tested revision b804a2ad60a4ef445feb0535d3258e9cb9b0006e. It remains registered there for the owner acceptance session. It was not reset, cleaned, deleted, or pushed.
