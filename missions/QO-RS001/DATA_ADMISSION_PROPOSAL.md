# QO-RS001 — Data admission proposal

## Decision

Use the contract fallback: propose one bounded, read-only Futures export for a future owner-approved mission. This is a proposal only. QO-RS001 did not select an existing artifact, read or capture bytes, add an adapter, modify source code, or change `APPROVED_REPLAY_SOURCE_PATHS`.

Futures is the proposed project because its repository identity is already bound as `adaptive-futures`, and Replay V1 has a fixed Futures project/engine mapping. This choice does **not** assert that a suitable Futures dataset exists. The possible data-bearing trees were not inspected, and no current artifact is approved.

## Smallest proposed source artifact

One source-owned immutable file at one owner-selected relative path and commit, containing source records sufficient to construct one `qo.replay-dataset.v1` dataset for one bounded evaluation window. The raw source file does **not** contain its own future capture timestamp or full-byte digest. An approved adapter would capture the exact raw bytes, compute their SHA-256 and byte length, parse the source records, then construct the Replay V1 envelope in memory or as an Observatory-owned derived object. The envelope's `source_artifact` would refer to the raw source file and the digest of those captured bytes; `ingested_at_utc` would be set to the actual capture time. The preferred surface is an already committed source artifact. If none exists, creating an export in the source repository would require separate fresh authorization for that source-side write; QO-RS001 does not authorize an exporter, collector, or source modification.

The parsed records and derived envelope must satisfy the existing contract without inferred values:

- `project_id`: `futures`; `engine_id`: `adaptive-multi-regime-crypto-futures`; `source_artifact.repository_id`: `adaptive-futures`.
- Source-declared run, strategy, strategy version, dataset identity, and `source_mode`. Do not infer `BACKTEST`, `REPLAY`, or another mode from a filename.
- One owner-approved evaluation window, a source-declared IANA timezone, a supported resolution, and source records with canonical UTC timestamps. Candle `time_utc` is the candle **close** time. Events use actual source timestamps and stable source IDs/sequences; an association must fit the contract's `[close - resolution, close)` interval.
- A source timestamp may be `null` only when absent from the source. It must not be replaced with Git commit time, observation time, or capture time. `ingested_at_utc` is generated only by an approved adapter at the actual byte-capture time.
- Simulation configuration and fill assumptions are source-declared. Unknown values remain `null`; they are never reconstructed or guessed. No PnL or performance metrics are added by this contract.
- Source provenance names the repository ID, full immutable Git revision, exact safe relative path, and SHA-256 of the exact captured bytes. Maximum captured source size is 5 MiB; the contract caps records at 10,000 candles, 20,000 events, and 25,000 total. The dataset may contain candles with no events, but it cannot be empty of both.

If the source cannot provide an actual mode, identity, timezone, window, ordering, or other required field, the artifact stays unadmitted and the corresponding field stays `UNKNOWN`; do not synthesize a replacement value.

## Exact owner-approval sequence

### 1. Before any content capture

The owner must designate and approve **one exact artifact** by providing:

1. Project and accepted repository ID (`adaptive-futures` for the proposal above).
2. Verified repository identity and immutable 40-character revision SHA.
3. One exact repository-relative path.
4. Explicit authorization to capture only that path's bytes, with a 5 MiB cap, to compute/verify its SHA-256 and validate the schema. If the owner has an expected SHA-256, include it; otherwise the captured SHA remains unverified until the authorized capture completes.
5. Confirmation that the selected artifact is not a protected outcome, credential-bearing file, wallet/private key, or external data-store path.
6. The source-declared mode, timezone, timestamp convention, evaluation window, resolution, and simulation/fill assumptions where known. Unknown source facts must be identified as unknown.

If no existing path can be designated, the owner must separately authorize the source project to produce a single read-only export, including its output path and any source-side change required. No such export is authorized by this proposal.

### 2. After authorized capture, before admission

Return the exact captured-byte SHA-256 and byte length, parsed schema, source timestamps/timezone/mode, immutable revision/path, and validation result for owner review. The production allowlist is currently empty, and the production validator checks path membership first. Therefore a production validation attempt before admission is expected to return `REPLAY_SOURCE_PATH_NOT_ALLOWLISTED`; it must not be described as a schema-validation pass. If the future capture mission needs to exercise the full validator before production admission, it must explicitly authorize a bounded, nonproduction test binding for that one captured artifact. Otherwise report the expected allowlist rejection and review the structural checks separately. A separate explicit approval is required before adding that one path to the Observatory's fixed production allowlist or implementing/activating an adapter. The approval cannot extend to sibling files, other revisions, other projects, collection, or source execution.

## Proposed adapter boundary for a later mission

If separately approved, the adapter should read only the exact fixed path at the approved commit; bind the resulting envelope to the approved repository ID, revision, path, captured raw-byte SHA-256, and byte length; validate through the existing Replay V1 validator; and fail closed on any identity, revision, path, digest, size, schema, ordering, or time mismatch. It must not search for alternate files, read the worktree, follow symlinks/submodules, write to the source, execute source code, collect market data, calculate PnL, or promote a trading mode. The production allowlist remains unchanged until the separate admission approval.

## Estimate and stop conditions

- Existing immutable artifact matching the contract: estimated **low-to-medium** Observatory effort after the owner supplies a path and approves capture; this estimate is not a runtime measurement.
- Missing source export, mismatched data shape, unresolved provenance/time semantics, protected classification, or size beyond contract limits: stop and keep the replay state `UNKNOWN`. Any source-side export or contract change needs a separate owner-approved mission.

This proposal leaves QO-M060 `PARTIAL`, QO-M070 unauthorized, and all three project replay states `UNKNOWN`.
