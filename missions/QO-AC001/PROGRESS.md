# QO-AC001 — Durable Progress

## Current checkpoint

- Campaign: `QO-AUTONOMOUS-COMPLETION-001`, owner-authorized for sequential Missions 0–9. Mission 6 is closed `PARTIAL`; current mission: **Mission 7 — Reliability, Security and UX**. Continue within the approved local Observatory scope; stop after Mission 9.
- Repository: `C:\quant\quant-observatory-starter`; branch `main`.
- Mission 6 code checkpoint HEAD: `8fa51f627113ab15c97c85e31459b30023c8e325`. Mission 6 implementation commits: `c462a4b` — `feat: add QO-AC001 local backup and safe operations`; `8fa51f6` — `fix: match local restore origin to loopback host`.
- Mission 4 implementation commit: `aabd3ad5215c357e0f2f808f90dc833b738aead2` — `feat: add source-neutral engine evidence contracts`.
- Completed mission commits: M0 `aa44c7af14133c1c4a763ef77deda7acdbe03b1e`; M1 `6ae4a2fc0f674496eef9ea2889b58c2ff1f8a76f`; M2 `38869d550ba02d29816f1f9f64024622ffd8653`; M3 `c93db98b980b65f858ad472cea54ff5e86a7272b`.
- Current admitted market source is the fixed Binance USD-M Futures BTCUSDT 5m catalog, 2026-09-15 through 2026-10-14 UTC: 30/30 days, 8,640 candles, no gaps. Catalog SHA-256 `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28`; combined normalized candle SHA-256 `ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0`.
- Replay V1 production source allowlists remain empty. The engine project states and source identities have not been changed by this campaign. Do not infer engine activity, outcomes, orders, fills, PnL, or runtime from market data or the Lab.

## Completed missions

- **Mission 0 — product audit:** committed `aa44c7a`; inventory and evidence classifications are in `docs/roadmap/FULL_PRODUCT_COMPLETION.md` and `FEATURE_COMPLETION_MATRIX.md`.
- **Mission 1 — historical catalog:** committed `6ae4a2f`; reused three accepted raw days and acquired only 27 missing days from the exact authorized host. Catalog, validation, limits, source terms and integrity evidence are in `docs/contracts/PUBLIC_MARKET_CATALOG_V1.md` and `DATA_CATALOG_REPORT.md`.
- **Mission 2 — market analytics:** committed `38869d5`; added causal descriptive calculations, full-catalog daily/hour/timeframe summaries, and the separate Analytics block. Contract/report are `docs/contracts/MARKET_RESEARCH_ANALYTICS_V1.md` and `MARKET_ANALYTICS_REPORT.md`.
- **Mission 3 — Offline Research Lab:** committed `c93db98`; added a separate fixed-source SMA simulator, deterministic run/output digests, exact nested validation, same-origin loopback API and bounded local store. Contract/report are `docs/contracts/RESEARCH_LAB_V1.md` and `RESEARCH_LAB_VERIFICATION.md`. Outputs are `HYPOTHETICAL_OFFLINE_SIMULATION`; the forward segment is unsealed, and unkeyed digests are not tamper-proof evidence.
- M3 independent read-only review found a peak-timestamp bug and a direct model-boundary candle-digest gap. Both were fixed; dedicated regressions pass, and follow-up review found no remaining actionable issue in the bounded model/store/API scope.
- **Mission 4 — Engine Evidence Readiness:** committed `aabd3ad`; added `qo.engine-evidence-bundle.v1`, its strict validator and synthetic tests, an empty approval manifest that cannot grant access, and the source-specific request in `ENGINE_EVIDENCE_INTEGRATION_REQUEST.md`. Detailed semantics are in `docs/contracts/ENGINE_EVIDENCE_V1.md` and the M4 `MISSION_REPORT.md`. No engine repository/path or adapter was accessed or changed; engine evidence remains source-blocked/unknown.
- **Mission 5 — Complete Workspace Integration:** implementation committed as `9f92b39`; added recovery retries, visible AC001 report evidence, the fixed 29-document report index, and separate bounded user-authored local notes/export. Details and limits are in `WORKSPACE_INTEGRATION_REPORT.md` and `docs/contracts/LOCAL_JOURNAL_NOTES_V1.md`. No engine source or status changed.
- **Mission 6 — Local Storage and Operations:** `PARTIAL`; implemented versioned runner locks/status/recovery, build identity and process-bound readiness, bounded lifecycle logs, Windows foreground launcher/shortcut, Research Lab backup/restore, and local-note merge restore. Independent review findings were fixed. The isolated production runner built and started at port 3101 with exact build/source/version/PID identity, passed backup GET/same-origin restore/cross-origin rejection, and shut down cleanly with lock absent and port free. Root build/start remains blocked by the active pre-existing legacy runner on port 3003; its process and output were preserved. Details are in `LOCAL_STORAGE_OPERATIONS_REPORT.md`.

## Verification

- M3 focused integration: `node --test tests/research-lab.test.mjs tests/market-research-analytics.test.mjs tests/market-analytics.test.mjs tests/public-market-catalog.test.mjs tests/public-market-multiday-contract.test.mjs` — **PASS, 53 passed, 0 failed, 1 skipped**. The skipped symlink test is due to Windows symlink permissions; no symlink behavior is claimed as verified on this host.
- `npm run typecheck` — **PASS**, exit 0.
- `npm run lint` — **PASS**, exit 0.
- `git diff --cached --check` before the M3 commit — **PASS**.
- M1 acquisition evidence and focused Python checks are documented in `DATA_CATALOG_REPORT.md`; M2 test results are in `MARKET_ANALYTICS_REPORT.md`.
- M4 focused integration: `node --test tests/engine-evidence-contract.test.mjs tests/replay-contract.test.mjs tests/global-monitor.test.mjs tests/mission-center.test.mjs` — **PASS, 44 passed, 0 failed, 0 skipped**. `npm run lint`, `npm run typecheck`, and staged `git diff --cached --check` — **PASS**. Independent review found and helped close timestamp ordering gaps; follow-up static review confirmed the fixes.
- M5 full JavaScript regression: `npm test` — **PASS, 168 passed, 0 failed, 1 skipped**. The skipped Research Lab symlink test cannot create a symlink under this Windows account.
- M5 `npm run lint` and `npm run typecheck` — **PASS**, exit 0. `git diff --cached --check` — **PASS** before implementation commit. Current-root `readReportingIndexAtRoot` check — **PASS**, 29 fixed records and `QO-AC001-M05` `AVAILABLE` / `VERIFIED`, declared `PASS`. Independent read-only follow-up review found no actionable local-note issue.
- M5 production build and browser/keyboard walkthroughs were not run. Port 3003 was confirmed bound to `127.0.0.1` by PID 17300 (`next start --hostname 127.0.0.1 --port 3003`), child of PID 32948 (`node scripts/qo-local.mjs serve --port 3003`), with the matching `.qo-runtime/active-runner.json`; build output was left untouched. Browser policy denial remains in force.
- M6 focused integration: `node --test tests\local-runner-contract.test.mjs tests\research-lab.test.mjs tests\local-journal-notes.test.mjs tests\reporting-workspace.test.mjs` — **35 passed, 0 failed, 1 skipped** (Windows symlink permission). `npm run lint`, `npm run typecheck`, `node --check` for the launcher/contract/HTTP modules, and `git diff --check` — **PASS**. The independently reviewed host/origin fix is committed as `8fa51f6`.
- M6 isolated production verification: `npm run qo:serve -- --port 3101` from a temporary checkout at `8fa51f6` completed, printed `BUILD_VERIFIED` and `READY`, and returned verified build `35d7bdce-a5de-41e5-8dde-857214774f45`, source `8fa51f627113ab15c97c85e31459b30023c8e325`, version `0.1.0`, port 3101, and child PID 8484. Backup GET and valid empty restore returned 200; a mismatched origin returned 403. Attached-terminal Ctrl+C left the lock absent and port free. A non-PTY interrupt left a stale lock, which the guarded recovery command removed after verifying the recorded PID absent and port free; no process was terminated.
- The root repository still has legacy lock identity `76c8f9b7-1cfb-49c9-a07c-c6bdc0d8e849`, PID 32948, command `serve`, with no recorded port. Its child PID 17300 serves the previously verified build `adde6cf0-938e-4736-a0e9-f117fc0468d8` on `127.0.0.1:3003`. This older runner was not stopped and `.next-qo-full-web` was not overwritten. The Desktop shortcut target/arguments/working directory were inspected but it was not launched. Browser screenshots/visual acceptance remain unavailable under policy.
- The final release gate will repeat `npm test` and run the required Python suites and production build in Mission 9. Browser screenshots/observations, Light/Dark visual acceptance, 375px layout, 125% zoom, and keyboard-only walkthrough are not available under the active browser policy; do not claim them.

## Known limits and risks

- Source terms remain CC BY-NC-SA 4.0 under attributed local noncommercial research only. Do not publish or commercially redistribute the catalog.
- Engine research, runtime, trade/outcome evidence and strategy Replay admission remain source-blocked or `UNKNOWN` as specified by the current Integration Matrix. Do not inspect new trading-project paths.
- The Windows local run store uses fixed paths, bounded reads, symlink checks, and before/after file identity checks, but a concurrent parent-directory replacement race remains possible. The pre-existing Futures Git metadata/index race was not exercised.
- At the M5 process check, `.qo-runtime/active-runner.json` identifies PID 32948 as `node scripts/qo-local.mjs serve --port 3003`; child PID 17300 is the loopback-only Next server on 127.0.0.1:3003. These processes were not started by M5 and were left untouched. Do not overwrite `.next-qo-full-web` while the runner holds its lock. Recheck PID, command, listener, lock identity, and output ownership during Mission 6/9; do not stop an unidentified process.
- The browser-local note compare-before-write check is not atomic. Two writes that interleave between comparison and storage may still race; reload resolves ordinary stale-tab state but is not a transactional guarantee.
- No task-owned network request, build, or persistent background task is running.

## Mission 7 — next executable step

Audit the local Observatory implementation for reproducible security, reliability, accessibility, keyboard, responsive, timezone, chart/table overflow, and API-state defects. Keep the locked pixel-inspired Light/Dark design. Fix bounded defects with tests. Preserve source allowlists, engine statuses, local port 3003 runner, public catalog hashes, and all replay admission gates. Browser access remains denied; do not use browser automation or alternate control surfaces. Record unverified desktop/mobile/zoom/visual claims honestly and continue to Mission 8 after the M7 checkpoint.

## Remaining campaign sequence

Mission 4 engine-evidence readiness → Mission 5 workspace integration → Mission 6 local operations (`PARTIAL`) → Mission 7 reliability/security/UX → Mission 8 deterministic end-to-end matrix → Mission 9 final release candidate and owner handoff. Missions 0–6 have implementation evidence; continue automatically within the remaining authorized bounded tasks. Stop at genuine source, safety, process-ownership, or resource boundaries and record the precise blocker.

## Resource/process cleanup

- The isolated M6 production runner was shut down; its temporary build checkout remains task-owned and is pending safe cleanup after all required evidence is recorded. No task-owned network request or persistent background task remains.
- Existing serve runner PID 32948 and child PID 17300 remain active and untouched; build output ownership is not available for this session while they hold the runtime lock.
- Mission 6 implementation is committed as `c462a4b` plus `8fa51f6`; the closeout report and progress checkpoint are being committed separately. Continue to Mission 7 after that checkpoint.
