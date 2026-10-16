# QO-FE001 — Futures source capability review

## Result

**PARTIAL.** The inspected source proves that Futures has deterministic scanner replay result types and eligible-universe snapshots. It does not establish an existing historical market-data export route or identify an exact historical artifact. The source-wide export capability therefore remains `UNKNOWN`.

## Source identity and inspection boundary

- Accepted repository: `adaptive-futures`, root `C:/w/mainlean`, branch `main`, commit `594f0486e52a74676a0e1b8b7f8a6475697c999b`.
- The identity matched the previously accepted source snapshot. The source worktree was clean before inspection and no source write or execution was performed.
- Twelve distinct committed source documentation/code blobs were opened by read-only Git object access: 101,498 bytes total; each was below 256 KiB and the total was below 1 MiB. Three were repository instructions/current-loop evidence and nine were the technical files listed below.
- No dataset, log, result, credential, protected outcome, shadow worktree, or other trading-project repository was opened. No source module or script was executed.

### Reviewed technical blobs

All entries are regular `100644` blobs at the accepted commit. Blob IDs and sizes are Git tree metadata, not hashes of historical datasets.

| Committed path | Blob ID | Bytes | Relevant evidence |
|---|---|---:|---|
| `docs/architecture/DATA_PERSISTENCE_ARCHITECTURE.md` | `899d6f6cdc754d64a410c7e765df740a85ff6241` | 4,057 | Describes a bounded local raw-to-canonical path and public-data recorder; does not name a Futures historical export interface or artifact. |
| `docs/decisions/ADR-0002-storage.md` | `0ecf1e304f1a2f63495833b2c4034b1e30eefc7b` | 502 | Selects append-first raw events, versioned Parquet and local DuckDB for the research MVP. |
| `docs/decisions/ADR-0003-persistence-and-backend-phasing.md` | `3ba6df652612851b002c426e792ef1d58de3afa1` | 1,831 | Records a phased persistence architecture; it does not define an export command or source artifact. |
| `src/adaptive_futures/scanner/replay_metrics.py` | `933b35c10445ffdea943b97be4b1048879f37e75` | 9,743 | `ReplaySummaryMetrics` and `SymbolPersistenceRecord` are scanner-derived summary/persistence values. |
| `src/adaptive_futures/scanner/replay_point.py` | `230bdd9a38dd37b3de4bcd011a6f0dcd1537abf9` | 2,890 | `ScannerReplayPoint.evaluation_time` is validated UTC; the object holds a scanner result, turnover and streak values. |
| `src/adaptive_futures/scanner/replay_result.py` | `53823f85451fd96b82271905cdca9b89ec996118` | 2,986 | `ScannerReplayResult` holds a policy, evaluation times, replay points and summary records. |
| `src/adaptive_futures/universe/bootstrap_snapshot.py` | `e70d30a31420bd21123e551129722465c66f94b7` | 1,334 | `build_bootstrapped_eligible_universe_snapshot` calls `fetch_instruments` through an HTTP client, then builds a snapshot; it is not an offline historical exporter. |
| `src/adaptive_futures/universe/snapshot.py` | `8138c2aa13e4de8ba312d3809c7e279e8e02c57c` | 5,577 | `EligibleUniverseSnapshot` stores deterministic instrument eligibility decisions. |
| `src/adaptive_futures/universe/snapshot_delta.py` | `ed8704f53dc54bdb629d4d0c8af2c5fb0d47e654` | 6,818 | `build_eligible_universe_snapshot_delta` compares two snapshots; neither snapshot contract carries event time or market candles. |

The other three opened source blobs were `AGENTS.md` (blob `be52f76f26a5c32b876ece152212981af4e1c89c`, 16,112 bytes), `PROJECT_RULES.md` (blob `0001df52786096365735d1895a142792c5c7c235`, 37,613 bytes), and `docs/ai_os/CURRENT_LOOP.md` (blob `0f5431b300da925e6fda72c1f8930bcfa6aaa9ae`, 12,035 bytes). They confirmed the source identity/safety boundary and that the inspected accepted workflow was closed; they are not historical data evidence.

## Capability findings

| Question | Classification | Evidence-backed finding |
|---|---|---|
| Does the engine define a historical export path? | `UNKNOWN` | None of the reviewed blobs defines a historical dataset path, export command, or output manifest. The persistence architecture document makes a broad statement that a public-data recorder and bounded conversion exist, but the recorder implementation and its relation to Futures historical research data were not inspected. That statement is not proof of an export route. |
| Are dataset/run identities represented? | `VERIFIED_FROM_CODE` for reviewed types; otherwise `UNKNOWN` | `ScannerReplayResult` has no `run_id` or `dataset_id`. The reviewed universe snapshot types have no run/dataset identity. This does not establish what uninspected source components may represent. |
| Are timestamps and candle boundaries explicit? | `VERIFIED_FROM_CODE` for reviewed types; otherwise `UNKNOWN` | `ScannerReplayPoint.evaluation_time` and scanner appearance times are UTC-validated, but they describe scanner evaluation/appearance. The reviewed types have no candle OHLCV record, candle close boundary, source timezone, or historical-data timestamp contract. |
| Are decision events reusable? | `UNKNOWN` | The replay result contains evaluated scanner results, not a source-referenced decision/order/fill event stream. No general event schema was present in these reviewed types. Other source-side event representations were not inspected. |
| Does an existing source schema fit Replay V1? | `VERIFIED_FROM_CODE` for reviewed types: no | The inspected scanner and universe types do not carry Replay V1 dataset provenance, candles, or source events. No direct conversion from these types can supply those missing facts. |
| Is a transformation layer required? | `INFERRED` | A separate transform would be required if an eligible source artifact exists in a different representation. The actual source representation is unknown, so field mappings cannot yet be specified. |
| Must an exporter be executed to produce an artifact? | `UNKNOWN` | No exact artifact or exporter was verified. This mission did not execute source code or operate on source data. |
| Can an offline export avoid changing the live engine? | `INFERRED` | A separately scoped, read-only export/transform can be designed outside the trading engine if a stable source artifact and semantics are first verified. Feasibility for the real Futures representation remains unproven. |

## Scope deviation and correction

A delegated read-only path-discovery helper ran one recursive `git ls-tree -r -l` over `src`, `scripts`, and `docs`. The metadata output included names beneath excluded research/runtime directories. It disclosed path names, modes, object IDs and sizes only; it opened no blobs or worktree content. The helper stopped immediately after reporting the issue. A second pathspec attempt failed before enumerating entries. No further recursive source inventory was run.

This exceeded the mission's instruction not to recursively enumerate arbitrary directories. The content-access boundary remained intact, but this method deviation is recorded and is one reason the mission closes `PARTIAL`. The remaining source inspection was limited to exact, individually verified safe paths at the accepted commit.

## Conclusion

No concrete Futures historical export/admission route is verified. Keep historical replay availability `UNKNOWN`, keep the production replay source allowlist empty, and do not treat the scanner replay objects or universe snapshots as historical market evidence. The next safe step requires either an owner-selected exact immutable source artifact or a new narrowly authorized review of specifically named recorder/storage code paths.
