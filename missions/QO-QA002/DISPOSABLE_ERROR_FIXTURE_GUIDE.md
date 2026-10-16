# QO-QA002 — Disposable Error Fixture Guide

## Safety model

Run this only in the isolated worktree described in `OWNER_RUN_GUIDE.md`. Before any page is opened, install the QA-only 503 stub at the disposable worktree's `/api/global-status` route so no source-engine adapter is reached.

Fixtures are temporary JavaScript clones of the verified local document. The canonical JSON is imported read-only and never written. Each invalid clone must be rejected by `resolvePublicMarketReadState` before any candle rows or analytics can be rendered. These objects are `QA ONLY`, are never market evidence, and are never added to a production allowlist or build.

## Inject one fixture at a time

In the disposable worktree only, find `resolvePublicMarketReadState(candleDocument)` in `src/components/market-data-explorer.tsx`. Leave the existing `.then(...)` state update logic intact and temporarily replace the argument with one of the forms below. Add a comment `// QA ONLY fixture; invalid input must be withheld.`. Do not add a production selector, environment variable, query parameter, or fault switch.

### 1. Missing source

```js
void resolvePublicMarketReadState(undefined).then((state) => {
  if (mounted) setReadState(state as ReadState);
});
```

Expected state: `missing / SOURCE_NOT_CONFIGURED`; visible copy should identify `UNKNOWN` and unavailable local market data.

### 2. Invalid provenance

```js
const qaOnlyFixture = structuredClone(candleDocument);
qaOnlyFixture.source.archive_url = "https://qa-only.invalid/fixture.zip";
void resolvePublicMarketReadState(qaOnlyFixture).then((state) => {
  if (mounted) setReadState(state as ReadState);
});
```

Expected state: `error / PUBLIC_MARKET_PROVENANCE_INVALID`.

### 3. Normalized digest mismatch

```js
const qaOnlyFixture = structuredClone(candleDocument);
qaOnlyFixture.candles[0].volume += 1;
void resolvePublicMarketReadState(qaOnlyFixture).then((state) => {
  if (mounted) setReadState(state as ReadState);
});
```

Expected state: `error / PUBLIC_MARKET_CANDLE_DIGEST_INVALID`. The altered value is only in memory; the canonical digest and source file remain unchanged.

For each state, rebuild the disposable app, stop any prior server, restart it, and reload the page. Confirm the visible error identity, absence of metric/candle/playback UI, and absence of stale source evidence such as `ARCHIVE SHA MATCH`. The existing component should render `EmptyMarketState` rather than `ReadyMarketData` for every non-ready result. Record what the browser actually shows; code structure alone is not visual evidence.

After the three invalid states, restore the original `resolvePublicMarketReadState(candleDocument)` call, rebuild/restart/reload, and confirm the baseline returns to `SOURCE AVAILABLE` only after its digest check. This confirms recovery without changing the canonical JSON.

## Contract-level independent check

The existing `tests/public-market-contract.test.mjs` covers the same expected state codes. QO-QA002 also independently checks the three in-memory transformations from the canonical worktree with Node before asking the owner to use them. See `SAFETY_VERIFICATION.md` for the observed contract results. The isolated browser UI still requires owner observation.

## Cleanup

Stop the server with Ctrl+C. Inspect the worktree status. Restore only `src/app/api/global-status/route.ts` and `src/components/market-data-explorer.tsx` in that dedicated disposable worktree; if other edits exist, stop and preserve them. Verify its resolved absolute path matches the recorded `$qaRoot`, verify the worktree is clean, then use non-forced `git worktree remove <that exact path>` as documented in `OWNER_RUN_GUIDE.md`. Never use `Remove-Item -Recurse`, `git clean`, or forced removal.
