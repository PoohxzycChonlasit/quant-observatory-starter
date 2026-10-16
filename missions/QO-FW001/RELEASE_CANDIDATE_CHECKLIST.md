# QO-FW001 release candidate checklist

## Local release candidate

- Safe startup: `npm run qo:serve -- --port 3003`
- Default startup: `npm run qo:serve` (127.0.0.1:3003)
- Stop: Ctrl+C in the terminal that owns this runner process.
- The runner builds into `.next-qo-full-web`, writes a fixed local manifest, uses the Next `BUILD_ID` binding, and serves only on loopback. It refuses occupied ports and active runner locks without stopping another process.
- Do not use the already occupied `127.0.0.1:3002` process for this candidate. It was left running and untouched.

## Release checks

- [x] `npm test` — PASS, 113/113 after the final build identity change.
- [x] `npm run lint` — PASS after the final build identity change.
- [x] `npm run typecheck` — PASS after the final build identity change.
- [ ] Final `npm run qo:serve -- --port 3003` build and isolated runtime.
- [ ] `/api/build-identity` returns `VERIFIED` only when manifest, runtime ID, and compiled Next `BUILD_ID` agree; capture the exact ID, source HEAD, dirty flag, port, process ID, and build time in `MISSION_REPORT.md`.
- [ ] Local `/api/mission-center` smoke confirms FW001 is present with instruction reference/report declaration, no fake receipt timestamp, and historical M060 state intact.
- [ ] Local `/api/reporting-workspace` smoke covers index, report preview, digest-bound download, unknown ID, and changed digest.
- [x] Python validator and 31 Python tests pass.
- [ ] Final `git diff --check`, status, and local commit IDs recorded.
- [x] No source trading repository access or modifications; no trading, collection, protected data, deployment, or publication.
- [x] No automated browser access or fabricated screenshot.

## Exact visual limitations

The candidate remains a visual acceptance handoff. The owner should use `OWNER_FINAL_ACCEPTANCE.md` to check desktop and 375px mobile in Light and Dark, 125% browser zoom when available, navigation/back behavior, UNKNOWN/BLOCKED/ERROR legibility, evidence/report paths, filters, preferences, and market-only labels. No screenshots are attached because none were produced under the browser-denial rule.
