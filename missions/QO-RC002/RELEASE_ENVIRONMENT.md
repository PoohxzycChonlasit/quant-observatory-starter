# QO-RC002 — Release environment

## Verified release candidate

The candidate was built from clean source revision 5e2857fa06e5c026b53d3fc86ce5f63c7007e7a0 on main, in a detached task-owned worktree:

    C:\quant\quant-observatory-rc002-release

The release worktree remains at that tested application revision. RC002 closeout documents are committed separately to main and do not change application build inputs.

| Property | Verified value |
|---|---|
| Source revision | 5e2857fa06e5c026b53d3fc86ce5f63c7007e7a0 |
| Worktree state at build | Clean; dirty_at_build=false |
| Build command | npm run build |
| Next.js | 16.4.0, Turbopack |
| Node.js / npm | v24.15.0 / 11.12.1 |
| Next BUILD_ID | 7fba3922-9582-43a5-8a9f-d52bacb313c3 |
| Package version | 0.1.0 |
| Runtime URL | http://127.0.0.1:3101 |
| Runtime identity | VERIFIED; source and build identities matched |
| Functional smoke processes | Runner PID 25316; Next child/listener PID 22928 |
| Output directory | Release worktree .next-qo-full-web |

The runtime bound to 127.0.0.1:3101. The functional smoke lock identity was 8286cdf5-9f49-4907-b2fb-a464a68f14d3. A second process audit observed lock identity d0cc762b-3efb-482c-849c-04329cd2a8d0, runner PID 11276, and child/listener PID 4140. The runner executable was C:\Program Files\nodejs\node.exe with command line node scripts/qo-local.mjs start --port 3101. Its child used C:\Program Files\nodejs\node.exe with command line "C:\Program Files\nodejs\node.exe" C:\quant\quant-observatory-rc002-release\node_modules\next\dist\bin\next start --hostname 127.0.0.1 --port 3101; parent PID 11276. The functional smoke run was stopped with Ctrl+C in its own console. Both lifecycle entries record EXIT_130; after each run the lock was absent and port 3101 was free.

The clean dependency install used npm ci --no-audit --no-fund and added 337 lockfile-pinned packages. npm emitted peer dependency warnings because eslint 10.12.0 is outside several Next ESLint plugins’ declared peer range. Lint passed. This remains a dependency-maintenance item, not a verified release failure.

## Isolation and ownership

At preflight, the root checkout was clean at the same source revision. Its .next-qo-full-web output retained build ID adde6cf0-938e-4736-a0e9-f117fc0468d8. The root runner lock was absent, historical PIDs 32948 and 17300 were no longer present, and ports 3003 and 3101 were free. The root output was not rebuilt or replaced.

The fresh release worktree had no existing runner lock, build output, or task-owned process. Its .next-qo-full-web output and .qo-runtime files belong to that worktree. The latter contains the bounded QA Research Lab run recorded in PRODUCTION_VERIFICATION.md and the local lifecycle log. No source trading repository was edited, built, or executed.

The worktree was created detached at the exact tested revision and remains registered for the owner acceptance session. It was not reset, cleaned, deleted, or pushed.
