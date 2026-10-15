# Security and owner control gates

Owner approval required for: live orders or live-trading enablement; paper campaign promotion; accessing wallet/private keys/credentials; protected outcome/datasets; altering research/risk contracts in source projects; irreversible filesystem/Git operations; push/merge, publication, billing; external API paid actions; deployment outside localhost; public SaaS activation.

Default deny:
- No order placement/cancel endpoint, broker/wallet auth, credential scanner, trade execution SDK, automated repairs, or data collector starts in this starter.
- No reading original repos until source locations and per-project permissions have been checked during QO-M000.
- No secrets or personal information in mission reports, logs, screenshots, ZIP or git history.
- No treating `approval_policy=never` as extra permission. Stop when new authority is required.
- No replaying consumed one-shot approvals after error/restart.

Allowed locally on new starter: edit docs/config/scripts, run standard-library tests, inspect approved image hash, initialize Git, generate ZIP, and follow owner-approved Observatory-only implementation mission scope. Original engines stay untouched.

For user-supplied strategy files in later public product: code execution requires an independently reviewed sandbox; not included.

Security readiness must be evidenced by code review, dependency audits, secret checks, integration tests and owner authorization. A role designation or checkmark alone does not constitute security proof.
