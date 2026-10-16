# QO-FE001 — Exact Futures data-admission request

## Recommended candidate

**No historical artifact is currently proposed for capture.** The exact relative path is `UNKNOWN`; no source data SHA-256 is available. The code review did not establish an existing Futures export route, so QO-M060 remains `PARTIAL` and the production replay allowlist remains empty.

| Admission item | Current evidence / value |
|---|---|
| Source repository identity | `adaptive-futures` |
| Source root | `C:/w/mainlean` (identity verification only) |
| Source branch and accepted revision | `main`, `594f0486e52a74676a0e1b8b7f8a6475697c999b` |
| Exact historical artifact path | `UNKNOWN` |
| Artifact format and data class | `UNKNOWN`; no dataset content was read |
| Source mode | `UNKNOWN` |
| Run, strategy, strategy-version, dataset IDs | `UNKNOWN` for a historical artifact |
| Source timezone and timestamp semantics | `UNKNOWN`; scanner evaluation times are UTC-validated but are not a historical market-data time contract |
| Resolution, candle boundary and OHLCV schema | `UNKNOWN` |
| Decision/event schema and ordering | `UNKNOWN` |
| Simulation configuration / fill assumptions | `UNKNOWN` |
| Historical artifact SHA-256 and byte size | Not captured; no digest or size is claimed |
| Sensitivity / restrictions of a candidate artifact | `UNKNOWN`; owner must classify before any read |
| Replay V1 production allowlist | Empty for all projects; unchanged |

The inspected persistence architecture document states that a public-data recorder and bounded local conversion exist, but the code and its applicability to Futures historical research were not verified. This is not an admission candidate or permission to run it.

## Exact owner decision needed next

Choose one bounded path:

1. **Existing artifact path:** identify the one exact immutable Futures artifact by repository identity, revision, and relative path; state that its data class is permitted for a one-time read/capture; and authorize computing/verifying its SHA-256 and byte size. Include source mode/timezone/event/fill semantics if already known, or authorize inspection of only the exact supporting schema/code files. Protected outcomes, credentials and unrelated datasets remain excluded.
2. **Code-path review:** if no artifact path is known, authorize one new static review naming the exact safe recorder/storage/schema code paths and the allowed source revision. This still does not authorize dataset content access or exporter execution.

No unrestricted filesystem access is requested. After the exact artifact contract is verified, a later approval must separately cover any required transformation and production allowlist/read-adapter change. The smallest later capture is one artifact, one revision, one path, one digest, with byte/record limits and fail-closed validation.

## Planning effort and blockers

The converter estimate in [`FUTURES_EXPORT_DESIGN.md`](FUTURES_EXPORT_DESIGN.md) is conditional and not measured. Current blockers are the unknown artifact path, unknown source schema/time semantics, missing dataset provenance, and absent replay authorization. No new mission or data capture is started by this request.
