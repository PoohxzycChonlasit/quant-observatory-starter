# Offline Research Lab V2

Status: QO-RL-DT001 implementation contract. V2 adds a deterministic offline decision trace while reusing the existing SMA simulator. It does not change the meaning or calculation of `qo.research-lab-run.v1` records.

## Run identity and classification

- Output schema: `qo.research-lab-run.v2`; nested trace schema: `qo.research-lab-decision-trace.v1`.
- All results remain `HYPOTHETICAL_OFFLINE_SIMULATION`. This feature creates no engine signal, order, paper promotion, or live action.
- The V2 `run_id` uses the existing V1 identity fields with `schema_version: "qo.research-lab-run.v2"` added to the canonical identity object. This domain-separates V2 IDs from V1 IDs, including when all configuration and dataset inputs match.
- V1 `run_id`, output digest, fields, calculations and interpretation remain unchanged. V1 records are validated by their original schema; V2 records are never silently rewritten as V1 or vice versa.
- `output_sha256` covers every V2 run field, including the complete decision trace. Both IDs and output digests are unkeyed consistency checks, not signatures or trusted attestations.

## Decision trace

- `decision_trace` has exactly `schema_version` and `events`. Each event has exactly: `sequence`, `event_type`, `action`, `reason_code`, `decision_reason_code`, `risk_disposition`, `decision_time_utc`, `source_candle`, `disposition`, `disposition_time_utc`, `fill_index`, `execution_candle`, `unfilled_status`, and `risk_observation`.
- Event types are `CROSSOVER_CANDIDATE` and `RISK_TRIGGER`. Crossover candidates record both queued and suppressed candidates; risk triggers record the simulator's close-marked drawdown decision. No missing decision history is inferred.
- Events are emitted in simulator order: decision time ascending, with a same-candle risk trigger before a crossover candidate. Sequence numbers are contiguous from one.
- A source candle reference contains exactly `source_day_index`, `date_utc`, `row_index_in_partition`, `source_open_time_ms`, and `source_close_time_ms`. It resolves into the run's validated fixed daily provenance. The validator checks the UTC day, row/time arithmetic, and exact partition link.
- Reasons use a fixed code and human explanation. `risk_disposition` distinguishes no trigger, a trigger on the same candle, and a prior halt. A risk event records observed drawdown, threshold, and flatten timing.
- A queued outcome links to exactly one hypothetical fill by `fill_index`, and records the execution candle reference and modeled fill time. A last-candle queued outcome is `UNFILLED` with `NO_NEXT_OBSERVED_CANDLE`; it does not invent a later candle or fill. Suppressed candidates do not link to fills.
- The strict validator checks event keys, references, chronology, state/reason consistency, risk linkage, fill and unfilled correlations, and complete fill coverage. It does not claim to recompute the SMA from stored manifests; source provenance hashes identify the admitted fixed bytes, and the trace is generated in the same simulator pass used to create the run.

## Compatibility, size and storage

- The run uses the existing 8,640-candle fixed local dataset and existing simulator, with no new data acquisition or external dependency.
- Existing bounds remain 20 runs, 2 MiB per run and 20 MiB total. The complete V2 canonical JSON, including its trace, must fit the per-run limit or creation fails closed.
- Existing `qo.research-lab-backup.v1` bundles remain V1-only and retain their strict behavior. `qo.research-lab-backup.v2` supports a validated mixture of V1 and V2 records under the same bounds. Export retains the V1 envelope for an empty or all-V1 store and uses V2 when any V2 record is present.
- Restore remains append-only, fully validates the bundle before writing, rejects conflicting IDs, and does not migrate, relabel, delete or backfill legacy runs or receipts.

## Report and UI

- Research Lab detail shows the chronological trace in bounded pages, with reason explanations, risk disposition, exact decision candle partition/hash/row, and linked execution candle/fill or explicit unfilled outcome.
- Markdown reports include the same ordered trace and source references for V2. V1 report content remains unchanged.
- Source references identify validated local manifest fields and do not establish venue execution or engine activity.
