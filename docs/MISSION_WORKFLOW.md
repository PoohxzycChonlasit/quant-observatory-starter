# Mission lifecycle and operational procedure

Mission progression is intentional. `scripts/missionctl.py` handles status metadata only; the agent must independently verify implementation, tests, authorization and source truth. The active campaign is a proposed dependency graph. It is *not* a free-standing AI agent.

`status`: show states/dependencies. `next`: show eligible planned item(s). `start <ID>`: record RUNNING only if deps PASS and mission within known campaign. `checkpoint <ID> --note ...`: append append-only checkpoint info. `complete <ID> --status PASS --report ...`: requires report file plus verification markers and test evidence; NEVER silently claim accuracy. `stop`: creates a pause sentinel. `resume`: requires explicit user action, checks sentinel and Git state again.

One mission can encapsulate hours of work and multiple small subtasks; its boundary is **authority + coherent verified deliverable**, not 'one tool call'. Multi-mission campaigns only advance after each mission's verification and applicable owner gate checks, not just a timer.
