# QO-QA002 — Mission Report

## START HERE

Use [OWNER_RUN_GUIDE.md](OWNER_RUN_GUIDE.md) to create a disposable checkout, install the QA-only global-status stub, and run Market Data locally. Then use [MOBILE_ZOOM_CHECKLIST.md](MOBILE_ZOOM_CHECKLIST.md) and enter real observations in [EVIDENCE_INTAKE_TEMPLATE.md](EVIDENCE_INTAKE_TEMPLATE.md). **Do not browse the canonical checkout for this task**: its normal global-status route reads Futures and Polymarket source repositories.

## Closeout

**Status: `PASS` — owner-operated QA preparation only.** The safe run instructions, responsive/zoom checklist, isolated error-fixture procedure, and evidence intake template are ready. This PASS does **not** mean mobile, zoom, or production-component visual acceptance passed. The owner still needs to perform those observations in their permitted browser.

Authorization: user-pasted instruction `015471e1-c3fd-41b6-a4cd-4a96574c59e6`, authorizing QO-OWNER-VISUAL-QA-001 / QO-QA002 only.

## Baseline and scope

- Repository: `C:\quant\quant-observatory-starter`.
- Expected and observed preflight branch/HEAD: `main`, `84d2058c7b178a8993ae9e4d2912b76a59d8db51`; worktree clean.
- Changes are documentation only under `missions/QO-QA002/`. No application code, market data, source allowlist, Replay configuration, project status, or source repository was modified.
- The local startup guide includes a disposable-worktree QA stub because the normal application requests `/api/global-status` on page mount, and that API reads fixed Futures and Polymarket source repositories. Canonical app browsing would conflict with this mission's no-repository-access rule.
- No browser was operated, no screenshots were generated, and no visual result is claimed.

## Owner actions required

1. Create the disposable worktree and install its QA-only 503 global-status handler before opening the app. The handler prevents engine adapter access; do not remove it during this visual task.
2. Build and start the loopback app at `http://127.0.0.1:3001/`; stop it with Ctrl+C.
3. Inspect the Market Data workspace, themes, overlays, playback, methodology, and warm-up states.
4. Perform Edge mobile checks at exactly 375×812 CSS pixels and actual 125% browser zoom. Record browser version, viewport, zoom, and screenshots.
5. In that disposable worktree only, inject the three documented invalid fixtures one at a time, observe error rendering and recovery, restore the valid resolver input, and use the targeted cleanup procedure.

Exact commands, fixtures, expectations, and cleanup are in the linked documents under `missions/QO-QA002/`.

## Fixture readiness and independent check

The safe fixture design creates only in-memory clones and does not mutate canonical JSON. Its three expected contract outcomes were independently checked with Node against the local validator: missing → `SOURCE_NOT_CONFIGURED`; malformed provenance → `PUBLIC_MARKET_PROVENANCE_INVALID`; modified normalized candle → `PUBLIC_MARKET_CANDLE_DIGEST_INVALID`. The app's source gate withholds all non-ready inputs. The owner browser must still verify actual labels, absence of metrics/playback/stale evidence, and recovery.

The disposable 503 route stub contains no adapter import and produces no project status. The procedure keeps fixture injection outside canonical builds and uses non-forced, path-verified worktree cleanup.

## Verification results

| Command | Result |
|---|---|
| `npm test` | PASS — 82/82 |
| `npm run lint` | PASS — exit code 0 |
| `npm run typecheck` | PASS — exit code 0 |
| `npm run build` | PASS — Next.js 16.4.0; `/` static, existing API routes dynamic |
| `py -3 scripts/validate_starter.py` | PASS |
| `py -3 -m unittest discover -s tests -v` | PASS — 24/24 |
| `git diff --check` | PASS — run after all deliverables were written |
| In-memory contract fixture check | PASS — all three expected error reasons; baseline remained `ready` |

The six requested checks were rerun because QA002 adds a new isolated run path and fixture procedure even though it changes no application code. No browser automation dependency was installed. No browser check was performed by the agent, as required by the user instruction and prior browser-policy boundary.

## Data and state preservation

Verified hashes remain those accepted by PD001/MA001: raw archive `10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e`; checksum file `684be13388dea631957e8685b2afda5e0b0be566f0c3c38ae57dd33960a88961`; normalized JSON `5a3de8678757fca034c6dad9e430b94ff01b894b22c8e6d2a6364b2aab026e76`; normalized rows digest `e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb`.

QO-MA001 and QO-VA001 remain `PARTIAL`; QO-M060 remains `PARTIAL`; Monitoring Core remains accepted. No later mission was started or authorized by this closeout.

## Git handoff and remaining blocked observations

The documentation-only closeout is committed locally. Exact resulting HEAD and clean worktree state are in the owner handoff; no push or deployment was performed.

Still blocked until the owner operates a permitted browser: actual 375×812 mobile rendering, actual 125% browser zoom, and production-component rendering of the three isolated error states. The visual statuses for all remain `UNVERIFIED` until screenshot-backed owner evidence is received. QO-QA002 does not change QO-MA001/VA001 statuses.
