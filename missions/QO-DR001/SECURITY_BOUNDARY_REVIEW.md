# QO-DR001 — Security boundary review

## Authorized surface

The sole source file was `docs/research/dataset_registry/DATASET_REGISTRY_V1.json` at accepted Futures revision `594f0486e52a74676a0e1b8b7f8a6475697c999b`. Before reading bytes, the source root, branch, HEAD, exact tree path, regular blob mode, Git blob ID, and size limit were verified. The immutable blob was read into memory; the mutable working-tree copy was not used.

The owner instruction authorizes metadata classification of this exact file only. The source worktree was clean at preflight. The source repository was not written to. No source module, test, collector, converter, query, capture, or backtest command was executed; only read-only Git identity, tree, status, and blob commands were used. No referenced path was followed.

## Data handling

- Raw registry bytes were not saved or copied into the Observatory repository.
- The report records the source blob ID, byte count, and SHA-256 as integrity evidence.
- No protected path, restricted record, identifier, purpose, symbol, timestamp, outcome, credential, wallet, or raw registry object was copied to a report.
- Public-candidate count is reported as zero. Restricted/unknown counts and detailed exclusion reasons are omitted because accepted source evidence does not grant permission to disclose those aggregates.
- No dataset instance, Parquet/JSONL file, runtime log, outcome store, capture, or external data source was read.

## Policy and residual risk

Accepted QO-FE001/QO-FE002 reports establish that prior source access was bounded and that the registry was excluded from those earlier missions. QO-FE002's no-registry-read rule was a task boundary; the current instruction authorizes this exact metadata read. The accepted evidence did not establish an independent source policy that prohibits this owner-approved review. The source's class/use vocabulary and permission to publish aggregate restricted metadata remain unresolved, so the mission does not promote ambiguous entries or publish their classification mix.

The fixed logical project ID is `adaptive-futures`, while QO-FE002 documented that the observed remote slug differed. The raw remote URL remains undisclosed and the identity reconciliation remains unresolved. QO-DR001 verified the approved local root, branch, and immutable accepted revision, but did not inspect remotes or other source files.

The pre-existing Futures Git metadata/index race noted in earlier reports remains. This review bound the returned bytes to the exact Git blob ID and SHA-256, but did not stress-test Git metadata under concurrent source changes. No source mutation was attempted.

An independent read-only reviewer rechecked only the exact authorized file and reported no source-side authorization conflict, no explicit public/use evidence sufficient for a candidate, and no Replay V1 artifact validation. The reviewer returned no restricted entry values, IDs, paths, or counts.
