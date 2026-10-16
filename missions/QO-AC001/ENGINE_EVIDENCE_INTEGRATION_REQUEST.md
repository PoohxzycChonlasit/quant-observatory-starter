# Engine evidence integration request

## Boundary

This request is based only on already-approved Observatory evidence and source contracts. No additional trading-project path, workspace, runtime, outcome, credential, or protected data was inspected. “Not observed in an approved surface” does not establish that an engine cannot export the requested data.

The Observatory now defines a source-neutral bounded envelope in `docs/contracts/ENGINE_EVIDENCE_V1.md`. The validator is not connected to an adapter and production source paths remain empty. Any future connection requires fresh owner authorization for an exact immutable source artifact, confirmation of repository identity, a code-owned allowlist entry, and a separate review. No data should be collected from a trading process.

## Per-project evidence status and request

| Project | Evidence currently available within approved scope | Requested static export fields not established by that evidence |
|---|---|---|
| Adaptive Multi-Regime Crypto Futures | The existing fixed adapter verifies one workflow/governance document. It does not establish a source run/event artifact. | Repository/revision and artifact identity for an export; source and observation timestamps; run and dataset IDs; strategy/config version and digest; typed decision and risk-gate records; incident observations; runtime heartbeat; agent execution receipt; source-provided token/resource telemetry; exact evidence pointers. |
| Polymarket EV Inventory | The existing adapter verifies committed README and schema artifacts only. It does not read an approved run/event instance. | An owner-selected immutable export artifact and its repository/revision/hash; source and observation timestamps; run/dataset IDs; strategy/config identity where applicable; typed decision and risk-gate observations; incidents; runtime heartbeat; agent receipt; source-provided resource/token telemetry; evidence pointers. |
| OV1 Adaptive Volatility Quant | No approved repository identity or read surface is recorded. | First establish identity and exact repository/artifact scope under a separate owner authorization. Until then all project evidence remains `UNKNOWN`; no path or export is requested for inspection. If later approved, the same typed evidence fields may be considered. |

## Proposed safe adapter boundary

If an owner later authorizes a static export, keep it read-only and separate from engine execution. The adapter should capture exactly one owner-approved artifact at a fixed code-owned relative path and immutable repository revision, enforce the 5 MiB / 25,000-record bounds before parsing, hash the exact captured bytes, validate the strict versioned record union, and return only validated records plus source provenance. Do not accept paths from UI/API requests or from this manifest. Do not infer missing timestamps, telemetry, runtime, decisions, outcomes, orders, fills, or PnL. Keep missing values `UNKNOWN`; keep existing Strategy Replay admission separate.
