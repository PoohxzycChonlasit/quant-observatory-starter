# QO-RL-DT001 — Mission Report

Status: **PASS** for the authorized implementation and automated verification scope.

## Objective and authority

Implemented an explainable, deterministic decision trace for the existing offline SMA Research Lab. The owner explicitly authorized QO-RL-DT001 and reprioritized it ahead of QO-RC002 visual acceptance. No later mission was started. QO-RC002 remains pending and its history was not changed.

## Repository and commits

- Repository: `C:\quant\quant-observatory-starter`
- Baseline: branch `main`, HEAD `1457d1a9a49e8d8d86bd7431c8eb09e513df8345`, clean before this mission.
- Implementation commit: `be3dbde6710de5e1d063abc06b0d888a54d5e688` — `feat(research-lab): add explainable V2 decision trace`.
- The implementation commit changes exactly the nine feature, contract, UI, and regression files listed below. The closure report is recorded separately so it can name the implementation commit.
- Commit used the locally configured Git author identity. Identity details are not reproduced here, consistent with `docs/SECURITY_GATES.md` prohibiting personal information in mission reports.

## Files changed

- `src/lib/research-lab-model.js` — added optional trace collection within the existing simulator; V2 creation, strict nested validation, fixed-partition candle references, V2 run-ID domain separation, size enforcement, and V2-only report trace output. V1 creation and report serialization remain on their existing paths.
- `src/lib/research-lab-decision-trace.js` — shared trace schema version and fixed reason explanations, with no server-only imports in the client module graph.
- `src/lib/research-lab-store.js` — retained V1 backup validation and added V2 mixed-version backup validation/export under the existing limits.
- `src/app/api/research-lab/route.ts` — new submissions create V2 runs; request schema, fixed local catalog admission, origin checks, and persistence boundary are unchanged.
- `src/components/research-lab-workspace.tsx` — added V2 response checks and a paginated decision inspector with reason, risk, source partition/hash/row, execution candle, fill, or unfilled explanation. V1 detail remains readable without a trace panel.
- `src/app/globals.css` — trace inspector layout and small-screen styles.
- `tests/research-lab.test.mjs` — deterministic trace, identity, provenance, negative-control, report, no-lookahead, risk, unfilled, and mixed-backup regressions.
- `docs/contracts/RESEARCH_LAB_V2.md` — V2 run and trace contract.
- `docs/contracts/RESEARCH_LAB_BACKUP_V2.md` — mixed-version backup contract.

No saved run, backup, mission receipt, catalog, source document, or release checkout was modified. The existing P2 commit and QO-RC002 history remain unchanged.

## Behavior and compatibility evidence

- New runs use `qo.research-lab-run.v2` and nested `qo.research-lab-decision-trace.v1`; all runs retain `HYPOTHETICAL_OFFLINE_SIMULATION` classification.
- The trace records crossover candidates and applicable drawdown triggers in simulator order. Each source reference resolves to a UTC date, row index, time range, and daily normalized-partition hash already pinned in run provenance. Queued actions link to a hypothetical fill and execution candle or to an explicit final-candle unfilled outcome.
- The same existing simulator generates calculations and trace. V2 construction verifies fills, risk event, and unfilled outcome against the V1 construction path. Regression tests confirm equal metrics, fills, risk event, and unfilled signal for identical fixed inputs.
- V1 schema keys and V1 run identity remain unchanged. The V2 identity includes its schema version, and a regression confirms V1 and V2 IDs differ for the same inputs.
- Existing V1 backups remain accepted and V1-only. A V2 backup round-trip containing both versions passed; restore remains append-only and uses the existing 20-run, 2 MiB-per-run, 20 MiB-total limits. No migration, relabeling, deletion, or legacy receipt backfill was added.
- The existing pinned catalog and normalized-candle hashes were validated by the Research Lab suite. No market data was acquired. No data files appear in the implementation commit.

## Verification receipts

| Command | Result |
|---|---|
| `node --test tests/research-lab.test.mjs` | PASS, exit 0: 23 passed, 0 failed, 1 skipped. The existing symlink test skips because this Windows account cannot create a symlink in the temporary test directory. |
| `npm test` | PASS, exit 0: 184 passed, 0 failed, 1 skipped. Same symlink limitation. |
| `npm run lint` | PASS, exit 0. |
| `npm run typecheck` | PASS, exit 0. |
| `git diff --check` | PASS, exit 0. |

Production build and browser visual acceptance were **NOT RUN**. The repository's `.next-qo-full-web` output belongs to the already-running local server; overwriting it was avoided. No owner browser observation is claimed. An independent external reviewer was not used.

## Security and scientific limits

- No trading engine, source-engine repository, wallet, credential, protected outcome, strategy execution, external publication, deployment, or new data source was accessed or activated. No dependency was installed and no new network endpoint was added.
- The API continues to admit only the existing fixed local dataset and versioned configuration; the simulator remains offline and hypothetical. Replay V1 allowlists and unrelated runners/registries are unchanged.
- Trace validation checks strict keys, fixed source-reference arithmetic, chronology, reason/state consistency, risk linkage, fill/unfilled correlation, and complete fill coverage. It does not independently recompute SMA decisions from source candle bytes when an already-saved run is read. Source hashes and output digests are unkeyed consistency checks, not signed proof.
- Legacy V1 runs correctly remain V1 and do not gain a trace. V2 creation fails closed if a complete trace exceeds the existing 2 MiB run limit.
- Browser rendering, keyboard navigation, and screen-reader behavior remain unverified. The local build output and running server were left untouched.
- Harness token/budget telemetry is unavailable; usage is `UNKNOWN`.

## Closure

**QO-RL-DT001: PASS** for implementation and automated verification. The authorized feature is committed, the repository was clean after the implementation commit, and no unrelated files were included. No claim is made for browser acceptance or owner visual review. Stop here; QO-RC002 remains pending and any further acceptance work requires its own explicit continuation.
