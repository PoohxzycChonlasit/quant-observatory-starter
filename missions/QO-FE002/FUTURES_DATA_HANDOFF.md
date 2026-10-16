# QO-FE002 — Futures data handoff

## Handoff status

No source-to-Observatory data interface is currently verified. The source review found public collection smoke commands and general metadata operations, but no verified offline historical export path or exact eligible artifact. The Replay V1 production allowlist remains empty.

## Smallest viable future handoff

Proceed only after an owner selects one public, non-protected historical artifact and a separate bounded mission authorizes its review and one-time read. Bind that single candidate to:

1. Stable source project ID, approved repository root, branch, and full immutable Git revision.
2. Exact safe repository-relative artifact path, source-declared mode and timestamps, plus the artifact's actual byte length and SHA-256 computed from the captured bytes.
3. An owner-approved eligibility/access classification and evidence that the artifact is permitted for historical replay research.
4. A static schema review sufficient to establish dataset/run/strategy IDs, source timezone, evaluation window, resolution, candle close semantics, and any source event ordering/associations. Keep absent optional event records absent.
5. A later Observatory-side offline conversion from the captured bytes only. The converter must have no network dependency, must not write to the source repository, and may write only to an explicitly authorized Observatory output.
6. Independent Replay V1 validation before any separate admission decision. Keep the production allowlist empty until separately authorized.

This is a future route, not an existing exporter or approval to capture. If the owner supplies an artifact whose format already matches Replay V1, conversion may be unnecessary; exact source provenance and independent contract validation are still required.

## Replay V1 mapping and stop rules

- Preserve source identity and exact artifact provenance: repository ID, full revision, safe relative path, captured-byte SHA-256, and actual capture time from the authorized read adapter.
- Preserve source-declared mode, source timestamp or null, evaluation window, IANA timezone, and resolution. Do not substitute capsule generation time, Git commit time, local check time, or current time for source semantics.
- Map only actual source candles with close timestamps and finite OHLC values. Preserve source events and sequence only when present. Do not create candles, events, run IDs, strategy IDs, PnL, outcomes, or fill assumptions.
- Enforce the Replay V1 maximum of 5 MiB captured bytes, 10,000 candles, 20,000 events, and 25,000 combined records. Reject oversized, malformed, changed, or provenance-mismatched inputs.
- Candle time is the close. Any source-supplied event-to-candle association must be explicit and valid in the exact half-open interval [close - resolution, close). Never infer an association by nearest timestamp. Replay visibility must not expose future candles, events, or associated future close timestamps.
- Unknown required semantics, a protected/uncleared data class, source state change, digest mismatch, or failed contract validation means stop without partial admission.

## Current restrictions and evidence

- Do not use market_data_smoke or public_data_smoke: their reviewed CLI flow constructs public WebSocket collection and writes new data.
- Do not run the source CLI, recorder, converter, tests, or backtests under this mission.
- Do not inspect the default registry file at docs/research/dataset_registry/DATASET_REGISTRY_V1.json; it resides in an excluded research tree.
- No source data instance was read, no artifact path or digest was established, no source repository was modified, and no production allowlist was changed.
- The existing M020 Futures monitor remains workflow-document-only for its prior approved artifact. Its workflow state does not establish market data, research runtime, freshness, or a replay dataset.
- The source-side Git metadata/index race documented by the existing Futures adapter remains. It was not stress-tested or changed.

## Next bounded mission boundary

The next mission may request one exact candidate artifact path and immutable revision, or authorize static inspection of exact safe recorder/storage/schema code paths after those paths are identified. It must separately state whether a one-time read is authorized. If no exact artifact or safe code paths are named, keep the candidate path and producer interface **UNKNOWN** and stop. This handoff does not authorize RS002, capture, conversion, admission, allowlist changes, source execution, or trading activity.
