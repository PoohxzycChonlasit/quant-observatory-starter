# QO-FE002 — Owner admission request

## Recommendation

**Do not capture or admit a Futures dataset yet.** No exact historical artifact path, artifact bytes, source SHA-256, or verified offline exporter was established. The current production Replay V1 allowlist stays empty.

## Evidence and current unknowns

- Accepted source mapping: logical project ID adaptive-futures, root C:/w/mainlean, branch main, revision 594f0486e52a74676a0e1b8b7f8a6475697c999b.
- Reviewed code references and exact blob IDs: see SOURCE_PRODUCER_CAPABILITIES.md.
- The persistence architecture document describes a recorder and bounded local conversion, but the implementation was not verified.
- The source CLI has public WebSocket collection smoke paths. Those create new collection sessions and can write under a data root; they are not an offline export interface.
- The dataset registry default is under the excluded research tree. Its contents and any candidate entry were not read.
- Exact candidate path: **UNKNOWN**.
- Candidate data bytes and SHA-256: **UNKNOWN / not captured**.
- Candidate source mode, timestamp meaning/timezone, candle semantics, event schema, and run/strategy identity: **UNKNOWN**.
- Research/outcome eligibility: **UNKNOWN** until the owner identifies a specific non-protected data class and confirms it is eligible.
- Remote slug observation: the Git remote basename differs from the stable logical project ID. The logical ID/root match the Observatory's fixed mapping; the remote URL was not recorded and was not independently reconciled.

## Exact owner action needed

Provide one candidate by naming its exact source-relative path and full immutable revision, and explicitly confirm that this public, non-protected artifact may be reviewed for historical replay research. Include its dataset/registry identifier and source-declared data class if known.

If no artifact can be named, authorize a separate static-review mission that lists the exact safe recorder, storage, and schema source paths to inspect. The FE002 review did not establish the converter path; it must not be guessed from the architecture document or import names.

Any actual dataset read/capture requires its own explicit bounded authorization specifying the exact root, revision, path, data classification, read boundary, and one-time-capture permission. A future production adapter or allowlist change also requires a separate approval after contract verification.

## Acceptance and stop conditions for a future admission mission

Proceed only when the exact candidate has an owner-approved eligibility classification and immutable source identity. Verify the captured bytes and source-declared time/mode semantics; establish Replay V1 IDs, timezone, resolution, candle close semantics, and actual event behavior; then pass independent bounded contract validation for digest, path, schema, timestamps, OHLC ordering, event sequence/associations, and byte/record limits.

Stop without partial admission if the candidate is missing, protected, mutable, oversized, changed, malformed, or semantically incomplete. Keep unknown fields unknown. Do not fabricate identifiers, events, candles, timestamps, performance, or fill assumptions. Do not run the source producer or access outcome data to make the candidate pass.
