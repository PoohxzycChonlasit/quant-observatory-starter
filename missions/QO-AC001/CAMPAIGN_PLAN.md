# QO-AC001 — Campaign Plan

## Authority and objective

This campaign implements the user-authorized `QO-AUTONOMOUS-COMPLETION-001` scope in the Observatory repository only. The target is a local-first, source-backed research workstation with historical public market analysis and a separate hypothetical offline research sandbox. No engine operation, source-repository change, trade action, protected outcome, credential, publication, or unapproved network access is authorized.

## Verified starting point

- Repository: `C:\quant\quant-observatory-starter`
- Branch / HEAD: `main` / `128da8447eb06e702a971081d15e4d9f78614368`
- Initial worktree: clean.
- Previous release: `LOCAL_FULL_WEB_V1_ACCEPTED_WITH_LIMITATIONS`.
- QO-FW002: `PASS` for owner acceptance closure only; owner browser report remains an attestation, and `OWNER_TESTED_BUILD_ID` remains `UNKNOWN`.
- QO-M060: `PARTIAL`; Strategy Replay V1 source allowlists remain empty.
- Current source-backed market sample: 864 five-minute BTCUSDT candles for 2026-09-30 through 2026-10-02 UTC.
- Port 3003 was occupied at preflight by PID 17300 running `next start` from this repository. Its application build ownership is not verified; it was left running.

## Bounded execution sequence

Each workstream is planned for a 60–90 minute implementation/verification slice, followed by a local commit and durable checkpoint. Heavy work is sequential (`MAX_HEAVY_CONCURRENCY=1`); up to two read-only helpers may inspect only this Observatory repository. The primary integrator owns all writes.

| Order | Workstream | Acceptance focus | Status |
|---:|---|---|---|
| 0 | Product completion audit | Evidence-linked inventory of workspaces, actions, contracts, data, persistence, blockers and gaps; classify each feature without upgrading prior evidence. | Complete; committed `aa44c7a` |
| 1 | Historical data catalog | Reuse three accepted days; acquire only missing dates in 2026-09-15..2026-10-14 from the exact authorized host; validate per-day archives and expose catalog provenance/completeness. | Complete; committed `6ae4a2f` |
| 2 | Quant analytics | Add documented, causal, no-lookahead market calculations and useful comparisons over admitted history. | Complete; commit `38869d5`; engineering checks pass. Browser visual checks are carried to Mission 7. |
| 3 | Offline Research Lab | Isolated, deterministic, explicitly hypothetical simulation with next-observable-price timing, fees/slippage, limits and reproducibility manifest. | Complete; `RESEARCH_LAB_VERIFICATION.md`; engineering checks pass, visual QA pending Mission 7. |
| 4 | Engine evidence readiness | Source-neutral versioned contracts and an approval manifest; no new engine path or fabricated adapter. | Complete; implementation commit `aabd3ad`; contract/tests/report committed, source adapters unchanged, engine instances remain blocked/unknown. |
| 5 | Workspace integration | Connect Overview, Terminal, Replay, Analytics, Journal, Incidents, Missions, Reports, Market Data and Settings with truthful loading/error/empty states. | Complete; `WORKSPACE_INTEGRATION_REPORT.md` records implementation and limits. |
| 6 | Local operations | Improve safe Windows launch, build identity, readiness/shutdown, lock recovery, and bounded local data backup/restore. | PARTIAL; implementation and isolated production launch verified, but the root workspace is blocked by its pre-existing legacy runner on port 3003. See `LOCAL_STORAGE_OPERATIONS_REPORT.md`. |
| 7 | Reliability, security and UX | Fix reproducible defects, retain the locked pixel-inspired design and verify security, keyboard and responsive behavior where tooling allows. | PARTIAL; fixed-directory guard and accessibility semantics updated; browser acceptance unavailable. See `RELIABILITY_SECURITY_UX_REPORT.md`. |
| 8 | End-to-end acceptance | Deterministic checks for the 12 requested workflows; keep source-blocked and unobserved browser claims explicit. | PARTIAL; committed `87109c2`; matrix, tests, and validated Markdown run-report download complete; browser UI remains unverified. |
| 9 | Release candidate | Required regression commands, reproducible local build/launcher evidence, clean `main`, operating guide, final limitations and handoff. | PARTIAL; required tests, isolated production build/API smoke, checkout integrity fix, and owner handoff are complete. Browser acceptance and root launch remain blocked/unverified. |

Dependencies follow this order unless an upstream feature is genuinely blocked; independent local work may continue while an engine source remains unavailable. Do not start a mission beyond this campaign or broaden any source permission.

## Current checkpoint — 2026-10-17

Mission 6 committed the foreground launcher, fixed build identity/readiness, safe stale-lock handling, Research Lab backup/restore, and merged local-note restore. Mission 7 added fixed-directory validation and accessibility semantics; it closes PARTIAL because browser acceptance is unavailable. Mission 8 added the twelve-workflow acceptance matrix and a digest-validated per-run Markdown report download; it closes PARTIAL because browser E2E is policy-denied. Mission 9 added the fixed 37-document report registry entry, stronger provenance assertions, and byte-preserving Git attributes for pinned catalog JSON. The final isolated build and Research Lab report/backup/restore smoke passed. Mission 9 closes PARTIAL: visual acceptance remains unverified, and the root runner on port 3003 was preserved. Stop after this campaign; do not start a later mission.

## Invariants

- Preserve current source adapters, fixed roots, source hashes, and the empty Replay V1 source allowlists.
- Keep market-only analytics separate from engine and simulation results. Never synthesize PnL, orders, fills, events, signals, runtime, or source times.
- Use `UNKNOWN`, `BLOCKED`, `STALE`, `ERROR`, and `EMPTY` according to their contracts; missing evidence is not a zero value.
- Network access is limited to HTTPS `data.binance.vision` under `/data/futures/um/daily/klines/BTCUSDT/5m/`, with no cross-host redirects, one request at a time, no more than two retries per URL, and no more than 30 complete daily archives total. Reuse retained verified days.
- Each archive and extracted member is limited to 5 MiB; each daily CSV is limited to 2,000 rows. Preserve exact URLs, response/effective URL, redirect status, timestamps actually observed, byte lengths, SHA-256, checksum validation, and ingestion provenance.
- Preserve the accepted CC BY-NC-SA 4.0 local noncommercial terms; do not publish or commercially redistribute data.
- Browser access policy denial remains in force. No raw CDP, automation workaround, alternate control surface, persistent daemon, scheduled task, unknown-process termination, or broad filesystem discovery.
- Do not overwrite a build output or data artifact that may be owned by an active process. Stop safely at genuine authorization, safety, or resource boundaries and checkpoint.

## Closeout evidence

Campaign records live under `missions/QO-AC001/`; feature behavior and project truth remain rooted in their existing contracts and canonical status documents. Final closeout must include exact test commands/results, Git HEAD and cleanliness, source limitations, browser evidence level, residual risks, and one bounded next action. No QO-M040-or-later work outside this campaign is implicitly authorized.
