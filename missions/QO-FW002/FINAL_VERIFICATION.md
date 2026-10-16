# QO-FW002 final verification

Verification date: 2026-10-16. Repository: C:\quant\quant-observatory-starter.

## Repository and release identity

| Item | Result |
|---|---|
| Branch / baseline HEAD | main / 44be913cb19719f217ebd3ebeb3f99f7edb27e7d |
| Worktree at preflight | Clean |
| Prior QO-FW001 implementation source | 23c0a57a1b3210fdd85c045f997f31e7f1781826 |
| Prior QO-FW001 Next build ID | 4f784a22-640f-4f01-9ee9-cd0dca79f4cc |
| Prior build version / build time / port | 0.1.0 / 2026-10-16T14:07:47.060Z / 127.0.0.1:3003 |
| Owner-tested build ID | UNKNOWN; no browser-session binding was supplied |
| Listener observed during QO-FW002 | 127.0.0.1:3003, PID 17300; identity unknown and left untouched |
| Production build in QO-FW002 | Not run; the active listener may use the isolated output directory |

The prior compiled source revision, prior Next build ID, prior serving process, FW002 documentation baseline, and owner's browser session are separate identities. The prior build values are not assigned to the owner's session. The final documentation revision is the local commit containing this report; its full hash is included in the task completion message.

## Requested regression checks

| Command | Result |
|---|---|
| npm test | PASS — 113/113, exit 0 |
| npm run lint | PASS, exit 0 |
| npm run typecheck -- --pretty false | PASS, exit 0 |
| py -3 scripts/validate_starter.py | PASS, exit 0 |
| py -3 -m unittest discover -s tests -v | PASS — 31/31, exit 0 |
| git diff --check; git diff --cached --check | PASS, exit 0 for both; the cached check covered the staged closeout files |
| Production build | Not run for the active-output safety reason above |
| Browser automation / screenshots | Not run; not required for this closure |

The JavaScript regression suite includes tests for fixed Replay allowlists, malformed/missing/changed market data, causal cursor behavior, fixed report IDs, digest-bound report bytes, unsafe paths, missing and oversized reports, and changed-report detection.

## Integrity and boundary spot checks

- The committed three-day public market artifact is 331,820 bytes with file SHA-256 24f0539a321da850070b054f4619dae790956f2f98fe3d13aca4268776bca7c7. An offline calculation with the repository's canonical candle serialization reproduced normalized SHA-256 8996cf1c50c31dba4a1e06e818b340322d957a0969134f39bef687a79c49a8ab. It contains 864 rows (288 per day), reports complete coverage, zero missing intervals, and zero duplicates. This remains public historical market evidence only.
- src/lib/replay-contract.js fixes all production path allowlists to empty arrays for Futures, Polymarket, and OV1. The 113-test JavaScript suite passed the test asserting those exact empty arrays.
- src/lib/reporting-adapter.js and the reporting route use a fixed Observatory-local document registry, validate relative paths beneath the fixed root, hash the captured bytes, and return changed/missing/unsafe states without accepting a request-selected path. Reporting tests passed, including rejection of traversal, caller-selected paths, changed bytes, and invalid report records.
- QO-M060 remains PARTIAL. Engine research, engine runtime, orders, fills, outcomes, and connected trade events remain UNKNOWN or unavailable. No engine repository, protected research artifact, collector, live feed, or order path was accessed or changed.

## Limits

The owner acceptance is OWNER_ATTESTATION_ONLY. There was no independent browser observation, no screenshot, and no measured viewport or zoom. The current listener's identity and OWNER_TESTED_BUILD_ID remain UNKNOWN. QO-FW002 did not refresh the three-engine source snapshot or attempt risky source mutation.
