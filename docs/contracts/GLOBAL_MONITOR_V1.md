# Global engine monitor contract v1

This contract combines source evidence for three projects without turning
repository documentation into runtime, research-result, market, or outcome
claims. The `checked_at_utc` value is an Observatory check time. It is not a
source event time and never determines freshness.

## Status fields

| Field | Meaning |
|---|---|
| `status` | Whether an approved workflow/research claim is established: `VERIFIED`, `UNKNOWN`, `STALE`, `BLOCKED`, or `ERROR`. |
| `source_validation_status` | Whether the allowlisted source artifacts passed their fixed-root, provenance, and integrity checks. A project can have verified documentation and still have overall `UNKNOWN` status. |
| `documented_project_state` | A narrow source-document claim. Polymarket `BOOTSTRAP_ONLY` means its committed README says that; it does not establish live runtime state. |
| `workflow_state`, `workflow_task_id` | Workflow fields from an accepted workflow artifact, or `UNKNOWN` when none is approved. |
| `research_status` | An accepted research-gate result, or `UNKNOWN`. A repository/schema claim is not a research result. |
| `freshness_status` | `FRESH`, `STALE`, or `UNKNOWN` under an approved source timestamp and freshness rule. Missing source time requires `UNKNOWN`. |
| `runtime_status` | `RUNNING`, `STOPPED`, or `UNKNOWN`, supported only by an approved runtime source. This version reports `UNKNOWN` for all three projects. |
| `source_timestamp_utc` | A source event/update time, never replaced by Git commit, observation, ingestion, or export time. |
| `observed_at_utc` | Application time when a particular approved artifact was read. It is not source freshness. It is `null` when no source artifact was checked. |
| `repository` | A source ID, `main` branch, and full Git HEAD. Absolute local paths are never returned. |
| `evidence_refs` | Exact relative allowlisted artifact paths and SHA-256 hashes. Raw source text and runtime data are not returned. |
| `reason_code` | A bounded explanation for `UNKNOWN`, `BLOCKED`, or `ERROR`; it contains no source body or local path. |

## Approved read surfaces

- **Futures:** the existing M020 fixed source and artifact, `docs/ai_os/CURRENT_LOOP.md`. It establishes the fields in `WORKFLOW_STATUS_V1.md` only. Its timestamp, freshness, research status, and runtime remain `UNKNOWN`.
- **Polymarket V2:** committed `README.md`, `schemas/run_manifest.schema.json`, and `schemas/event.schema.json` from the fixed main repository at committed `HEAD`. The adapter reads Git blob objects only, validates the README status sentence and required schema fields, and emits relative paths plus exact hashes. It does not read the working tree, the external `polymarket-quant-data` workspace, a run/event instance, protected shadow worktrees, or runtime/outcome data. These documents do not establish an approved current workflow/research status, source freshness, or runtime; those fields remain `UNKNOWN`.
- **OV1:** no approved repository identity or read surface is present in the accepted M000 source inventory. The adapter returns `UNKNOWN` without selecting or probing a path. It emits no repository identity or evidence reference.

## Failure behavior

- `UNKNOWN`: approved identity/source/status evidence is absent or unavailable.
- `STALE`: an artifact is provenance-valid, has a real source timestamp, and violates a separately approved freshness rule. It is never inferred from the time the Observatory read the file.
- `BLOCKED`: a fixed path, repository identity, branch, contract, or integrity check fails. The adapter returns no unsupported workflow/research claim.
- `ERROR`: a source adapter or the monitor request fails unexpectedly. If the whole route fails, its response has no check time; the Futures and Polymarket records are `ERROR`, while OV1 remains `UNKNOWN` because its source identity is still unverified. The UI reports that the monitor request failed and does not present the error as engine health.

The response has exactly one record for each of `futures`, `polymarket`, and
`ov1`. Evidence references are validated against project-specific path
allowlists. The export carries the same validated response as the Overview;
it includes no PnL, market events, orders, fills, or performance totals.
