# QO-RS001 — Source discovery risk review

## Review scope

This review covers only the QO-RS001 authorization, accepted Observatory evidence, fixed-root identity checks, committed Git path metadata, and the proposed single-artifact admission boundary. It is not a source-code review of either engine, an artifact integrity check, or a finding that any dataset is safe or eligible.

Two independent read-only reviewers examined Observatory contracts and security boundaries. Neither accessed a source repository or edited files. Their findings support the boundary and admission checklist below; the primary agent remains responsible for the final classification.

## Controls applied

| Risk | Control/evidence | Residual status |
|---|---|---|
| Wrong or guessed source root | Compared the exact named roots with accepted QO-M000/QO-M060 evidence; verified Git top-level path, sanitized remote identity, `main`, and accepted immutable HEAD before tree listing. | Verified only for these two repository/revision pairs. OV1 remains `SOURCE_IDENTITY_UNKNOWN`. |
| Reading a protected outcome or dataset | Used committed Git tree path metadata only. No source blobs, working files, task records, schemas, or scripts were opened. Ambiguous/protected trees were not descended. | The skipped tree names were observed, but their contents and whether they contain historical artifacts remain unknown. Path-name matches do not establish safety or eligibility. |
| Boundary expansion to other data stores/worktrees | No drive search, filesystem walk, shadow worktree, external store, untracked file, Polymarket external data workspace, or OV1 root was accessed. | Any data outside the two committed trees remains out of scope and unknown. |
| Filename misclassification | Recorded filename patterns as hypotheses only; report/task/schema/script paths are not treated as data. No schema, source timestamp, mode, or outcome was inferred from a filename. | No candidate artifact could be selected; owner selection is required. |
| Hash or provenance substitution | No source bytes were captured or hashed. Git blob object IDs and commit IDs are recorded only as Git metadata, not as an artifact SHA-256. | `source_sha256` and captured size remain `UNKNOWN`. |
| Timestamp/freshness invention | No source contents or event times were read; Git revision time was not used as a source timestamp. | Timezone, timestamp convention, source time, and freshness remain `UNKNOWN`. |
| Accidental execution or source mutation | No source command other than read-only Git identity/tree metadata was run. No exporter, collector, engine, test, or source write was attempted. | Any future exporter requires a separate owner grant and review. |
| Stale/replaced source during later capture | Proposed future capture is bound to an immutable commit/path and exact captured-byte digest, with before/after identity checks and fail-closed validation. | The existing Futures integration documents a small Git metadata/index race under concurrent changes (`docs/INTEGRATION_MATRIX.md`). Later capture must recheck root/revision and report any change; local checks do not create an atomic filesystem snapshot. |
| Mission history or authority confusion | Confirmed QO-M060 remains `PARTIAL`; QO-M070 remains planned/not authorized. No missionctl or `.harness_runtime` write was performed; the new campaign is not added to the current fixed missionctl registry. | QO-RS001 authority ends at its own closeout. Data capture/admission needs new explicit approval. |

## Reviewer findings

- Contract review confirmed that Replay V1 requires exact project/engine identity, source-declared mode, bounded identifiers, an evaluation window, IANA timezone, nullable source time, actual capture time, fixed path membership, exact captured-byte digest/size, candle-close semantics, ordered source events, and nullable simulation/fill assumptions. Replay admission does not authorize PnL or performance reporting.
- Security review confirmed that metadata discovery grants no content-read authority, protected outcomes and external data stores remain excluded, and no OV1 path may be inferred. It also identified filename and Git metadata race risks addressed above.
- A reviewer noted a report-index documentation discrepancy unrelated to replay discovery. It does not affect this mission's claims and was not reopened or changed.

## Closeout assessment

No high-risk boundary crossing was observed. The path-only discovery is reviewable but insufficient to approve any artifact. The empty replay allowlist and `UNKNOWN` availability remain the safe and truthful state until the owner selects one exact artifact and explicitly approves byte capture.
