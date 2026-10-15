# Mission Center contract v1

## Fixed read surface

The local read-only adapter uses only these repository-relative paths:

- `campaigns/diagnostics.json`
- `campaigns/foundation.json`
- `campaigns/replay-research.json`
- `.harness_runtime/mission_state.json` (optional; absence is `UNKNOWN`)
- `missions/QO-M000/mission.json` through `missions/QO-M060/mission.json` for the fixed seven-mission history shown by the UI
- The separately fixed report registry for mission report metadata and SHA-bound downloads

Paths are not accepted from request parameters. Reads are bounded, reject symlinks/escapes and invalid UTF-8/JSON, capture SHA-256 over the bytes read, and compare file metadata around the read. A hostile concurrent replacement of a parent path cannot be excluded atomically by ordinary local filesystem checks.

`GET /api/mission-center` is dynamic and returns `Cache-Control: no-store`. It has no write method, does not accept a mission/campaign/path selector, and returns sanitized error codes on failure.

## Campaign and authorization meaning

- `campaigns/diagnostics.json` is a fixed policy declaration for exactly `QO-M050`, with `owner_authorized: false` and prohibited capabilities disabled. Its presence does not grant authorization.
- `campaigns/replay-research.json` is a fixed policy declaration for exactly `QO-M060`, with `owner_authorized: false` and prohibited capabilities disabled. Its presence does not grant authorization.
- Owner authorization is shown only when an explicit local receipt record exists for the mission. The Observatory reports that a receipt was recorded; it does not authenticate the person who supplied it or expose the receipt body in the API.
- The shared runtime file retains `campaign_id: QO-FOUNDATION-001` as its historical root identity. Old mission records without an explicit per-record campaign label keep their historical status, but their campaign identity is `UNKNOWN` in the Mission Center rather than being backfilled by inference.
- The Diagnostics and Replay Research selectors in `missionctl` are explicit and backward-compatible. They preserve prior shared history and fail closed if their exact mission lists expand or prohibited capability flags change.
- The current campaign view reports Replay Research / QO-M060, while its manifest remains policy metadata. The M050 receipt is historical; the separately recorded M060 receipt is not exposed. QO-M070 is rendered `OUT_OF_SCOPE` for the current M060-only scope.

## State and evidence meaning

- Mission status, authorization receipt presence, dependency names, start/finish/checkpoint timestamps, metadata hashes, and checkpoint record hashes are local management metadata. They do not prove a live Codex agent or engine process exists.
- Missing runtime state is `UNKNOWN`; missing mission records use the declared initial state and label it as a default. Invalid or changed bytes fail closed rather than being represented as valid status.
- Mission report links resolve through the fixed local report index. A report's declared `PASS`/`PARTIAL`/`BLOCKED`/`FAIL` is a document claim. The displayed file SHA-256 proves which bytes were indexed, not that the report's claims are independently true.
- Tokens, costs, CPU, RAM, active agents, external runtime, trading runtime, source-engine readiness, and live mission execution remain `UNKNOWN` because no approved instrumentation supplies them.
