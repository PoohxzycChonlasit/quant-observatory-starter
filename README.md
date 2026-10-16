# Quant Observatory — Local Research Workstation

**Status: MONITORING CORE ACCEPTANCE / SOURCE DOCUMENTS VERIFIED / NO VERIFIED RUNTIME FEEDS / REPLAY PARTIAL / NOT DEPLOYED.** 2026-10-16.
Private local-first application for monitoring, analyzing and diagnosing three independent trading research engines. Read-only adapters expose only approved source-document evidence for Futures and Polymarket; OV1 source identity remains UNKNOWN. Runtime, research status, freshness, and trading outcomes remain UNKNOWN where no eligible source supplies them. See [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) and [`docs/INTEGRATION_MATRIX.md`](docs/INTEGRATION_MATRIX.md) for the accepted evidence and limitations.

## Run locally (Windows PowerShell)

1. Use Node.js 20.9 or newer and npm.
2. `cd C:\quant\quant-observatory-starter`
3. `npm install`
4. `npm run dev`
5. Open `http://127.0.0.1:3000`.

The development and production server scripts bind to `127.0.0.1`. This starts only the local Observatory UI. It does not connect to, start, stop, or modify a source engine. Theme and chart color preferences are stored in browser local storage.

## Checks

```powershell
npm test
npm run lint
npm run typecheck
npm run build
py -3 scripts\validate_starter.py
py -3 -m unittest discover -s tests -v
```

## UI foundation scope

- Three-project source overview with fixed-path read-only evidence, project filtering, search, evidence detail, and local display settings.
- Light and dark themes with editable semantic chart colors and reset-to-default behavior.
- Analytics, journal, incidents, diagnostics, mission, reports, and replay workspaces preserve empty, UNKNOWN, PARTIAL, and blocked states instead of inventing data.
- The chart panel remains an empty canvas until an eligible source series is verified; historical replay remains PARTIAL with no approved dataset.
- See [`missions/QO-M070/LOCAL_RUN_GUIDE.md`](missions/QO-M070/LOCAL_RUN_GUIDE.md) for tested local startup and shutdown instructions.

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
- `docs/PROJECT_STATUS.md`: current accepted application and mission state; no invented trading state.
- `campaigns/foundation.json`: dependency-ordered multi-mission campaign (not authorized to execute by itself).
- `missions/QO-Mxxx/{mission.json,MISSION.md,MISSION_REPORT.md}`: mission plans, execution output slots.
- `scripts/missionctl.py`: *local metadata-only* lifecycle helper; it never invokes Codex or runs trading.

## Truthfulness and authority

Source project strategy/risk decisions remain inside their repositories. UI is read-only for research and order/market information. Never claim trading profitability, model improvement or live status based on mock data, assumptions, reports without source checks, or a developer's role name. Multi-agent workers are not inherently domain experts; tests, citations and independent reviews are required.

## What is and is not frozen

Product purpose, owner safety boundaries and design DNA are locked. Implementation choices are documented in mission reports and remain subject to verification. Improvement of bugs, accessibility or performance is allowed within design constraints; commercial expansion, auto-repair, auto-trading and public SaaS are excluded.
