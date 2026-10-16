# QO-UX001 — Test and verification record

This report records results for the committed QO-UX001 closeout. Commands were run locally from `C:\quant\quant-observatory-starter`.

## Automated checks

| Command | Result |
|---|---|
| `npm test` | PASS — 105 tests, 0 failures |
| `npm run lint` | PASS — exit code 0 |
| `npm run typecheck` | PASS — exit code 0 |
| `npm run build` | PASS — Next.js 16.4.0 production build, optimized `/` and existing dynamic API routes generated. It used a temporary isolated `.next-ux001` dist directory so the observed port-3001 production server's `.next` output was not replaced; temporary config and generated type-path edits were restored. The isolated output remains ignored locally. |
| `py -3 scripts/validate_starter.py` | PASS — mandatory docs, approved design hash, role files, mission dependency DAG, and safe defaults |
| `py -3 -m unittest discover -s tests -v` | PASS — 31 tests, 0 failures |
| `git diff --check` | PASS — exit code 0; no whitespace errors |

## Coverage added or retained

- Explore full-day default, 2×/4× windows, pan limits, date navigation edges, and missing slots.
- Padded price ranges include observed highs/lows and enabled overlays; flat, extreme, invalid, and zero-volume cases are covered.
- UTC ticks stay inside the visible Replay prefix and preserve midnight labels.
- Replay short prefixes fit their actual source time; long prefixes remain at most 288 slots and never pass the cursor.
- Mode-specific analytics inputs are distinct; future candle mutation cannot change an earlier selected-candle result.
- Overlay toggle state is immutable; Replay cursor advancement holds at the last candle.
- Existing public market integrity, analytics, cross-midnight, missing-source, status, and prior mission regressions remain in `npm test` and Python tests.

## Visual checks

Browser checks were not attempted. The task's browser policy prohibits retrying the previously denied CUA access or using another automation path. Light/Dark rendering, desktop/mobile layout, 125% zoom, browser hover behavior, and visual error states remain `UNVERIFIED`. Owner steps are in `OWNER_VISUAL_CHECKLIST.md`.
