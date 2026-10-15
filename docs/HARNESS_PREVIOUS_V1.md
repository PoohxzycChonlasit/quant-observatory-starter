# QUANT OBSERVATORY — MISSION & AI HARNESS STANDARD v1.0

Status: PLANNED CONVENTION; do not claim the new project already has a working harness. Prefer adapting existing proven scripts/components from owner's related projects after verifying availability and licensing.

## 1. Mission contract

One mission = one bounded goal, fixed authority, verifiable output and one final handoff. Agent may proceed across small authorized steps without asking every time. Pause only for owner-only gates: funding/credentials, real trading, gated outcomes, destructive repo operations, strategy/risk contract changes or scope expansion.

**Required fields:** mission_id, owner/integrator, objective, why_now, source baseline, permitted source paths, allowed actions, prohibited actions, deliverables, time/compute/token budget, dependencies, acceptance, checks, stop, rollback, handoff.

## 2. Minimal state machine

`PROPOSED -> READY -> RUNNING -> VERIFYING -> [PASS|PARTIAL|BLOCKED|FAIL|CANCELLED] -> HANDOFF`.

`PASS` means deliverables/tests/evidence satisfy accepted criteria, not trading profitability. `PARTIAL` is a useful verified subset with explicit missing outcomes. `BLOCKED` needs owner authority or missing primary input. Keep `UNKNOWN` and `STALE` as evidence statuses, not silently collapsed into failure or success.

## 3. Evidence and report discipline

Every mission writes `missions/<MISSION_ID>/MISSION_REPORT.md` (template below), and when relevant `MANIFEST.json` and test evidence/receipts. Report must include observed state versus claims, exact branch/HEAD, changed files, test commands with PASS/FAIL and logs, source evidence locations and hashes, resource/time/token figures **only if observed**, blockers and next bounded task. No invented percentages, tokens, costs, uptime or trading statistics.

The latest report must be linked from `PROJECT_STATUS.md` and `MISSIONS_INDEX.md`; these are indices, not replacements for source artifacts.

## 4. Lean file hierarchy proposed

```text
quant-observatory/
  AGENTS.md                      # repo-local agent rules and authority
  README.md                      # how to run/test; install prerequisites
  docs/
    PROJECT_CHARTER.md
    DESIGN_LOCK.md
    ARCHITECTURE.md
    DATA_CONTRACT.md              # added after M000 source audit
    UX_ACCEPTANCE.md              # interaction + screenshot tests
    RISKS_AND_DECISIONS.md        # short dated decision log
    PROJECT_STATUS.md             # latest verified status, links
    MISSIONS_INDEX.md             # list and state of each mission
  missions/
    QO-M000/MISSION.md
    QO-M000/MISSION_REPORT.md
    QO-M010/...
  src/                             # later implementation, not this package
  tests/                           # later implementation, not this package
```

Keep one canonical document for each concern. Do not create a new 40-page report or a new harness framework for every mission. Accepted facts are pointed to, not recopied across dozens of documents.

## 5. Agent workflow

1. **Preflight:** locate repo, confirm HEAD, clean/dirty, correct worktree, accepted previous handoff, authority, inputs, resources and unresolved gates.
2. **Plan the smallest vertical slice:** choose exact files/screens/contracts; define success and negative controls.
3. **Execute:** one primary writer/owner for integration; read-only researchers or design reviewer only if independent and helpful.
4. **Checkpoint:** save deterministic evidence and progress at bounded intervals; restart safely.
5. **Verify:** targeted tests and source-vs-derived comparison; independent review for important gate/source changes.
6. **Report:** Markdown report, artifact links, known unknowns, pass/partial/block/failed and next recommended bounded mission.
7. **Handoff:** update indices, leave source/worktree safe; do not initiate a different mission without owner scope authority.

## 6. Multi-agent policy

Owner -> ChatGPT planning/evidence reviewer -> Codex primary integrator -> optional design/QA reviewer on separate read-only artifacts. **One writer per file/worktree.** Agents may parallelize reference research, visual critique, test review; source writers serialize. `MAX_HEAVY_CONCURRENCY=1` by default; don't compete with existing quant jobs. One integrator is accountable for final receipt.

Reuse prior Mission/Checkpoint/Resume/Retry Budget/Cancellation/Evidence patterns if code and current accepted versions actually exist. Do not treat old commit IDs or old reports as current without preflight confirmation.

## 7. Harness capabilities, build incrementally

M000–M010: markdown contract + preflight + report template; plain scripts if necessary.  
M020–M040: checkpointable import, deterministic output, standardized receipts, smoke tests and CI.  
M050+: mission tracking/agent usage view, real observed telemetry only; no speculative token balances.  

No mandatory long-running supervisor for an offline first release. An agent can perform a bounded mission and stop normally.

## 8. Control gates

- Owner: authorize code writes, strategy/risk changes, protected dataset access, live/paper starts, broker credentials, spending and external publication.
- Observatory UI: may generate a **suggested** repair mission draft; may never auto-run it against an engine by default.
- QA: mark incomplete tests or missing evidence openly, do not force PASS.

## 9. Mission stop and cleanup

Always stop on unknown source authority, unexpected changed repo, protected-data boundary, real trading risk, uncontrolled resource spikes, non-reproducible evidence or impossible acceptance gate. Record safe shutdown. No force push, destructive Git operations or cleanup outside approved worktree.
