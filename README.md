# Quant Observatory — Local Research Workstation

**Current checkpoint:** Local, read-only research workstation. Source-document and partial replay checks do not establish verified live feeds, system integration, or deployment.

**Status: MONITORING CORE ACCEPTANCE / SOURCE DOCUMENTS VERIFIED / NO VERIFIED RUNTIME FEEDS / REPLAY PARTIAL / NOT DEPLOYED.** 2026-10-16.
Private local-first application for monitoring, analyzing and diagnosing three independent trading research engines. Read-only adapters expose only approved source-document evidence for Futures and Polymarket; OV1 source identity remains UNKNOWN. Runtime, research status, freshness, and trading outcomes remain UNKNOWN where no eligible source supplies them. See [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) and [`docs/INTEGRATION_MATRIX.md`](docs/INTEGRATION_MATRIX.md) for the accepted evidence and limitations.

## Run locally (Windows PowerShell)

1. Use Node.js 20.9 or newer and npm.
2. `cd C:\quant\quant-observatory-starter`
3. `npm install`
4. For development, run `npm run dev`; it uses the isolated development output folder and defaults to `http://127.0.0.1:3003`.
5. For the verified production candidate, run `npm run qo:serve`. It builds into `.next-qo-full-web`, writes a source/build manifest, then serves in the foreground at `http://127.0.0.1:3003`. Press Ctrl+C in that terminal to stop it.

The local runner binds only to `127.0.0.1`, uses an exclusive `.qo-runtime` lock, and refuses an occupied port or existing lock without stopping another process. Choose a different port in the 3000–3999 range with `npm run qo:serve -- --port 3004`. The runner keeps build identity tied to the generated manifest; other launch methods display `BUILD IDENTITY UNKNOWN`. It starts only the Observatory UI and does not start, stop, or modify a source engine.

## Workspaces

- **Overview** shows Futures, Polymarket, and OV1 source evidence. Workflow, research, source freshness, and runtime are separate; missing information stays `UNKNOWN`.
- **Trading Terminal** reuses the verified historical public candle archive. It has no live feed, order entry, fills, or engine activity.
- **Replay & Backtest** remains empty and disabled for strategy/engine replay because no approved dataset is available. Its Market Data link is explicitly market-only.
- **Analytics** keeps engine performance metrics `UNKNOWN`; public market calculations remain in Market Data and are not added to engine PnL.
- **Journal** remains empty until an eligible source event is available. This does not imply no engine trades occurred.
- **Incidents** filters observed conditions by severity, source, project, and local acknowledgment. Acknowledgment does not resolve source state.
- **AI Missions** shows fixed local mission/report metadata; it does not launch agents or prove a live task is running.
- **Reports** previews only fixed Observatory documents after rechecking the displayed SHA-256. Download uses the same ID-plus-digest binding.
- **Market Data** is a separate historical BTCUSDT archive with UTC source timestamps and causal chart/replay calculations.
- **Settings** stores theme, chart colors, density, and display timezone in this browser. A non-runner or unverified process shows build identity as `UNKNOWN`.

Navigation uses `?workspace=<fixed-name>&project=<fixed-project>&q=<search>` and supports browser back/forward. The project filter is not applied to Observatory-local report files because those records have no verified per-engine ownership.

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
- Light and dark themes with editable semantic chart colors, density/timezone choices, and reset-to-default behavior.
- Analytics, journal, incidents, diagnostics, mission, reports, and replay workspaces preserve empty, UNKNOWN, PARTIAL, and blocked states instead of inventing data.
- The chart panel remains an empty canvas until an eligible source series is verified; historical replay remains PARTIAL with no approved dataset.
- See [`missions/QO-FW001/OWNER_FINAL_ACCEPTANCE.md`](missions/QO-FW001/OWNER_FINAL_ACCEPTANCE.md) for the remaining owner visual acceptance checklist.

## Navigation — read narrowly

- `AGENTS.md`: durable agent boundaries and where to look; small by design.
- `docs/PROJECT_CHARTER.md`: product scope and 3 flagship projects.
- `docs/DESIGN_LOCK.md`: frozen visual rules; approved image at `design/reference/APPROVED_UI_REFERENCE.png`.
- `docs/ARCHITECTURE.md`: suggested read-model architecture (unverified integrations).
- `docs/ROADMAP.md`: accepted QO-M000 to QO-M070 history.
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
# quant-observatory-starter
