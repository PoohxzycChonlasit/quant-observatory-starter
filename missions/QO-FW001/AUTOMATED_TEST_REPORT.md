# QO-FW001 automated test report

Verification date: 2026-10-16. Commands were run in `C:\quant\quant-observatory-starter`.

| Check | Result | Evidence / scope |
|---|---|---|
| `npm test` | PASS — 113/113 tests | Re-run after final build-ID binding change. JavaScript unit/contract regressions include navigation, report safety, preferences, Mission Center, market data/replay, and existing M020–M070 regressions. |
| `npm run lint` | PASS | Re-run after final build-ID binding change; ESLint completed without reported findings. |
| `npm run typecheck` | PASS | Re-run after final build-ID binding change; `tsc --noEmit` completed. |
| `npm run build` | Pending final isolated run | Earlier QO-FW001 production build passed before compiled `BUILD_ID` binding. Final `qo:serve` build is required. |
| `py -3 scripts\validate_starter.py` | PASS | Re-run after adding all mission deliverables; mandatory documents, approved design hash, roles, mission DAG, and safe defaults. |
| `py -3 -m unittest discover -s tests -v` | PASS — 31/31 | Re-run after adding all mission deliverables; full Python harness and public-market ingestion regressions. |
| `git diff --check` | Pending final commit | Prior run passed before the last report additions. |
| Port conflict probe | PASS | `node scripts/qo-local.mjs dev --port 3002` refused because 3002 is occupied and explicitly left the existing process untouched. Existing PID observed: 29108. |
| Local production API smoke | Pending final isolated build | Final required paths and expected safe assertions are in `RELEASE_CANDIDATE_CHECKLIST.md`; no source-reading Global Monitor endpoint is included. |

## Current test limits

- Automated browser and indirect browser automation were not used. New UI layout, browser history behavior, and interactions are not visually accepted.
- Contract/model tests do not establish that a user can complete a workflow in the rendered browser.
- QO-FW001 does not refresh source-engine facts or call `/api/global-status`; source status claims reuse accepted project evidence only.
