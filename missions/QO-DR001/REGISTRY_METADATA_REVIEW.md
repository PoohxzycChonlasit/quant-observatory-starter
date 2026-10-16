# QO-DR001 — Futures registry metadata review

**Outcome: PARTIAL**

This review inspected one exact committed metadata blob under the current owner authorization. It did not open or validate a referenced dataset. No public candidate for future historical replay research was established.

## Exact source and integrity

- Observatory baseline: branch `main`, HEAD `dae70e2522a251bf7edcc65b9d4b827761a55739`, clean before this mission.
- Fixed logical source ID: `adaptive-futures`; approved root `C:\w\mainlean`; branch `main`; accepted revision `594f0486e52a74676a0e1b8b7f8a6475697c999b`.
- The source checkout resolved to `C:/w/mainlean`, branch `main`, expected HEAD, with no local changes reported at preflight.
- Exact authorized path: `docs/research/dataset_registry/DATASET_REGISTRY_V1.json`.
- Immutable tree entry at the accepted revision: mode `100644` (regular blob), Git blob `0dc0388653122889b7123af591cd08baac1a6ab1`, size `13,098` bytes. The size is below the 512 KiB mission limit.
- Captured bytes were read from the blob object in memory. `git hash-object --stdin` matched the tree blob ID. Captured-byte SHA-256: `89acac73f3ee329c4cde5d839024e439346bb3aeb7d51ebf4af66d17d8ab0f54`.
- Strict UTF-8 JSON parsing succeeded with duplicate object keys rejected. Registry metadata declares schema `dataset_registry_v1`, contract version `1.0.0`; the declared array total was internally consistent. No source JSON was copied into the Observatory.

## Source policy and access decision

Accepted QO-FE001/QO-FE002 evidence records that the source's earlier task state allowed a new bounded task but did not authorize reading this registry. The QO-FE002 handoff's “do not inspect the registry” restriction applied to that mission. The current QO-DR001 owner instruction grants a new, exact, metadata-only read of this one committed blob. No accepted evidence establishes a separate source-side prohibition that overrides this specific authorization. No other source path was opened to search for policy.

The prior QO-FE002 review also records an unresolved difference between the fixed logical ID `adaptive-futures` and the source's observed Git remote slug. The raw remote URL was not recorded. QO-DR001 used the accepted fixed root/revision mapping; the slug discrepancy remains a source-identity limitation.

## Metadata inspected and result

The parser used only registry-level structure and the fields needed to assess dataset identity, lifecycle, stated purpose/use restrictions, data-access class, schema, time-range declarations, and artifact-reference/provenance claims. Registry field names include dataset ID/type, lifecycle, purpose, authorized/prohibited uses, outcome-access class, schema version, time-range strings, relative reference, provenance, and fingerprint metadata. Field names and a registry digest do not establish dataset contents or a permitted use.

No record met the mission's positive-evidence condition for `PUBLIC_CANDIDATE`: explicit evidence of both public/non-protected data eligibility and permission for the proposed historical replay research use. The supportable public-candidate count is **0**. This finding applies only to this exact registry and does not claim that no historical data exists elsewhere.

Restricted and unknown classifications were not listed by record, and no aggregate counts or detailed exclusion reasons were published. The reviewed source evidence does not establish permission to disclose those aggregates. Ambiguous eligibility remains `UNKNOWN`; any explicit restriction is preserved and is never downgraded. No registry reference was followed, so no data-instance existence or exact artifact identity was established.

## Parser and classification checks

- The exact blob was size-bounded before parsing and its bytes were bound to both the Git object ID and the recorded SHA-256.
- Duplicate JSON keys were rejected. Synthetic in-memory fixtures exercised public-candidate, restricted, unknown, invalid-shape, duplicate-key, and changed-digest behavior; the final fixture run passed.
- An initial fixture run exposed an error in the temporary classification helper: it interpreted `PUBLIC_NON_PROTECTED` as restricted because the test rule matched “protected” before “non-protected.” The helper was corrected to recognize explicit non-protected labels first, then the synthetic fixtures were rerun successfully. This did not modify or execute source code, and no registry values were emitted by the failed check.
- The first changed-digest fixture attempt exited because of a mistaken boolean-chaining assertion in the temporary test command. The assertion was corrected and rerun; valid JSON, duplicate-key rejection, malformed JSON rejection, changed-digest detection, and the 512 KiB bound all passed.
- The classification rule is conservative: only explicit public/non-protected status plus an explicit permitted historical replay research use, with no relevant prohibition, can produce `PUBLIC_CANDIDATE`. Missing or ambiguous policy stays `UNKNOWN`.

## Replay boundary

Registry metadata is not a Replay V1 dataset. Dataset identifiers and generic provenance/fingerprint fields do not validate a data instance or supply the complete Replay V1 source contract. The exact gaps are listed in [`REPLAY_ADMISSION_GAP.md`](REPLAY_ADMISSION_GAP.md). QO-M060 remains `PARTIAL`, the source Replay V1 allowlist remains empty, and the separate QO-PD001 Binance market sample was not admitted to strategy replay.

## Evidence references

- Prior source findings and registry field limitations: `missions/QO-FE002/SOURCE_PRODUCER_CAPABILITIES.md` and `missions/QO-FE002/FUTURES_DATA_HANDOFF.md`.
- Current access and redaction review: [`SECURITY_BOUNDARY_REVIEW.md`](SECURITY_BOUNDARY_REVIEW.md).
- Final mission outcome: [`MISSION_REPORT.md`](MISSION_REPORT.md).
