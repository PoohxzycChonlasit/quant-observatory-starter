# QO-AC001 Mission 2 — Market Analytics Report

## Status

**PASS — bounded engineering acceptance.** The documented descriptive market calculations, Analytics integration, regression checks, lint, and typecheck pass. Visual acceptance for the changed interface remains `UNVERIFIED` and is carried to the campaign UX work.

## Source and scope

- Input is the fixed, integrity-verified local catalog for Binance USD-M Futures BTCUSDT 5-minute history from 2026-09-15 through 2026-10-14 UTC: 30 complete days, 8,640 rows, zero missing intervals.
- Catalog SHA-256: `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28`.
- Combined normalized candle SHA-256: `ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0`.
- No source engine repository, protected outcome, credential, market collector, order path, or additional network source was accessed or modified. The new calculations do not change engine workflow, research, freshness, or runtime status; Futures, Polymarket, and OV1 engine performance metrics remain `UNKNOWN`. Strategy Replay V1 allowlists remain empty.

## Delivered

- Added `qo.market-research-analytics.v1`, a pure function bounded to 8,640 validated rows, with gap resets and fail-closed numeric validation.
- Added causal close log/simple returns, unannualized 20/60/288-return realized volatility, 288-close **market-price** drawdown, rolling 20/60-candle BTC volume moments, price/range summaries, UTC daily aggregation, UTC hour profiles, and complete UTC-aligned 15-minute/hour bars. Incomplete and missing intervals remain visible as counts and are never filled.
- Added causal descriptive price/volatility tags that explicitly are not signals. Selected-window distributions and daily/hour/timeframe aggregates are labeled retrospective. Engine metrics remain in their existing UNKNOWN panel and are not combined with market statistics.
- Integrated the summaries as a separate block on Analytics with catalog digest, source-details navigation, selectable 30-day/7-day/1-day windows and chart measures, accessible value tables, formula/method notes, and loading/UNKNOWN/ERROR/EMPTY states. Updated the Market Data description from three days to the verified 30-day sample.
- Added the metric contract at `docs/contracts/MARKET_RESEARCH_ANALYTICS_V1.md`; updated project status, integration matrix, reporting contract, and campaign feature matrix.
- A read-only reviewer caught clipped unsigned chart bars and a missing unit in hour-chart tooltips. Both were fixed; follow-up static review verified the fixes and found no additional actionable issue.

## Verification evidence

- `node --test tests/market-research-analytics.test.mjs tests/market-analytics.test.mjs tests/public-market-catalog.test.mjs tests/public-market-multiday-contract.test.mjs` — **PASS, 39/39**. Covers formulas, percentiles, window warm-up, gaps, UTC grouping, complete/missing aggregate buckets, causal prefixes, the 8,640-row catalog, malformed/changed source data, and bounds.
- `npm run typecheck` — **PASS**, exit 0.
- `npm run lint` — **PASS**, exit 0.
- `git diff --cached --check` — recorded after staging the Mission 2 changes.
- Independent read-only calculation/UI review — no remaining actionable findings after the two chart fixes.

## Limits and risks

- This is one static instrument over 30 UTC days. It does not support long-horizon robustness, prediction, profitability, or trading decisions. The sample is not current/live market state.
- No screenshot or browser observation was available under the campaign browser-automation restriction. Light/Dark rendering, desktop layout, 375px mobile, 125% zoom, keyboard walkthrough, and production error/empty-state appearance remain `UNVERIFIED`. No browser workaround was used.
- The production build and full release suite are reserved for Mission 9. A previously observed `next start` listener on port 3003 had unverified build ownership; do not overwrite shared `.next` output until the local launcher/output and listener ownership are safely resolved.
- Existing Windows path-ancestor replacement risk and the previously recorded Futures Git metadata/index race remain unchanged. Mission 2 did not exercise the latter.
- Source terms remain CC BY-NC-SA 4.0 for attributed local noncommercial research; publication and commercial redistribution are outside scope.

## Next bounded action

Proceed to Mission 3, the isolated hypothetical Research Lab, under the same local-only and no-trading boundaries. Revisit browser visual acceptance in Mission 7; run the full required release checks and resolve build-output safety in Mission 9.
