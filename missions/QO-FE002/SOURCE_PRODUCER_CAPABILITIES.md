# QO-FE002 — Futures source producer capabilities

## Result and evidence boundary

**PARTIAL.** Static review verified a public capture entry point and generic dataset metadata operations. It did not verify an offline historical exporter or a specific historical Futures artifact. The source repository was not executed or modified, and no dataset instance was read.

Source identity for this review: logical project ID adaptive-futures, approved root C:/w/mainlean, branch main, full revision 594f0486e52a74676a0e1b8b7f8a6475697c999b. The logical ID and root match the fixed Futures mapping in the Observatory at the expected revision. The observed Git remote repository slug is adaptive-multi-regime-crypto-futures, which differs from the logical ID; the raw remote URL is intentionally not recorded. This review treats the fixed project mapping as the stable ID and does not claim that the remote slug was independently reconciled.

Starting architecture document:

| Path | Revision | Git blob |
|---|---|---|
| docs/architecture/DATA_PERSISTENCE_ARCHITECTURE.md | 594f0486e52a74676a0e1b8b7f8a6475697c999b | 899d6f6cdc754d64a410c7e765df740a85ff624d |

The document describes public-data recording, bounded local raw-to-canonical conversion, Parquet storage, manifests, and DuckDB. It does not establish the exact producer module, an export command, the existence of a dataset, or that an output is suitable for historical Futures replay. Those statements are **DOCUMENTED_ONLY**.

## Bounded discovery

Three non-recursive directory metadata inspections were used, within the mission limits:

| Directory inspected | Immediate entries returned |
|---|---:|
| src/adaptive_futures | 28 |
| src/adaptive_futures/data_operations | 7 |
| src/adaptive_futures/replay | 2 |

No excluded data, research, runtime, result, artifact, evidence, or protected/shadow tree was traversed. Seven additional source code blobs were read at the accepted commit, totaling 51,201 bytes; each was below 256 KiB. The source was not executed.

| Exact path | Git blob | Bytes | Classification and finding |
|---|---|---:|---|
| src/adaptive_futures/cli.py | 854ad0303fbce3defc4500564f9a4899104e9bcc | 12,249 | **VERIFIED_FROM_CODE**: contains public WebSocket capture smoke command paths and creates a time/UUID capture session identifier. These are collection entry points, not a verified offline historical export. |
| src/adaptive_futures/data_operations/contracts.py | 6bdc49621f0f5e1c52729a77939a6743ff748566 | 6,204 | **VERIFIED_FROM_CODE**: defines dataset metadata types, lifecycle/access labels, DatasetEntry, and a metadata-only ContextCapsule. |
| src/adaptive_futures/data_operations/capsule.py | 8ffc38f05e5c6f21d53f9b2192a14f2b69d8cbd1 | 4,078 | **VERIFIED_FROM_CODE**: builds and can save a JSON metadata capsule. Its generated-at time is capsule generation time, not source capture time or market time. |
| src/adaptive_futures/data_operations/registry.py | 196c9e5c1d00c8000c15ccf2a3bda9e699c45912 | 4,704 | **VERIFIED_FROM_CODE**: defines registry metadata load/save operations and a default path. No registry content or entry was read. |
| src/adaptive_futures/data_operations/cli.py | 5ff2ca7418ab064c38cff08f8917b7dd469cb2e8 | 11,083 | **VERIFIED_FROM_CODE**: exposes metadata/list/inspect/sample/verify/query/doctor/capsule-build commands; this CLI file contains no export command. |
| src/adaptive_futures/data_operations/discovery.py | aa288ca9f62637b012a45005d891b37cd50404b1 | 5,634 | **VERIFIED_FROM_CODE**: implements metadata, path-existence, manifest-size, and research-control inspection helpers. No helper was invoked. |
| src/adaptive_futures/data_operations/query.py | a9bd5fe42c6933eae10f8284c3326accba351197 | 7,249 | **VERIFIED_FROM_CODE**: implements bounded sampling and read-only SELECT querying of registered paths; it does not define a historical export operation. |

Files under the excluded data tree were not opened. The directory names and import references do not establish their implementation behavior.

## Producer capability findings

### Public collection commands

The reviewed CLI has a market_data_smoke path with public Binance WebSocket streams and a public_data_smoke path that constructs a public capture runner, starts it with asyncio.run, and reports a session root and run result. The capture session identifier combines current UTC time and a UUID. These observations are **VERIFIED_FROM_CODE** as static control flow only; the commands were not run and no runtime output was observed.

If executed, these entry points initiate new public market-data collection and write under a configured data root. They are not an approved interface for this mission: collection, source execution, external network access, and dataset capture were prohibited. A capture session identifier is not a source event timestamp, a historical run or dataset ID, or proof of immutable output.

### Dataset metadata and registry

DatasetEntry can describe a dataset ID, type, lifecycle, purpose, relative path, symbols, streams, declared start/end strings, record and segment counts, schema version, dataset/protocol fingerprints, canonical flag, authorized/prohibited uses, an outcome access class, query-source label, and a generic provenance dictionary. The type vocabulary includes DERIVED_HISTORICAL_RESEARCH_DATASET; that label does not prove an instance exists or that an exporter is implemented.

The reviewed metadata contract does not provide a typed guarantee for source repository ID, full source revision, artifact byte SHA-256, source timezone, timestamp meaning, candle resolution/open-close semantics, OHLCV rows, event ordering, or simulation/fill assumptions. String time ranges, fingerprints, and a generic provenance dictionary cannot substitute for those Replay V1 facts without inspecting and validating an actual source record.

The registry implementation identifies docs/research/dataset_registry/DATASET_REGISTRY_V1.json as its default. That location is under an excluded research tree and was not opened. Registry contents, candidate entries, paths, access classifications, and actual dataset existence therefore remain **UNKNOWN**. Load/save method definitions show potential metadata file I/O, not a verified producer/export route; neither method was invoked.

The reviewed data-operations CLI offers metadata listing and inspection, bounded sample/query, metadata/path verification, a doctor summary, and capsule generation. No export command is present in this CLI module. Sampling and querying read registered data paths; the implementation may recursively enumerate Parquet/JSONL files inside a registered directory when those operations are invoked. The capsule-build command writes JSON capsules under the source repository's research registry directory. These paths were reviewed statically only and were not run. This finding describes the reviewed CLI surface; it does not prove that no other exporter exists outside the inspected blobs.

### Capsule behavior

The capsule helper copies dataset metadata and can write JSON to a caller-provided output directory. If no generation time is supplied, it uses the current UTC clock for capsule_generated_at_utc. This is metadata packaging, not market-data conversion. The generated time must not be used as a capture time, source timestamp, freshness observation, or replay evaluation window.

## Producer-to-Replay mapping

| Replay V1 requirement | Evidence from reviewed producer surface | Status |
|---|---|---|
| Exact project, run, strategy, and dataset identity | Dataset metadata has a dataset ID; reviewed code does not establish a source run/strategy identity for historical rows. | **UNKNOWN** |
| Source-declared mode | Metadata has purpose/access/use labels; no verified historical artifact mode was established. | **UNKNOWN** |
| Evaluation window and IANA source timezone | Metadata stores string range endpoints; no timezone or timestamp semantics contract was verified. | **UNKNOWN** |
| Source event time and actual ingestion time | Capsule generation uses the local current UTC clock. It does not establish source time or actual artifact capture time. | **UNKNOWN** |
| Resolution and candle-close semantics | Not established by the reviewed metadata/CLI blobs. | **UNKNOWN** |
| Exact repository, full revision, safe path, and artifact-byte SHA-256 | Generic provenance is untyped; no exact dataset artifact was identified or hashed. | **UNKNOWN** |
| Candle OHLCV records | Architecture documentation mentions canonical storage, but no eligible row schema or artifact was reviewed. | **DOCUMENTED_ONLY** for storage architecture; **UNKNOWN** for an eligible export |
| Source-referenced events and ordering | No historical event export schema was established. | **UNKNOWN** |
| Simulation configuration and fill assumptions | Not established. | **UNKNOWN** |
| Size and record limits | No producer-side bound was established. Replay V1 independently requires at most 5 MiB, 10,000 candles, 20,000 events, and 25,000 combined records. | **UNKNOWN** at producer; limits are enforced at the Observatory contract |

No field should be synthesized to fill a gap. In particular, the CLI's generated capture session ID or current time cannot be promoted to a replay dataset/run ID, historical source timestamp, evaluation window, or capture timestamp.

## Overall classification

- **VERIFIED_FROM_CODE:** public WebSocket capture smoke entry points; metadata contract shape; capsule metadata copy/JSON-save behavior; registry metadata load/save code shape; the reviewed data-operations CLI's command surface and bounded read/query helpers.
- **DOCUMENTED_ONLY:** architecture document claims about a public recorder and bounded raw-to-canonical conversion with Parquet/manifests/DuckDB.
- **INFERRED:** the capture smoke commands would collect new network data and write to the configured data root, based on their runner construction and execution flow. No command was run.
- **UNKNOWN:** exact offline exporter/converter outside the reviewed CLI/helper blobs, candidate artifact, artifact bytes/hash, registry contents, historical applicability, source time/mode/timezone, candle/event contract, run/strategy semantics, and fill assumptions.
- **BLOCKED:** reading historical data instances, traversing excluded data/research/runtime trees, and executing collection or conversion were outside this mission's authorization.

Conclusion: a verified public capture entry point exists; historical export capability remains unverified. Do not run the capture commands or treat the metadata operations as a replay producer.
