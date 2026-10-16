# QO-M070 Security and Reliability Review

**Assessment: no proven critical security defect found.** This review covers the Observatory boundary and current local integration behavior; it does not authorize or claim a source-engine audit.

## Reviewed controls

- Fixed project and artifact allowlists; committed Git blobs for Polymarket; bounded reads and explicit provenance checks; status validation that keeps `UNKNOWN`, `BLOCKED`, `STALE`, and `ERROR` distinct.
- Futures adapter behavior retained. Global Monitor now starts the Futures and Polymarket read-only adapters concurrently, but preserves stable output order and per-adapter failure conversion.
- Report downloads accept fixed report IDs and a captured SHA-256, serve the captured bytes, and use attachment, `nosniff`, and `no-store` headers. The production smoke accepted the correct digest and rejected a changed digest with HTTP 409.
- Mission Center and `missionctl` accept a fixed core campaign containing only QO-M070. Budget metadata is validated; replay access, orders, source edits, protected data, paper promotion, and public deployment remain false. Receipt text is separately stored local metadata, not authentication or proof of agent execution.
- Incident acknowledgment is bounded browser-local metadata and does not modify the source condition. Input and timestamp validation are covered by tests.

## Disposable fixture coverage

The JavaScript suites exercise missing, malformed, oversized, untracked, and changed source/report documents; committed-vs-working Git blob changes; digest mismatch and report path restrictions; changed or expanded mission manifests; malformed mission state; and unsafe replay/campaign policies. Python harness tests reject expanded M070 scope, replay access, changed subagent/time budgets, and a disabled owner-gate stop. Fixtures are temporary; no source trading repository was mutated.

## Residual risks

1. **Futures Git metadata/index race:** a concurrent local writer could change index/filter-related metadata between separate Git reads. This was previously disclosed by M020. No exploit was observed and no risky source mutation was attempted.
2. **Local parent-path replacement race:** report and mission adapters check path and file identity before/after reads, but cannot atomically prevent a hostile concurrent replacement of a parent directory. Closing this fully requires a stronger handle-based filesystem boundary.
3. **Local trust boundary:** a local user with write access can alter mission metadata or local Observatory documents. SHA binding detects changed report bytes at download time; it does not authenticate the machine owner.

No source engine, collector, order path, wallet, credential, protected outcome, or external notification service was accessed or activated. Residual races are conditional local risks and are not represented as live trading or source health.
