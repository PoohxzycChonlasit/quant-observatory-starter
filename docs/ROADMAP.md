# QUANT OBSERVATORY — MISSION ROADMAP v1.0

Status: proposed sequence; no repository/runtime integration claimed. These are dependency gates, **not calendar promises**. Implement the smallest useful slice; stop scope creep at each handoff.

| Mission | Objective | Output | Exit gate |
|---|---|---|---|
| QO-M000 | Reconcile latest repo state, accepted evidence and design lock without repeating completed audits | Source truth register, integration matrix, design reference, M010 handoff | Repos known or UNKNOWN; one safe verified source candidate; exact blockers |
| QO-M010 | Repo scaffold + locked design system + interaction shell | Next.js shell, light/dark, basic nav, panel layout, style tokens, tests | Visual review in both themes, correct placeholder mode, no fake live metrics |
| QO-M020 | First genuine vertical slice | 1 read-only adapter -> validation -> UI/project overview -> evidence viewer | Verified original artifact faithfully shown with timestamp/hash/mode; no source writes |
| QO-M030 | All three project integrations | 3 adapters + project selector, gates/health, latest evidence, freshness | Each project shows correct real or UNKNOWN/STALE state; source controls enforced |
| QO-M040 | Working analytics & logs | Journal, run/evidence tables, indicators, charts and `.md` exports | Real historical evidence can be queried, filtered, exported, verified |
| QO-M050 | Diagnoses, alerts & missions | Incident center, agent/mission ledger, resource telemetry when observed | One real issue traceable to evidence and a bounded owner repair report |
| QO-M060 (optional/qualified) | Validated replay/simulation viewer | Integrate qualified engine-owned replay/backtest artefacts one market at a time | Deterministic replay, no fabricated fills and explicit mode/gates |
| QO-M070 | Hardening & final owner acceptance | UX/performance, failure behavior, regression, docs, acceptance | User can operate reliably, agreed gates tested and residual limits explicit |

## Dependency ordering and speed strategy

- QO-M000 should **reuse** any previous accepted audit/harness evidence, validating freshness only.
- QO-M010 and QO-M020 can be planned together but one integrator owns merge. Do not build polished mock data and stop; M020's real data proof is key.
- QO-M030 can advance per adapter independently and report blocked markets honestly.
- QO-M040/M050 may be delivered in small vertical slices (journal, incidents, reporting) to avoid a giant all-or-nothing mission.
- QO-M060 never authorizes starting protected market collectors/paper/live tests; depends on source engine contracts.

## Each mission's standard acceptance evidence

- `MISSION_REPORT.md` with actual completed steps and unresolved failures.
- commit SHA/HEAD for code-writing missions, or explicit read-only status if no code changed.
- test commands and output snippets or check artifact path.
- accurate status of screenshots and browser/interaction tests.
- data mode/source and expected vs observed check for meaningful numbers.
- one bounded next mission and unchanged stop/owner-only gates.

## Minimum first release criteria (M030-level monitoring release)

- Both theme modes match the approved visual direction; readable Thai/English, warm monochrome with accent roles.
- Local app opens and project switching works.
- Three engine cards have true recent source report/time/gate identity **or explicitly UNKNOWN**.
- Evidence links and source freshness available.
- One inspectable incident/report; no invented trade executions or balances.
- Browser tests for empty/stale/error paths and no execution pathways.

## Later, only if needed

Advanced dock layout, high-frequency streaming, agent cost provider integrations, sophisticated backtest launchers, SaaS or public sharing; each requires separate evidence, scope approval and safety assessment.

**Release ordering override (2026-10-16):** QO-M070 may start after QO-M050 PASS regardless of whether QO-M060 is blocked; core Observatory acceptance is not gated on any exchange simulator feed. `missions/QO-M070/mission.json` is the machine-readable dependency truth.
