# QO-RS001 — Historical replay source candidates

## Finding

**No suitable historical replay artifact could be identified from the authorized path-only discovery surface.** This is not evidence that no data exists. No source artifact was opened, captured, hashed, or admitted. Replay availability remains `UNKNOWN` for Futures, Polymarket, and OV1; the production replay path allowlist remains empty.

## Identity checks

The source roots were checked against accepted Observatory evidence before any tree inspection. Only the two roots named by the mission were used.

| Project | Accepted repository identity | Verified root / origin identity | Branch and current immutable revision | Result |
|---|---|---|---|---|
| Futures | `adaptive-futures`; accepted in QO-M000, QO-M030, and QO-M060 | `C:\w\mainlean`; sanitized origin `github.com/adaptive-multi-regime-crypto-futures.git` | `main`, `594f0486e52a74676a0e1b8b7f8a6475697c999b`, matching the accepted revision | Root, origin name, branch, and revision match accepted evidence. |
| Polymarket | `polymarket-ev-inventory`; accepted in QO-M000, QO-M030, and QO-M060 | `C:\quant\Polymarket-EV-Inventory-Engine`; sanitized origin `github.com/Polymarket-EV-Inventory-Engine.git` | `main`, `d8e3d7bb17ec776b3e0ecccca35604d2c4a66d3e`, matching the accepted revision | Root, origin name, branch, and revision match accepted evidence. |
| OV1 | No approved repository identity or read surface | Not probed | `UNKNOWN` | `SOURCE_IDENTITY_UNKNOWN`; no drive or directory search was performed. |

Accepted identity evidence is in [QO-M000](../QO-M000/MISSION_REPORT.md), [QO-M060 source eligibility](../QO-M060/SOURCE_ELIGIBILITY_MATRIX.md), and the [integration matrix](../../docs/INTEGRATION_MATRIX.md). A matching repository identity and revision establish only which committed tree was inspected; they do not establish current worktree state or data eligibility.

## Discovery method and boundary

The inspection used Git metadata only: `rev-parse --show-toplevel`, `rev-parse HEAD`, `symbolic-ref --short -q HEAD`, a sanitized read of `remote.origin.url`, and recursive one-tree-at-a-time `git ls-tree --format='%(objectmode)|%(objecttype)|%(objectname)|%(path)'` calls at the verified commits. The traversal stopped at directories with protected or ambiguous names. It did not descend into those trees, submodules, symlinks, untracked files, other worktrees, external stores, or any OV1 location.

No source blob or working-tree file content was read. No source file was hashed, no source `git status` was requested, and no source test, exporter, collector, or trading engine was run. Git blob object IDs, where present in tree metadata, are not captured-byte SHA-256 values and were not treated as such.

| Project | Committed path metadata traversed | Ambiguous/protected trees skipped | Name-only outcome |
|---|---:|---|---|
| Futures | 95 trees; 1,344 blob pathnames | `artifacts`, `data`, `logs`, `notebooks`, `docs/research`, `docs/task_reports/evidence`, and `src/adaptive_futures/{data,evidence,research,runtime}` | No conventional dataset-format filename (`csv`, `tsv`, `jsonl`, `ndjson`, `parquet`, `feather`, `arrow`, `sqlite`, `db`, or HDF) was found in traversed trees. Two JSON paths matched the replay-related filename filter; both are under verification/task-report documentation. |
| Polymarket | 106 trees; 1,351 blob pathnames | `authority`, `scratch`, `docs/research`, `configs/runtime`, `apps/quant_lab_web/src/app/{research,runs,runtime}`, and `src/pm_quant/{research,runtime,shadow}` | No conventional dataset-format filename from the list above was found in traversed trees. Sixty-seven JSON pathnames matched a replay/data-related filename filter; a pathname alone cannot distinguish a task record, schema, fixture, or data record. |

These counts describe the bounded path-name filters, not a claim that all source paths or data stores are empty. Protected or ambiguous trees remain unexplored.

## Name-only leads and classification

The following are examples of path-name leads. None is selected as a replay artifact.

| Project | Relative path | Path-name hypothesis only | Classification and unknowns |
|---|---|---|---|
| Futures | `docs/task_reports/P3_HISTORICAL_BINANCE_FUTURES_DATASET_MANIFEST_V1_001.md` | A report whose name refers to a historical dataset manifest | Documentation lead only. It is not verified as a dataset or safe to open under this mission. Contents, schema, revision-specific meaning, timestamps, provenance, and SHA-256 are `UNKNOWN`. |
| Futures | `docs/task_reports/P9_CANDIDATE3_HISTORICAL_QUOTE_DEPTH_FOUNDATION_DISCOVERY_V1_001.inventory.json` | A research inventory related to historical quote depth | Potentially outcome-bearing documentation. Not opened or selected. Contents, source artifact path, schema, timestamps, provenance, and SHA-256 are `UNKNOWN`. |
| Polymarket | `schemas/run_manifest.schema.json`; `schemas/event.schema.json` | Run-manifest and event schemas | Already accepted by QO-M030/M060 as contract documents. They describe possible shapes, not a run, event, candle, or replay instance; `NOT_APPLICABLE` as replay data. |
| Polymarket | `docs/tasks/completed/V2_PROBABILITY_REAL_DATASET_ASSEMBLY_001.json` | A task record whose name refers to dataset assembly | Task-path lead only. It is not verified as a dataset and was not opened. Contents, actual artifact path, schema, timestamps, provenance, and SHA-256 are `UNKNOWN`. |
| Polymarket | `scripts/record_market_snapshot.ps1`; `scripts/collect_snapshot_batch.ps1` | Scripts whose names refer to recording or collecting snapshots | Not verified as read-only exporters. Source code was not opened and scripts were not run; they are not approved replay sources. |

The name-filter results are deliberately not promoted to candidates eligible for admission. Files under documentation/task paths, schemas, scripts, and tests may be useful leads, but their names cannot prove that they contain historical source records. No exact data artifact path was selected for owner approval because no suitable artifact was identifiable without crossing a content or ambiguous-tree boundary.

## Source-by-source disposition

- **Futures:** project identity and committed revision are verified. The approved workflow document remains governance evidence, not replay data. Name-only report/script leads do not establish an existing artifact or a safe export mechanism. The `data`, `artifacts`, research, runtime, log, and evidence trees listed above remain unexplored.
- **Polymarket:** project identity and committed revision are verified. The accepted README/schema evidence remains documentation and contract evidence only. Name-only JSON task records and snapshot scripts do not establish an approved run/event instance. The protected external data workspace and the skipped research/runtime/shadow trees were not accessed.
- **OV1:** source identity is `UNKNOWN`; no candidate search was performed.

## Admission consequence

No candidate is `ELIGIBLE`. Source byte SHA-256, dataset schema, timezone, event-time convention, source mode, evaluation window, simulation/fill assumptions, and source-event timestamps remain `UNKNOWN`. Existing `UNKNOWN` replay status and the empty allowlist are preserved. The bounded fallback proposal is in [DATA_ADMISSION_PROPOSAL.md](DATA_ADMISSION_PROPOSAL.md).
