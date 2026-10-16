# Harness contract v2.0 — long-running but bounded agent work

## Why and what is running today
Harness = guidance + tools + state + guardrails + verification + handoffs around the agent loop. It is **not** the model itself. This starter ships a deterministic mission-state CLI, reports and contracts. **It does NOT ship a 24/7 agent orchestrator, token meter, OS supervisor or autonomous background runner.** Any such claims require an implemented and tested runtime in a later mission.

## Campaign / mission / task separation
- **Campaign**: owner-approved objective set; allowed directories, budget ceiling, listed missions, explicit stop conditions. Example `campaigns/foundation.json` is PLANNED, not authorization.
- **Mission**: reviewable, reversible delivery unit with acceptance and verifier. A mission may include several small steps; do not ask owner about ordinary implementation choices.
- **Work packet**: independently delegated, read-heavy or isolated bounded unit. One main writer coordinates; subagents return findings, not approvals.
- **Checkpoint**: durable state describing done/not done, tests, SHA, budget usage, blockers, pending actions; persist before compaction and before ending session.

## Explicit campaign identity in missionctl

- The default selector remains `QO-FOUNDATION-001` and its existing shared `.harness_runtime/mission_state.json` history retains that root campaign identity.
- A caller may explicitly select a fixed campaign with `--campaign-id`. `QO-DIAGNOSTICS-001` maps only to `campaigns/diagnostics.json` and QO-M050; `QO-REPLAY-RESEARCH-001` maps only to `campaigns/replay-research.json` and QO-M060; `QO-CORE-ACCEPTANCE-001` maps only to `campaigns/core-acceptance.json` and QO-M070. Each keeps prohibited capability flags false and heavy concurrency at one. Core Acceptance explicitly denies replay data access.
- Each manifest's `owner_authorized: false` is policy metadata, not a receipt. M050 and M060 receipts are recorded as separate asserted metadata for their respective campaigns. The CLI does not authenticate receipt identity or launch agents.
- Existing mission records without per-record campaign identity remain in shared history; their historical campaign is not rewritten. Consumers report missing campaign identity as `UNKNOWN` rather than inferring it from a later campaign selection.
- The M050 receipt or completion did not authorize QO-M060; M060 required its own fresh receipt. The QO-M060 receipt authorizes only that mission and does not authorize, prepare, or start QO-M070 or later missions. QO-M070 requires a separate QO-CORE-ACCEPTANCE-001 receipt and remains prohibited from replay data access.

## Outer loop (policy, NOT an automatically installed daemon)
`PREFLIGHT → SELECT_READY → EXECUTE_BOUNDED → VERIFY → CHECKPOINT → NEXT_OR_STOP`
1. PREFLIGHT: check source repo, branch/HEAD/dirty state, mission authorization, owner-only gates, data permissions, time/token/CPU/RAM limits, prior one-shot receipts; stop if ambiguous.
2. SELECT_READY: topologically select unblocked mission whose dependencies are evidenced PASS; prefer completing a small vertical slice.
3. EXECUTE_BOUNDED: a coordinator uses selective Sol 6.1 Low explorer/reviewer subagents; one writer does code changes; no recursive swarms or uncontrolled process spawns.
4. VERIFY: unit/static/integration/browser checks relevant to changed files; cite actual commands and files. Independent reviewer examines critical changes.
5. CHECKPOINT: record mission state atomically; write `.md` report, source SHAs and evidence. If context grows, resume from pointers, not entire transcripts.
6. NEXT_OR_STOP: continue automatically **only within a future explicitly owner-authorized campaign**. Stop on risk gates, budget exhaustion, absence of trusted evidence, irrecoverable failures or STOP request. No hidden auto-promotion.

## Recovery rules
- On transient failures: retry with fixed budget only if action is safe and repeatable; include idempotency receipts. Never retry one-time owner authorization or expensive/irreversible actions silently.
- On repeated failure: classify `DATA / STRATEGY / EXECUTION / RISK / RUNTIME / SCIENCE / UX / SECURITY`; ask independent diagnosis; choose a smaller safe test, or checkpoint BLOCKED.
- If session restarts: read `docs/PROJECT_STATUS.md`, active campaign, mission state and its last report; reconcile Git then continue only under still-valid authority.
- On conflict or stale report: compare current source evidence and show the conflict; do not invent closure.

## Budgets and limits
- Default local workstation: `MAX_HEAVY_CONCURRENCY=1`, at most 2 concurrent read-only subagents **when model/client supports it**, one shared-file writer.
- The campaign describes a per-mission timebox, tool-call/time/token budget proposal. Exact measured usage is UNKNOWN until harness instrumentation is available. Do not label estimates as measured.
- Prefer event-driven/waiting for long tests over repeated polling; save bounded output/log tails; don't load all files on each turn.
- Avoid local 24/7 unattended orchestration until a separate reviewed/approved runner and safe stop are implemented.

## Mission states (management truth)
`PLANNED → READY → RUNNING → VERIFYING → PASS | PARTIAL | BLOCKED | FAIL | CANCELLED`
- PASS requires acceptance evidence and recorded verification, not just a good-looking output. PARTIAL does not unblock dependent PASS-only missions.
- State timestamps and CLI are metadata only, not proof of external changes. Use exact file references and SHA.
- Mission control actions are local writes within this new starter only. They do **not** execute agents or alter external repos.

## Roles and permissions
Role prompts are in `.codex/agents`; mapping in `docs/AGENT_ROLES.md`. Default desired routing: owner-selected **Luna 6 primary coordinator/writer**; **Sol 6.1 Low read-heavy specialists**, subject to installed Codex capabilities. Check `docs/CODEX_CONFIGURATION.md` before changing any machine-level config. Permission modes apply to the parent and propagate to subagents.

## Required report
`missions/<ID>/MISSION_REPORT.md`: mission objective, exact branch/HEAD, files touched, baseline, verified claims, tests/results, budgets/usage or UNKNOWN, objections, status, next bounded action. Do not substitute generated summary prose for executable tests/evidence.
