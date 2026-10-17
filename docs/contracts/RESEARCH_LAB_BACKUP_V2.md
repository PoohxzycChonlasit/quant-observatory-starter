# Research Lab Backup V2

Status: QO-RL-DT001 mixed-version backup contract.

- Schema: `qo.research-lab-backup.v2`.
- Exact top-level keys: `schema_version`, `runs`.
- `runs` contains zero to 20 complete, independently validated V1 or V2 Research Lab manifests. A V2 bundle may contain either version or both; it never migrates or relabels records.
- Each canonical run remains limited to 2 MiB and the combined canonical run payload remains limited to 20 MiB. The existing bounded wrapper allowance and 20-run maximum remain in force.
- All records are validated before restore. Restore remains append-only, idempotent for exact bytes, rejects divergent ID conflicts, and does not delete or rewrite existing records.
- Existing `qo.research-lab-backup.v1` remains readable and V1-only. Export uses V1 for empty/all-V1 stores to preserve the existing format, and V2 when a V2 run is present.
- Run IDs and output digests remain unkeyed self-consistency checks, not signatures or authenticated backups.
