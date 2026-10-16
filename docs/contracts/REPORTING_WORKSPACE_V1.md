# Analytics, journal, and report workspace contract v1

## Analytics

- `qo.analytics-workspace.v1` represents current data eligibility, not engine performance.
- Until a source supplies a validated run/metric record, workspace status stays `UNKNOWN`; engine metrics, run series, and cross-project comparisons remain empty.
- A verified governance document or schema contract is not a metric source. No zero PnL, return, drawdown, win rate, sample count, or synthetic series is produced.
- Public candle calculations are shown in Market Data and in a separate market-only block on the Analytics page. They are never combined with engine metrics; the engine run-series status and return, drawdown, and win-rate fields remain `UNKNOWN` until eligible engine evidence exists.

## Trade Journal

- `qo.journal-workspace.v1` has `record_state: EMPTY` and `rows: []` until eligible source event instances are approved and ingested.
- `EMPTY` describes Observatory journal records only; it does not claim an engine had no trades or events.
- A source schema defines a possible record shape; it is not an event instance.

## Fixed local report index

- `qo.report-index.v1` reads a fixed list of 31 Observatory-local Markdown documents: mission reports for QO-M000–QO-M070 and QO-FW001; the QO-AC001 Mission 4, Mission 5 and Mission 6 reports; the QO-AC001 campaign plan, progress, feature and source-authorization matrices, data catalog, market analytics and research-lab reports, and engine-evidence integration request; the Local Journal Notes v1 and Research Lab Backup v1 contracts; five QO-M070 acceptance documents; two QO-M060 replay documents; and `docs/PROJECT_STATUS.md` plus `docs/INTEGRATION_MATRIX.md`.
- Each record's ID, category, title, and relative path come from the compiled allowlist. Requests never select a filesystem path or source repository.
- The adapter rejects symlinks/path escapes, empty or oversized files, invalid UTF-8, malformed mission status, and files that change while captured. The SHA-256 covers the exact captured bytes. The index returns metadata, not document contents.
- `source_validation_status: VERIFIED` means the fixed local path and captured bytes passed file checks. `declared_status` is parsed from the report and is a document claim, not independent proof of its contents.
- `checked_at_utc` is the Observatory's local file-check time. `source_timestamp_utc` remains null; file check time is not a report source or verification time.
- Missing files are `UNKNOWN`; unsafe or malformed files are `BLOCKED`; unexpected read failures are `ERROR`. The UI keeps these states separate from a report's declared status.
- The global project selector does not filter these files: no fixed report record has verified per-engine ownership. The Reports workspace instead filters by document category and file availability.
- The current mission record QO-FW001 is included in this local index. Its report status is shown as a report declaration, separately from missionctl runtime or receipt metadata.

## API

- `GET /api/reporting-workspace` returns the validated metadata index with `Cache-Control: no-store`.
- `GET /api/reporting-workspace?preview=<fixed-id>&sha256=<indexed-sha256>` returns the matching captured Markdown as `text/plain; charset=utf-8`, with `nosniff` and no-store headers. The UI renders it as escaped text in a `<pre>` block.
- `GET /api/reporting-workspace?download=<fixed-id>&sha256=<indexed-sha256>` returns a Markdown attachment and digest ETag. Both preview and download re-read the fixed allowlisted ID and compare its bytes to the displayed SHA-256. A changed file returns `409 REPORT_CHANGED`.
- Missing or malformed digests are rejected. Other HTTP methods are unsupported. Query parameters cannot choose a path.

This contract does not authorize reading original trading repositories, runtime feeds, engine outcomes, orders, fills, credentials, protected outcomes, or restricted datasets. Engine analytics and journal remain empty/unknown until a separate approved source contract supplies eligible records.
