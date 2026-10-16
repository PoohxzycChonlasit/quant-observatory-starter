# QO-FW001 owner visual acceptance checklist

Use the local candidate at `http://127.0.0.1:3003` after starting `npm run qo:serve -- --port 3003`. This is the consolidated visual handoff. It does not request routine redesign approval; it checks the new/previously unobserved pages against the accepted pixel-inspired design.

## Desktop and mobile

- [ ] Check at desktop width and 375px viewport, in Light and Dark themes.
- [ ] Confirm no horizontal page overflow and that the locked warm-ivory/graphite palette, cyan rising candles, neutral declining candles, dense typography, and spacing remain intact.
- [ ] Check 125% browser zoom if the browser offers a reliable zoom control; record `UNAVAILABLE` rather than infer a pass if not.
- [ ] Confirm keyboard focus is visible and sidebar/header/workspace controls are reachable by keyboard.

## Workspaces and truth states

- [ ] Overview shows exactly Futures, Polymarket, and OV1, with source/workflow/research/freshness/runtime/observation meanings kept separate.
- [ ] Evidence and report/diagnostic links lead to the stated Observatory-local evidence; no report declaration appears as live engine health.
- [ ] Trading Terminal is visibly historical market data, with no live feed and no order execution.
- [ ] Strategy Replay remains empty/disabled and distinct from the Market Data historical replay.
- [ ] Analytics keeps engine performance `UNKNOWN`; Trade Journal explains that empty does not mean no engine trades occurred.
- [ ] Incident severity, project, source, and state/acknowledgment filters work together; acknowledging does not imply repair.
- [ ] Mission Center makes report-declared state distinct from tracker/definition state and shows no fictional live agent status, receipt timestamp, or launch action.
- [ ] Reports search/category/availability filters, escaped text preview, integrity state, and digest-bound download are understandable.
- [ ] Settings changes persist through reload; timezone changes display only, and source timestamps remain canonical UTC; Reset restores defaults.
- [ ] Market Data retains provenance and causal cursor behavior; no later candle is shown before its cursor time.

## Failure and identity states

- [ ] When build identity cannot be proven, the UI says `UNKNOWN` and does not substitute the current Git HEAD.
- [ ] UNKNOWN, BLOCKED, ERROR, missing, and changed-integrity states remain readable and distinguishable.
- [ ] Existing `127.0.0.1:3002` service remains untouched; stop only the 3003 candidate from its owning terminal.

## Acceptance record

Record date, browser/version, viewport, theme, zoom, observed defects, and whether each checkbox passed. Keep any owner observations labeled separately from automated test evidence. Do not infer source-engine runtime or trading activity from visual appearance.
