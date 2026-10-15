# QO-M030 — Verified Three-Engine Global Monitoring

Status: **PASS**

## Mission and authority

- Campaign / mission: `QO-GLOBAL-MONITORING-001 / QO-M030`.
- Authorization receipt: `QO-GLOBAL-MONITORING-001 user-pasted task dated 2026-10-16 authorizes QO-M030 only; QO-M040+ not authorized`.
- `missionctl` start: `2026-10-15T21:42:12Z`; final report time recorded at closeout below. QO-M030 was the only active mission. QO-M040+ was not started.
- Elapsed execution was approximately 27 minutes at final verification. The CLI did not expose token usage; the production build ran as the only heavy operation, and temporary local servers were stopped after testing.
- The local `missionctl` loader is hardcoded to `campaigns/foundation.json` and campaign ID `QO-FOUNDATION-001`. The new receipt and QO-M030 lifecycle are recorded in its existing runtime; prior mission history and campaign identity were not rewritten. This limitation is reflected in `docs/PROJECT_STATUS.md`.
- Repo branch / HEAD: `main`, starting clean HEAD `1cd65d9bc7fc974c2d8e3c42191c3afb39c4943d`. The M030 implementation commit is `3e2ad11eb4fd65d8ec4f4a4e1711d17c05a284c3`; its post-commit tree was checked clean. The final closeout HEAD and clean status are recorded in the task completion handoff.

## What changed

- Added a global monitor contract and server adapter that return exactly one validated record for Futures, Polymarket and OV1. Overall evidence status, source validation, documented state, workflow, research, freshness, runtime, source time and Observatory observation time are separate fields.
- Reused the existing M020 Futures adapter and source path without modifying its implementation. The global mapping treats Git/adapter infrastructure errors as `ERROR` while leaving the M020 adapter contract unchanged.
- Added a fixed-root Polymarket adapter. It reads only committed `README.md`, `schemas/run_manifest.schema.json` and `schemas/event.schema.json` blobs from the approved `main` repository. It verifies the root, branch, HEAD, Git object ID, UTF-8, size and schema/README shape, then checks branch/HEAD again. It does not read or depend on uncommitted working-tree files.
- OV1 remains `UNKNOWN` with reason `SOURCE_IDENTITY_UNKNOWN`; no repository path was guessed or probed.
- Added dynamic `GET /api/global-status` with `no-store`; unsupported POST returns 405. The export now carries the validated three-engine response. The Overview source cards, evidence map, inspector and ledger show source integrity separately from workflow/research/freshness/runtime, with source hashes and explicit unknowns.
- Updated `docs/contracts/GLOBAL_MONITOR_V1.md`, `docs/INTEGRATION_MATRIX.md` and `docs/PROJECT_STATUS.md`.
- Preserved empty chart/no-demo-data behavior and did not combine synthetic/real PnL or introduce orders, collection, source writes, runtime claims, market events or outcome data.

## Source evidence and limits

Normal production API observation at `2026-10-15T22:09:14.705Z`:

| Project | Verified evidence | Reported state |
|---|---|---|
| Futures | `adaptive-futures/main` HEAD `594f0486e52a74676a0e1b8b7f8a6475697c999b`; `docs/ai_os/CURRENT_LOOP.md` SHA-256 `CE7A6B7235A2867B303F11398A13B3F8A691A9445421C65123DE4A157FE0A2B7`. | Workflow task `CANDIDATE_A_V3_SOURCE_BINDING_SUCCESSOR_IMPLEMENTATION_001` is `CLOSED`; status `VERIFIED` applies to this document claim only. Research, source time, freshness, runtime and outcomes are `UNKNOWN`. The older linked report discrepancy remains unresolved and unverified. |
| Polymarket | Fixed repository `C:/quant/Polymarket-EV-Inventory-Engine`, `main`, HEAD `d8e3d7bb17ec776b3e0ecccca35604d2c4a66d3e`; `README.md` `056450B60BF30EC60767E2CCACDB5E18099C309F3FB68F2CA257C29B13112861`; `schemas/run_manifest.schema.json` `29924A25967E1668CFE41C4690C3950EA3FDF420E3E6AFF1E72FE1AAB363EFB8`; `schemas/event.schema.json` `9DCA23E817A7DA3F58B9220D4F4AA3BEE2535C46374DE01FA36D537C79FB2754`. | Source integrity `VERIFIED`; committed README documents `BOOTSTRAP_ONLY`. Overall workflow/research status, source time, freshness and runtime remain `UNKNOWN`. The M000 inventory last recorded the worktree as dirty; M030 reads committed blobs only and makes no working-tree cleanliness claim. |
| OV1 | M000 accepted inventory contains no approved source identity or path. | All fields `UNKNOWN`; no source observation or evidence reference. |

The external Polymarket data workspace, protected shadow worktrees, protected outcomes, credentials, runtime logs, market data and source engine code were not accessed. No source engine was modified or executed.

## Tests and observed results

- `npm test` — PASS, 28/28. Includes M020 Futures parsing/provenance/index-safety/export regressions; new tests cover three-project completeness, fixed evidence allowlists, status/time consistency, missing/malformed/oversized/changed Polymarket committed artifacts, blob integrity, uncommitted working-file edits, global export, and distinct UNKNOWN/BLOCKED/ERROR behavior.
- `npm run lint` — PASS, no warnings.
- `npm run typecheck` — PASS.
- `npm run build` — PASS. Next.js lists `/api/global-status` as a dynamic route.
- `py -3 scripts/validate_starter.py` — PASS.
- `py -3 -m unittest discover -s tests -v` — PASS, 6/6.
- Production API check — PASS: GET 200; `Cache-Control: no-store`; exact project set; all runtimes `UNKNOWN`; response contains no absolute source-root paths; POST 405.
- Error-path checks — PASS: a temporary local app process ran with Git omitted from its PATH, without changing any source repo; API returned Futures/Polymarket `ERROR` and kept OV1 `UNKNOWN`. A separate local proxy returned HTTP 503 to the UI and verified the monitor-level error banner leaves every project/source field `UNKNOWN`. The Overview displayed the distinct `× ERROR` badge and “Git verification could not run” for the per-source fault. Temporary servers were stopped.
- Blocked-state check — PASS: a temporary local proxy supplied a contract-valid `BLOCKED / ARTIFACT_INVALID` Polymarket record. The Overview and evidence inspector showed the `! BLOCKED` badge, the blocker explanation and explicit `UNKNOWN` workflow/research/freshness/runtime. The approved source was not changed.
- Browser — PASS for desktop 1440×1000 and mobile 375×812 in Light and Dark. Inspected all three cards, the Polymarket evidence detail view and its three relative paths/hashes, the project filter, evidence-map search, and the responsive ledger container. At 375px, the document had no horizontal overflow; the wide ledger scrolls within its own container.
- `BLOCKED` response semantics and visual presentation were checked using the local fixture proxy. Actual browser zoom at 125% is `UNVERIFIED` because the available browser control only supports viewport override, not browser zoom.
- Security and UI read-only reviews completed. Their recommendations informed the fixed-source treatment, explicit unknowns, source-detail view and responsive review; they did not access or modify source engines.

## Evidence files/SHAs

- `src/lib/global-monitor-contract.js` — exact status fields, project set, relative path allowlists, timestamps and response validation.
- `src/lib/global-monitor-adapter.js` and `src/lib/polymarket-contract-adapter.js` — Futures mapping, fixed Polymarket read scope, Git blob binding and fail-closed validation.
- `src/app/api/global-status/route.ts` — dynamic read-only API boundary.
- `src/components/observatory-shell.tsx`, `src/app/globals.css`, `src/lib/source-inventory-export.js` — global overview, status display, evidence detail and v3 export.
- `tests/global-monitor.test.mjs` and `tests/futures-workflow-contract.test.mjs` — new contract/security coverage and preserved M020 regressions.
- `docs/contracts/GLOBAL_MONITOR_V1.md`, `docs/INTEGRATION_MATRIX.md`, `docs/PROJECT_STATUS.md` — durable contract and current source/evidence map.
- External source HEADs and SHA-256 references are listed above and in `docs/INTEGRATION_MATRIX.md`. The exact final Observatory Git tip is in the task completion handoff; no remote was configured and no push was attempted.

## Repo branch / HEAD

- Branch: `main`. Starting clean HEAD: `1cd65d9bc7fc974c2d8e3c42191c3afb39c4943d`.
- M030 implementation commit: `3e2ad11eb4fd65d8ec4f4a4e1711d17c05a284c3`; the worktree was clean after that commit. A report-only correction aligns this report with the mission closeout validator. The final closeout HEAD and its clean post-commit status are recorded in the task completion handoff.

## Remaining risk and handoff

- The M020 Futures adapter retains its documented small Git metadata/index race if the source changes concurrently during its Git metadata reads.
- Polymarket's dirty working tree status is not revalidated; the adapter intentionally represents committed `main` HEAD only. Current operational state is not claimed.
- No project has an approved runtime, market, orders, fills, performance or outcome feed. OV1 identity remains unestablished.
- Browser zoom at 125% was not available. The approved sources currently have no natural `BLOCKED` state; the UI was previewed with a contract-valid local fixture without altering sources.
- No additional mission is started. A later QO-M040 requires fresh owner authorization.

Verification finished UTC: `2026-10-15T22:10:47Z`; the local commit and missionctl PASS record follow as closeout bookkeeping.
