# Quant Observatory — Starter Repository v2.0

**Status: STARTER_READY / NOT_CONNECTED / NOT_DEPLOYED.** 2026-10-16.
Private local-first application for monitoring, analyzing and diagnosing three independent trading research engines. This starter is a real Git-ready source tree with an executable local **mission-control CLI**, validated design reference, agent roles and contracts; it is **not** a functioning Next.js trading dashboard yet. All engine connections are UNKNOWN until QO-M000.

## Quick start (Windows PowerShell)

1. Extract ZIP under e.g. `C:\quant\quant-observatory`, with all files preserved.
2. `cd C:\quant\quant-observatory`
3. If extracted from ZIP, run `git init` and review `git status` before committing. A pre-initialized local Git repo is also supplied as the folder artifact; ZIP deliberately omits `.git` metadata for portability.
4. `py -3 scripts\validate_starter.py`
5. `py -3 -m unittest discover -s tests -v`
6. `py -3 scripts\missionctl.py status`
7. `py -3 scripts\missionctl.py next`
8. Start Codex at this repository root and use `docs/handoffs/BOOTSTRAP_PROMPT.md` after reviewing the pending campaign permission. **Do not launch any mission automatically.**

The starter needs only Python 3.11+ for validation/mission-control; no Node or market credentials. Next.js scaffold installation belongs to QO-M010 after QO-M000. Local-only; no cloud service, scheduler, agent daemon or trading runtime is started.

## Navigation — read narrowly

- `AGENTS.md`: durable agent boundaries and where to look; small by design.
- `docs/PROJECT_CHARTER.md`: product scope and 3 flagship projects.
- `docs/DESIGN_LOCK.md`: frozen visual rules; approved image at `design/reference/APPROVED_UI_REFERENCE.png`.
- `docs/ARCHITECTURE.md`: suggested read-model architecture (unverified integrations).
- `docs/ROADMAP.md`: QO-M000 to M070.
- `docs/HARNESS.md`: controlled campaign loops, checkpoint/resume, budgets, stop rules.
- `docs/AGENT_ROLES.md`: specialization and evidence standards.
- `docs/CONTEXT_PROTOCOL.md`: token-efficient retrieval and session continuity.
- `docs/SECURITY_GATES.md`: mandatory restrictions.
- `docs/FRONTEND_SPEC.md`: task-first UI, Thai/English, charts and interactions.
- `docs/QUALITY_GATES.md`: engineering/UX acceptance.
- `docs/research/SOURCES_2026-10-16.md`: references and claims with qualifiers.
- `docs/INTEGRATION_MATRIX.md`: verified/unverified interfaces (currently UNKNOWN).
- `docs/PROJECT_STATUS.md`: current accepted starter state; no invented trading state.
- `campaigns/foundation.json`: dependency-ordered multi-mission campaign (not authorized to execute by itself).
- `missions/QO-Mxxx/{mission.json,MISSION.md,MISSION_REPORT.md}`: mission plans, execution output slots.
- `scripts/missionctl.py`: *local metadata-only* lifecycle helper; it never invokes Codex or runs trading.

## Truthfulness and authority

Source project strategy/risk decisions remain inside their repositories. UI is read-only for research and order/market information. Never claim trading profitability, model improvement or live status based on mock data, assumptions, reports without source checks, or a developer's role name. Multi-agent workers are not inherently domain experts; tests, citations and independent reviews are required.

## What is and is not frozen

Product purpose, owner safety boundaries and design DNA are locked; implementation details are proposals until tested. Improvement of bugs, accessibility or performance is allowed within design constraints; commercial expansion, auto-repair, auto-trading and public SaaS are excluded. The specification is designed for **small documented amendments**, not promises of zero updates forever.
