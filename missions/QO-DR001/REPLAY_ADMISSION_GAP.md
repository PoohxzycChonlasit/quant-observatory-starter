# QO-DR001 — Replay V1 admission gap

No eligible public candidate was established. This mapping describes what the registry metadata review can and cannot establish; it does not validate or admit a dataset.

| Replay V1 requirement | Status | Evidence and limitation |
|---|---|---|
| Registry schema/version | `VERIFIED_METADATA` | The committed file parses as registry schema `dataset_registry_v1`, contract version `1.0.0`. This is the registry format, not proof of a Replay V1 row schema. |
| Dataset identifier | `VERIFIED_METADATA` | The registry metadata shape declares `dataset_id`. This does not prove a data instance exists or establish Replay V1 run identity. |
| Project/engine identity | `MISSING` | The accepted QO-FE002 review found no typed guarantee for a Replay V1 project/engine identity in the registry metadata contract. Generic provenance is not a substitute. |
| Run, strategy, and strategy-version identity | `MISSING` | No accepted registry contract establishes these Replay V1 identities. No source data instance was opened. |
| Source-declared mode | `MISSING` | Dataset type, purpose, and lifecycle do not prove a Replay V1 `BACKTEST`, `REPLAY`, `SYNTHETIC`, `PAPER`, or `LIVE` source mode. |
| Evaluation window, timezone, and time semantics | `UNVERIFIED` | Registry time-range strings exist, but the accepted metadata review did not establish canonical UTC bounds, an IANA timezone, source-time meaning, or inclusive/exclusive semantics. |
| Source timestamp and actual ingestion time | `MISSING` | No approved capture occurred. Registry generation/check time cannot substitute for source or ingestion time. |
| Resolution and candle-close semantics | `MISSING` | No row schema or resolution contract was verified. |
| Repository ID, full source revision, relative artifact path, and artifact-byte SHA-256 | `UNVERIFIED` | Registry path/provenance/fingerprint claims were not followed or checked against dataset bytes. Registry metadata alone does not establish exact artifact identity. |
| Captured byte length and digest | `MISSING` | Only the registry blob itself was hashed. No referenced dataset was captured. |
| OHLCV candles, event ordering/associations | `NOT_APPLICABLE` | Dataset contents were expressly out of scope and were not read. No candle or event claim is made. |
| Simulation configuration and fill assumptions | `MISSING` | No eligible run instance or validated source metadata was established. No assumption is inferred. |
| Production source allowlist | `VERIFIED_METADATA` | The Observatory's fixed Replay V1 allowlists remain empty for Futures, Polymarket, and OV1. No path was added. |

The required next gate is a separate owner decision that identifies one exact candidate and establishes its permitted data class/use. Any future artifact read needs its own bounded authorization naming the repository identity, immutable revision, exact relative path, and expected digest. Replay admission requires separate contract validation and authorization.
