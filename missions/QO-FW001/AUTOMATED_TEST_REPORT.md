# QO-FW001 automated test report

Verification date: 2026-10-16. All commands ran from `C:\quant\quant-observatory-starter`.

| Check | Result | Scope / evidence |
|---|---|---|
| `npm test` | PASS — 113/113, exit 0 | JS unit and contract regressions: navigation, reporting, preferences, Mission Center, diagnostics, Global Monitor models, public market analytics/replay, and existing M020–M070 safety behavior. |
| `npm run lint` | PASS, exit 0 | ESLint reported no findings. |
| `npm run typecheck` | PASS, exit 0 | `tsc --noEmit`. |
| `npm run qo:serve -- --port 3003` | PASS | Next.js 16.4.0 Turbopack production compile/typecheck/static-page finalize succeeded and the local server started on loopback. Full build identity is recorded below and in `MISSION_REPORT.md`. |
| `py -3 scripts\validate_starter.py` | PASS, exit 0 | Mandatory documents, approved design hash, roles, mission dependency DAG, and safe defaults. |
| `py -3 -m unittest discover -s tests -v` | PASS — 31/31, exit 0 | Python harness and public-market ingestion regression suite. |
| `git diff --check` | PASS, exit 0 | No whitespace errors. Git emitted CRLF conversion warnings for modified files. |
| Port conflict probe | PASS | `node scripts/qo-local.mjs dev --port 3002` refused occupied port before starting Next and did not signal the listener. |

## Local production API checks

All requests below were made to the QO-FW001-owned loopback server at `127.0.0.1:3003`. No source-reading endpoint was called.

| Request | Result |
|---|---|
| `GET /api/build-identity` | HTTP 200, `VERIFIED`; build ID, runtime environment, manifest and Next `BUILD_ID` matched. Source HEAD `23c0a57a1b3210fdd85c045f997f31e7f1781826`; `dirty_at_build=false`; port 3003; serving process 25900. |
| `GET /api/reporting-workspace` | HTTP 200; 18 fixed documents; QO-FW001 was `AVAILABLE`, integrity `VERIFIED`, declared status `PARTIAL`, source time null. |
| QO-FW001 digest-bound preview | HTTP 200; `text/plain; charset=utf-8`; text contained `Status: **PARTIAL**`. |
| QO-FW001 digest-bound download | HTTP 200; attachment filename `qo-fw001-report.md`; SHA-256 ETag matched the index. |
| Unknown report ID | HTTP 404. |
| Changed 64-character digest | HTTP 409. |
| Missing digest | HTTP 400. |
| Traversal-shaped report ID | HTTP 404. |
| Duplicate preview ID | HTTP 404. |
| `GET /api/mission-center` | QO-FW001 present as `PARTIAL` / `MISSION_REPORT_DECLARATION` / `INSTRUCTION_ATTACHED`; authorization and lifecycle timestamps null. QO-M060 remained `PARTIAL`. Existing QO-M070 receipt kept the selected campaign at QO-CORE-ACCEPTANCE-001. |

The local runner was stopped by Ctrl+C in its own terminal session. Port 3003 was confirmed closed after shutdown.

## Build identity

| Field | Value |
|---|---|
| Next.js version | 16.4.0 |
| Build ID | `4f784a22-640f-4f01-9ee9-cd0dca79f4cc` |
| Compiled source HEAD | `23c0a57a1b3210fdd85c045f997f31e7f1781826` |
| Worktree at build | clean (`dirty_at_build=false`) |
| Build timestamp | `2026-10-16T14:07:47.060Z` |
| Port / serving process | `127.0.0.1:3003` / PID `25900` |

## Verification limits

- No automated browser, indirect browser automation, or screenshot collection was used. Rendered UI behavior, keyboard navigation, desktop/mobile Light/Dark, 375px width, and 125% zoom remain unverified. The workflow matrix records **0/8 browser-observed E2E passes**.
- Unit/contract/API checks do not establish cross-page browser usability.
- This mission did not refresh source-engine evidence or call `/api/global-status`; source claims reuse accepted repository documents only.
- Regression tests include missing, malformed, oversized, changed-digest, and fixed-path report/source cases. No risky source mutation was attempted.
