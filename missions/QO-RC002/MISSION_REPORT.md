# QO-RC002 — Stable local release and operational handoff

## Verdict

PARTIAL — engineering release preparation passed; OWNER_VISUAL_ACCEPTANCE_PENDING for the final owner-operated browser session. No owner observation is claimed.

## Objective and scope

Prepared the existing local Quant Observatory for one final owner acceptance session. Work covered an isolated production build, read-only source/process checks, local API/regression verification, one narrow Windows checkout-integrity fix, and closeout documentation. The verified issue was Git line-ending conversion in 27 retained catalog `.CHECKSUM` files; the fix preserves those raw bytes on Windows. No application logic or source-engine code was changed.

The request’s stop condition was honored: QO-RC002 only. No later mission or campaign was started.

## Source state and release identity

- Baseline branch: main.
- Baseline HEAD: 5e2857fa06e5c026b53d3fc86ce5f63c7007e7a0; clean before work.
- Production verification used revision b804a2ad60a4ef445feb0535d3258e9cb9b0006e in detached worktree C:\quant\quant-observatory-rc002-release, after the narrowly scoped `.gitattributes` fix.
- Next.js build: 16.4.0; BUILD_ID 88cbfebb-26af-4c09-a8c5-4d45f5e42510; dirty_at_build=false.
- The root output build adde6cf0-938e-4736-a0e9-f117fc0468d8 was preserved.
- The release runtime reached READY at http://127.0.0.1:3101 with VERIFIED build identity. Final Ctrl+C stopped the runner/listener, but left a stale lock. After confirming PID 28872 and port 3101 were absent/free, `npm run qo:recover-lock -- --port 3101` cleared it without terminating a process. Final lock is ABSENT and port FREE.
- Six requested RC002 artifacts are in this directory. The source revision above is the tested application revision; the local closeout documentation is committed separately on main.

## Verified results

- Catalog SHA-256 a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28; after correcting Windows line-ending conversion in 27 retained checksum files, all 30 normalized partitions, 30 ZIP archives, and 30 checksum files matched catalog-pinned lengths/digests. The catalog contains 8,640 complete ordered BTCUSDT USD-M Futures 5-minute candles for 2026-09-15 through 2026-10-14 UTC.
- Production APIs returned the truthful three-project source state, loaded the catalog, saved/retrieved one default hypothetical Lab run, exported its Markdown report, returned the 37-entry fixed Reports index and digest-bound preview/download, and exported/restored a local backup idempotently.
- Cross-origin restore was rejected with 403. No order, live engine, collector, market WebSocket, or Strategy Replay V1 source path was activated.
- Test results and API evidence are detailed in PRODUCTION_VERIFICATION.md. Workflow coverage and unobserved UI portions are in OPERATIONAL_WORKFLOW_RESULTS.md.

## Exact checks

- npm test — 179 total: 178 passed, 0 failed, 1 skipped (Windows symlink fixture unavailable).
- npm run lint — PASS.
- npm run typecheck — PASS.
- npm run build — PASS; isolated build ID above.
- py -3 scripts/validate_starter.py — PASS.
- py -3 -m unittest discover -s tests -v — PASS, 39 tests.
- git diff --check — PASS on the clean application-source worktree.

## Limits and risks

The three reused market dates lack new campaign response receipts; capture time for the 2026-10-01 accepted archive remains UNKNOWN. Engine research/runtime and source freshness remain UNKNOWN where evidence is absent. QO-M060 remains PARTIAL and Strategy Replay V1 production allowlists remain empty.

Browser rendering was not verified or bypassed. No screenshots, desktop/mobile, 375px, zoom, keyboard, Light/Dark, or visible download acceptance is claimed. CPU/RAM were not measured. Filesystem, Git metadata, and port/bind concurrency race risks remain as documented in SECURITY_BOUNDARIES.md. npm install emitted peer warnings for ESLint plugin compatibility; lint still passed.

## Closeout and next action

The Observatory-local fix is committed as b804a2ad60a4ef445feb0535d3258e9cb9b0006e (`fix: preserve raw market catalog bytes in checkout`). The six closeout artifacts were first committed in af336f0da6be0235d5cd2af61823a96e4adb070d and updated with final-source evidence in b38dadd (`docs: update QO-RC002 verified release evidence`). The prepared release and exact start/stop instructions are in FINAL_OWNER_GUIDE.md. The next bounded action is the single owner-operated visual acceptance session described there. Stop after that session; this report does not authorize another mission.
