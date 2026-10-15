# Agent operating agreement — Quant Observatory

## Mission
Build a personal, local-first, evidence-backed monitor for Futures, Polymarket and OV1 Options research engines. Show truth, uncertainty, incidents, historical tests and read-only reports; **never automatically repair engines or place orders**.

## Hard boundaries
- No live orders, paper-campaign promotion, wallets/credentials, financial spending, external publishing, risky merges/pushes, destructive Git changes, gated datasets or trading-engine edits without explicit fresh owner authorization.
- Keep original source repos canonical. The Observatory ingests **read-only, source-referenced** evidence. UNKNOWN/STALE/BLOCKED are distinct. Never fabricate PnL, fills, events or completion.
- One writer/integrator owns shared application files. Independent subagents are read-only by instruction; they still inherit parent sandbox permissions, so do not expose protected repos to untrusted delegations. No overlapping writers. MAX_HEAVY_CONCURRENCY=1.
- Require bounded time/token/compute budgets, safe stop, periodic checkpoints, direct test evidence and independent review proportional to risk. Owner gates are not bypassable by unattended loops.
- A role is an assignment to investigate, **not proof of knowledge**. Each claim needs an artifact or primary source; UNKNOWN if unsupported.

## Read the right document, not everything
- Designing UI: `docs/DESIGN_LOCK.md`, `docs/FRONTEND_SPEC.md`, approved reference image.
- Changing contracts/integrations: `docs/ARCHITECTURE.md`, `docs/contracts/`, `docs/INTEGRATION_MATRIX.md` and source project rules.
- Running agent campaign: `docs/HARNESS.md`, `docs/SECURITY_GATES.md`, active `missions/*/MISSION.md` and the latest valid report.
- Verifying: `docs/QUALITY_GATES.md`; use task-specific checks, not full suite after every trivial edit.
- Any conflict: current owner instruction and source-project safety gates win; stop on consequential ambiguity.

## Execution handshake
1. Verify actual Git state and latest accepted evidence; don't repeat stale audits without a concrete discrepancy.
2. Choose the smallest dependency-ready mission inside the **authorized** campaign; state allowed actions, acceptance and budget.
3. Delegate independent read-heavy investigation selectively; one implementation writer; consolidate evidence.
4. Make bounded changes, run focused checks, save checkpoint and complete `MISSION_REPORT.md` with status PASS/PARTIAL/BLOCKED/FAIL.
5. Advance only to tasks explicitly authorized by campaign scope and whose dependencies are truly verified; otherwise STOP and hand off.

This AGENTS file is a map, not a manual. Detailed operational instructions live in the documents above.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
