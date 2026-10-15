# Architecture and scope decision register

| Date | Decision | Rationale | Change rule |
|---|---|---|---|
| 2026-10-16 | Personal-first; 3 Engines stay separate | User needs actual monitoring and diagnosis now | Requires owner scope change |
| 2026-10-16 | Web is read-only to trading | No autonomous repairs/orders and preserve gates | Owner-gated |
| 2026-10-16 | Pixel-inspired Light/Dark UI with cyan/gray candle defaults, purple/amber accents | Owner approved final reference | Only small QA/accessibility corrections without new owner decision |
| 2026-10-16 | Long-running work uses finite owner-approved campaigns, checkpoint/resume | Less micromanagement without unlimited agency | Need tested campaign runner for actual automation |
| 2026-10-16 | One writer, selective Sol 6.1 Low read-heavy subagents; Luna primary | Avoid conflict/token waste | Capability/permission verified per environment |
| 2026-10-16 | No full Next.js code in starter | QO-M000 must verify integration before implementing QO-M010 | Later mission after validation |

Superseded plans can remain in `docs/HARNESS_PREVIOUS_V1.md` as history, but this decision register and current `AGENTS.md`/`docs/HARNESS.md` govern this new starter.
