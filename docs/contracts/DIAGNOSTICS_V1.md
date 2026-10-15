# Diagnostics and incident workspace contract v1

## Inputs and incident rules

- The Incident Center consumes only a validated `qo.global-monitor.v1` response, a validated `qo.report-index.v1` response, and the validated local mission snapshot when available.
- A Global Monitor observation creates a project incident only for `source_validation_status: BLOCKED` or `ERROR`, or for `status: STALE` when the validated record includes a genuine source timestamp. The Observatory check time is recorded separately from the source timestamp.
- A report-index incident is created only for local report-file integrity/read `BLOCKED` or `ERROR`. A mission report's declared `PASS`, `PARTIAL`, `BLOCKED`, or `FAIL` value is a document claim; it is not converted into an engine incident.
- A failed Observatory API read may create an Observatory-local `ERROR` record with the time the UI observed the request failure. That time is not a source event time. Per-project, report, or mission state stays `UNKNOWN` unless a validated response supplies it.
- `UNKNOWN`, absent evidence, and absent source timestamps do not create incidents. Missing timestamps do not imply `STALE`; no incident history is inferred from a current snapshot.

## Identity, alert rules, and acknowledgments

- Each current incident has a deterministic UI identity derived from its rule, condition, project/source identity, and available evidence identity. Observation time is excluded so the same condition can be deduplicated across refreshes. Evidence SHA-256 values remain the integrity references; the incident ID is not a cryptographic integrity proof.
- Alerts are local views over current incidents. They expose severity, source, project, detection time, reason code, evidence, and condition. They do not execute actions or send notifications.
- Acknowledgments are optional browser-local metadata stored under a versioned localStorage key. The store accepts bounded, well-formed incident IDs and UTC timestamps, caps records, and handles unavailable storage. An acknowledgment does not change, clear, or resolve the observed condition and is not shared with source projects.
- First and last historical occurrence times remain `UNKNOWN` because the Observatory does not persist an incident event stream.

## Diagnostic interpretation and export

- The inspector separates observed fact, supported interpretation, possible cause, recommended investigation, and unverified hypothesis. A cause or fix remains `UNKNOWN` unless directly established by the approved observation.
- A downloaded Markdown diagnostic snapshot has an Observatory generation time. It preserves source check/event timestamps and mission metadata timestamps as separate fields and labels absent data `UNKNOWN`.
- A generated report is a point-in-time derived view, not canonical project truth, an independent verification of mission claims, or a new source observation.
- No runtime telemetry, agent activity, tokens, costs, CPU/RAM, orders, fills, market events, trading outcomes, or historical incident times are created by this contract.

## UI behavior

- Incident and alert counts remain unknown while inputs are loading. Read errors are explicit and retryable; an empty incident list does not claim that an engine is healthy.
- Filtering does not change source observations. All state labels remain textual and are not conveyed by color alone.
- No external notification service, collector, strategy repair, or trading action is connected.
