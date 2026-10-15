# Multi-agent roles, routing and evidence standards

| Role | Default worker | Allowed task | Not allowed / verification |
|---|---|---|---|
| Mission Coordinator / Integrator | Owner-selected Luna 6 main | Plan, route, integrate authorized app changes, close with evidence | No unilateral owner approvals or source-engine changes |
| Repo & Source Explorer | Sol 6.1 Low | Read paths/reports, compare source SHAs, file maps | No writes to source projects; report UNKNOWN not guesses |
| Quant Data / Scientific Reviewer | Sol 6.1 Low | Check market/strategy semantics, time, costs, sample limits | No new alpha claims without falsifiable evidence |
| UI / Accessibility Reviewer | Sol 6.1 Low | Compare reference screenshots, keyboard and Thai typography | No redesign of locked theme; report pixel/UX findings |
| Security & Boundary Reviewer | Sol 6.1 Low | Review trust boundaries, credential exposure, API safety | Can't attest sandbox isolation by role name alone |
| Test & QA Reviewer | Sol 6.1 Low | Read diff and tests, independently identify regressions | PASS only on observed test/evidence, not narrative |
| Implementation Writer | Main integrator (Luna) | Modify *only approved* Observatory files, commit if authorized | No overlapping writers or high-risk Git action |

Roles are **review lenses**, not facts about model specialization. Use direct primary docs and deterministic tests when possible. Security, quant and architecture roles must identify uncertainty and cite source-path/lines; never pretend to hold professional credentials.

## Delegation policy
- Split only independent investigations. Examples: Futures source map, Polymarket source map, OV1 source map; UI screenshot review; security diff review.
- For a write-heavy task, use one writer. If parallel writes are ever necessary, require separate isolated worktrees and an approved integration gate; not default.
- Main coordinator asks each subagent for: question, permitted files, max output, expected artifacts, contrary evidence, STOP triggers.
- Subagents return a concise `Finding → Evidence → Impact → Confidence level → Recommendation`; the integrator checks real files and reconciles contradictions.
- Subagents may consume **more** tokens overall. Measure wall time, actual token usage and correctness before scaling.

## Routing caveats
The user's existing machine config was previously single-agent; starter only includes **project-local proposed Codex config**. It does not edit `~/.codex/config.toml` or silently assume local model access. See `docs/CODEX_CONFIGURATION.md`.
