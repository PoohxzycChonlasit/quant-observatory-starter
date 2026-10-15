# Proposed read-only event/evidence contract (not implemented)

Required normalized fields for every imported observation:
- `schema_version`, `event_id`, `source_project`, `source_repo_sha`, `source_artifact_path_or_id`, `source_artifact_sha256`
- `run_id` when applicable, `strategy_id`, `strategy_version`, `market`, `venue`, `instrument`
- `event_type`, `event_time_utc`, `received_time_utc`, `observed_time_utc`, `source_timezone`
- `mode`: `RESEARCH|BACKTEST|SYNTHETIC|REPLAY|SHADOW|PAPER|LIVE|UNKNOWN`
- `truth_status`: `VERIFIED|INFERENCE|ASSUMPTION|UNKNOWN|STALE|BLOCKED`
- `payload`: domain-typed JSON, **must** be validated at adapter boundary, not arbitrary mapping in frontend

Contracts have no writable order command. Specific projects retain their own accounting/risk semantics; do not unify their PnL without explicit comparability tests.

Provenance rules: no source? UNKNOWN. Not fresh? STALE with source timestamp. Missing order trace? not reconstructed from AI narrative. No live claims unless runtime/process and venue evidence supports it. Adapter reads should never mutate source projects.
