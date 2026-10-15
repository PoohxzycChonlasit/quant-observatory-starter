# Context efficiency and durable continuity

**Principle:** serve the agent a map and minimal evidence, not a transcript dump or hundreds of mandatory pages.

## Context packs by task
- **Session bootstrap (~1 page):** `AGENTS.md`, current `docs/PROJECT_STATUS.md`, selected `MISSION.md`, last result/receipt, `git status`.
- **UI task:** Design Lock + one approved image + component-specific spec + screenshots of current implementation.
- **Adapter task:** specific project's most recent accepted source docs/manifest/JSON schema + interface contract, no unrelated strategy code.
- **Review task:** exact diff + accepted criteria + relevant tests and primary evidence; not full project history.
- **New model/task:** load its role prompt and only its permitted scoped files; a reviewer does not inherit the whole coordinator context by copy/paste.

## Compaction/handoff
Store verified durable facts in repo source-of-truth docs, then compact to: mission ID, HEAD, goals, decisions, completed verifications, remaining blockers, exact paths and next action. Use pointers and SHAs, avoid repeated full logs. Keep `docs/PROJECT_STATUS.md` short and current; mission reports historical and immutable after acceptance except addenda.

## Anti-context-rot checks
- Reconcile current Git state before accepting old snapshots.
- Treat unproven claims as UNKNOWN; never repeatedly quote earlier AI summaries as proof.
- Do not copy entire source project histories or secrets into the new repo.
- Track real tool tokens/time/CPU only if an actual accounting source exists; no made-up meter.

**Token optimization is an empirical goal:** benchmark task success, total tokens, time and failure rate against a single-agent baseline; narrow context is useful only if it preserves correctness.
