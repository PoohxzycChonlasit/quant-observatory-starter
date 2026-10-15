# Workflow status evidence contract v1

This contract represents one governance record from the Futures mainline. It is deliberately separate from engine events: it has no market, run, strategy, order, fill, or performance fields.

## Allowlisted source

- Repository: the clean `main` worktree identified in `docs/INTEGRATION_MATRIX.md`.
- Artifact: `docs/ai_os/CURRENT_LOOP.md` only.
- The adapter checks the repository root, branch, full clean status, tracked path, current HEAD, and equality of the committed, captured-byte, and working artifact blobs. It reads at most 64 KiB, rejects symlinks and invalid UTF-8, and parses only `TASK_ID`, `STATE`, and `TASK_STATUS`.
- Git status runs with optional index writes, filesystem monitors, split indexes, system/global config, and configured clean/process filters disabled. A repository with any indexed submodule is blocked instead of inspecting nested worktrees.
- The path is fixed in the server adapter. No route parameter, request body, browser path, or environment variable can choose a file or repository.
- The response includes the full source Git revision and SHA-256 of the exact artifact bytes. It never returns the source document body or absolute local path.

## Observation fields

| Field | Meaning |
|---|---|
| `schema_version` | `qo.workflow-status.v1` |
| `source_project` | `adaptive-futures` |
| `source_branch`, `source_repo_sha` | Verified branch and full Git HEAD |
| `source_artifact_path`, `source_artifact_sha256` | Fixed relative path and exact artifact hash |
| `task_id`, `workflow_state` | The validated task identity and status recorded in the document |
| `source_timestamp_utc` | `null`; this document has no event/update timestamp used by this contract |
| `observed_at_utc`, `ingested_at_utc` | Adapter observation and application ingestion times, generated separately from source time |
| `truth_status` | `VERIFIED` means the committed document's allowlisted fields and provenance passed validation; it does not verify task deliverables |
| `freshness_status` | `UNKNOWN` because the source provides no timestamp or freshness budget |
| `runtime_status` | Always `UNKNOWN` for this governance-only record |

## Response states

- `VERIFIED`: the committed document and its allowlisted fields passed validation. Freshness can still be `UNKNOWN`.
- `UNKNOWN`: the source artifact is missing or unavailable; no observation is returned.
- `STALE`: reserved for a future source with a real source timestamp and approved freshness rule. It is never inferred from ingestion time or Git commit time.
- `BLOCKED`: repository identity, cleanliness, indexed submodules, path, encoding, size, or contract validation failed; no observation is returned.

The API is read-only, uncached, and GET-only. Export includes the same validated response shown in the UI. Runtime state, task deliverables, the older report discrepancy, trading activity, and outcomes remain separate claims that this artifact cannot establish.
