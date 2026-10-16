# Research Lab Backup v1

Status: QO-AC001 Mission 6 local backup contract.

## Bundle and validation

- Schema: `qo.research-lab-backup.v1`.
- Exact top-level keys: `schema_version`, `runs`.
- `runs` contains zero to 20 complete `qo.research-lab-run.v1` manifests. It contains no caller-selected path, data directory, engine record, or source file.
- Every run is validated with the Research Lab V1 nested schema, source provenance, timestamps, run identity, and output digest before the bundle can be restored.
- Each canonical run is limited to 2 MiB; combined canonical runs are limited to 20 MiB. The request reader allows only bounded wrapper overhead above that store limit.

## Restore behavior

- The API accepts writes only from the same HTTP loopback origin as the Observatory. It writes only to `.qo-runtime/research-lab/runs/` under this repository.
- The complete bundle is parsed and validated before any write. The current store is then re-read and validated, duplicate run IDs are checked, and count/byte capacity is preflighted before writes begin.
- Exact existing run bytes are idempotent. A divergent existing run ID rejects the whole restore without overwriting the existing file. Capacity failure rejects before writes.
- Each new record uses the existing unique temporary-file, flush, and atomic-rename path. A disk error after one or more successful records can leave a partial restore; the response lists the records already persisted. Re-importing the same backup is safe and idempotent.
- The API does not delete, replace, or prune existing runs. The store remains capped at 20 runs / 20 MiB with no automatic deletion.

## Limits and trust

- Export contains run manifests and provenance only. It does not include or restore the admitted market catalog or candle partitions; those remain under their separately fixed and validated local paths.
- Run IDs and output SHA-256 values are unkeyed self-consistency checks, not signatures or authenticated backups. A valid backup is not proof that an outcome came from an engine or was independently observed.
- Backups may contain historical market-source metadata and hypothetical simulation results. Keep files local and preserve the existing CC BY-NC-SA 4.0 attributed noncommercial-use restrictions. Public hosting and commercial redistribution are not authorized.
- Windows file metadata and parent-directory races remain residual risks. The supported launcher lock serializes normal local app instances, but does not coordinate unsupported direct Next.js processes.
