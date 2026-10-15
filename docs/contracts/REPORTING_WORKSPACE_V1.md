# Analytics, journal, and report workspace contract v1

## Analytics

- `qo.analytics-workspace.v1` represents current data eligibility, not engine performance.
- Until a source supplies a validated run/metric record, workspace status stays `UNKNOWN`; `metrics`, `series`, and cross-project `comparisons` are empty arrays.
- A verified governance document or schema contract is not a metric source. No zero PnL, return, drawdown, win rate, sample count, or synthetic series is produced.
- Project source status from the Global Monitor remains separate from analytics eligibility.

## Trade Journal

- `qo.journal-workspace.v1` has `record_state: EMPTY` and `rows: []` until eligible source event instances are approved and ingested.
- `EMPTY` describes the Observatory's journal records only. It does not claim that an engine had no trades or events.
- A source schema defines a possible record shape; it is not a trade/event instance.

## Local report index

- `qo.report-index.v1` reads exactly these local Observatory files: `missions/QO-M000/MISSION_REPORT.md`, `missions/QO-M010/MISSION_REPORT.md`, `missions/QO-M020/MISSION_REPORT.md`, `missions/QO-M030/MISSION_REPORT.md`, `missions/QO-M040/MISSION_REPORT.md`, `missions/QO-M050/MISSION_REPORT.md`, `docs/PROJECT_STATUS.md`, and `docs/INTEGRATION_MATRIX.md`.
- The API accepts report IDs from this fixed list. It never accepts a caller-selected path. The download hook returns Markdown bytes for one allowlisted ID only and requires the SHA-256 shown by the selected index record.
- The adapter rejects symlinks/path escapes, empty or oversized files, invalid UTF-8, malformed mission status, and files that change while being captured. SHA-256 is computed over the exact captured bytes. The index returns only metadata, not raw report contents.
- `source_validation_status: VERIFIED` means the fixed local path and captured file bytes passed the file checks. `declared_status` is parsed from the mission report and describes what that document claims; it is not independent proof that the report's claims are true.
- `checked_at_utc` is the Observatory's local file-check time. `source_timestamp_utc` is `null`; a file check time is not a source event or report verification time.
- Missing files are `UNKNOWN`; unsafe or malformed files are `BLOCKED`; unexpected read failures are `ERROR`. The UI keeps those states distinct from the mission report's declared status.
- M040 and M050 are explicit mission entries in the fixed registry. Their declared status is parsed from the Markdown report and remains a document claim separate from byte-integrity validation.
- Download re-captures the allowlisted file and compares its digest with the caller's indexed digest. A changed file returns `409 REPORT_CHANGED`; this prevents a stale inspector from labeling a different file as the indexed bytes.
- The adapter checks fixed paths, symlinks, canonical paths, file size, and file metadata before and after capture. These checks detect ordinary changes; a hostile concurrent replacement of a path ancestor is not atomically excluded on the local filesystem.

## API

- `GET /api/reporting-workspace` returns the validated report index with `Cache-Control: no-store`.
- `GET /api/reporting-workspace?download=<fixed-report-id>&sha256=<indexed-sha256>` returns the matching Markdown file with `Content-Disposition: attachment`, a digest ETag, and `X-Content-Type-Options: nosniff`. A missing/invalid digest is rejected; a stale digest receives `409`.
- Other HTTP methods are unsupported. Query parameters cannot select a filesystem path or source repository.

This contract does not authorize reading original trading repositories, runtime feeds, market data, orders, fills, credentials, protected outcomes, or restricted datasets. Analytics and journal stay empty/unknown until a separate approved source contract makes eligible data available.
