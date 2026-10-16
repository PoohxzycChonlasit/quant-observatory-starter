# Mission Center contract v2

## Fixed read surface

The read-only adapter uses fixed repository-relative paths only:

- `campaigns/diagnostics.json`, `campaigns/foundation.json`, `campaigns/replay-research.json`, `campaigns/core-acceptance.json`, and `campaigns/full-web-completion.json`.
- `missions/QO-M000/mission.json` through `missions/QO-M070/mission.json`, plus `missions/QO-FW001/mission.json`.
- `.harness_runtime/mission_state.json` is optional; absence remains `UNKNOWN`.
- The fixed report index supplies QO-FW001's report-declared status and its separate digest-bound report link.

Paths are not request parameters. Reads are bounded, reject symlinks/path escapes and invalid UTF-8/JSON, capture SHA-256, and compare file metadata around the read. Ordinary local file checks cannot atomically exclude a hostile concurrent replacement of a parent path.

`GET /api/mission-center` is dynamic and no-store. It has no write method, does not accept a campaign/mission/path selector, and returns sanitized errors.

## Campaign and authorization meaning

- Campaign manifests are policy declarations; `owner_authorized: false` does not grant permission. The QO-FW001 manifest keeps its authorization receipt null and all trading/source/deployment capabilities disabled.
- The fixed QO-FW001 mission record cites the current owner task attachment. The API labels this `INSTRUCTION_ATTACHED`; it is not an asserted missionctl receipt and has no recorded authorization timestamp.
- QO-FW001's lifecycle state comes only from its fixed mission report's declared status, with `state_source: MISSION_REPORT_DECLARATION`. This does not imply live agent execution. Tracker start/finish/checkpoint timestamps remain null.
- QO-M000–QO-M070 continue to use missionctl metadata. Existing mission records, authorization identities, the historical foundation runtime identity, and QO-M060 `PARTIAL` are preserved.
- The selected legacy tracker campaign may remain Replay Research or Core Acceptance when the local missionctl runtime contains its explicit authorization. A missing runtime does not infer a receipt; it selects the fixed Full Web policy view while keeping `owner_authorized: false`.

## State and evidence meaning

- Mission status, authorization evidence, dependency names, timestamps, metadata hashes, and checkpoint hashes are local management metadata. None proves that a Codex agent or engine process is active.
- Missing runtime state is `UNKNOWN`; missing mission records use their declared default. Invalid or changed bytes fail closed.
- A report `PASS`/`PARTIAL`/`BLOCKED`/`FAIL` is a document claim. Its SHA-256 identifies the indexed bytes; it does not independently prove the claims.
- Tokens, costs, CPU, RAM, active agents, engine readiness, and live mission execution remain `UNKNOWN` without approved instrumentation.
