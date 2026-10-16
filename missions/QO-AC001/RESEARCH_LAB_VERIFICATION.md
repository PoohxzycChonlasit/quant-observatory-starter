# QO-AC001 Mission 3 — Offline Research Lab

## Status

**PASS — bounded engineering completion; visual acceptance remains pending for Mission 7.** The Lab runs only on the admitted local historical catalog, persists separately from engine projects, and labels all outputs as hypothetical offline simulation. It is not Strategy Replay V1.

## Delivered

- Added a fixed-input SMA crossover simulator with completed-close signals, next-candle-open fills, long-only cash sizing, configurable hypothetical fees and adverse slippage, close-marked drawdown trigger, permanent risk halt, and explicit final-candle/unliquidated-position behavior.
- Added a deterministic run identity and output digest, exact nested output validation, a 70/30 exploratory/forward-segment disclosure, four nearby-parameter reports, and bounded fee/slippage sensitivity. No variant is ranked or automatically selected.
- Added a local API that accepts only a bounded same-origin loopback config request. It reads the existing fixed-path catalog and revalidates its pinned catalog/day/candle digests; callers cannot supply paths, source URLs, candles, or engine files.
- Added a separate `.qo-runtime/research-lab/runs/` store capped at 20 runs / 2 MiB each / 20 MiB total, without automatic deletion. It uses unique temporary files, fsync, rename, bounded reads, strict schema checks, and digest verification. Persistence errors remain distinct as `computed_not_saved`.
- Added the Research Lab workspace under the existing navigation and retained a visible `HYPOTHETICAL_OFFLINE_SIMULATION` classification. Market-only analytics, production Strategy Replay, and engine-derived metrics remain separated.
- Contract: `docs/contracts/RESEARCH_LAB_V1.md`.

## Source and example run evidence

The only admitted input is the exact static Binance USD-M Futures BTCUSDT 5-minute catalog from 2026-09-15 through 2026-10-14 UTC: 30 days, 8,640 candles, catalog SHA-256 `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28`, normalized candle SHA-256 `ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0`.

Default configuration: SMA 10/30, 10% position fraction, 10 bps fee, 5 bps slippage, and 20% close-marked drawdown trigger. The deterministic sample output is:

- Run ID: `3372e8d042385917a56001a8aad977bce7139117bae9f866665baaafe13abb79`.
- Output SHA-256: `0d227ce70aa6017780255b03dbaf81dbdbab174a536f3beaab0d8443da96224c`.
- Canonical serialized output: 188,039 bytes.
- Ending hypothetical equity: 9,431.4042145072 USDT; hypothetical return: -5.68595785%; maximum close-marked drawdown: 5.68595785%; fees: 344.3199276349 USDT; 354 fills (177 entries, 177 exits); flat at period end; no risk trigger.
- These are simulator output values for one short sample and one explicit set of assumptions, not strategy, engine or trading performance evidence. The visible forward segment is unsealed and not independent validation. CC BY-NC-SA 4.0 use remains attributed local noncommercial research only.

## Verification evidence

- `node --test tests/research-lab.test.mjs tests/market-research-analytics.test.mjs tests/market-analytics.test.mjs tests/public-market-catalog.test.mjs tests/public-market-multiday-contract.test.mjs` — **PASS, 53 passed, 0 failed, 1 skipped**. The skipped symlink test could not create a symlink under this Windows account; it is not reported as a pass.
- `npm run typecheck` — **PASS**, exit 0.
- `npm run lint` — **PASS**, exit 0.
- Strict-schema regression refreshes the unkeyed output digest after adding an unknown nested metric/provenance field and verifies both runs still reject.
- Independent read-only implementation review found two defects: the reported peak timestamp could move to a later recovery high, and direct run creation did not bind candle content to its claimed catalog digest. The simulator now snapshots the peak associated with the maximum drawdown, and `createResearchRun` recomputes the canonical admitted candle digest before producing any run. Dedicated regressions cover both cases.
- The same reviewer rechecked both fixes and tests in a follow-up and reported no remaining actionable issue in the bounded model/store/API review.
- Source integrity tests reject changed catalog/candle data; timing tests assert every fill follows its signal close; store tests verify idempotence and reject changed bytes, malformed JSON, and oversized records.

## Limits and risks

- Browser observations and screenshots were not obtained: the campaign's browser automation policy remains denied. Light/Dark visuals, desktop/mobile 375px, 125% zoom, keyboard-only navigation, and rendered error/empty states remain unverified for this workspace.
- The full suite and production build are reserved for Mission 9. At checkpoint, the local launcher lock names PID 32948 (`node scripts/qo-local.mjs serve --port 3003`) and its child PID 17300 (`next start`) is the listener on `127.0.0.1:3003`. This active process owns or may use `.next-qo-full-web`; it was not stopped and no build was run.
- The run hashes are unkeyed digests, not signatures or tamper-proof records. Fixed-path and file-identity checks do not eliminate a concurrent Windows parent-directory replacement race.
- OHLCV does not expose bid/ask, depth, queue, latency, funding, liquidation or intrabar path. Assumed fees/slippage and final close marking do not model these facts.
- No source trading repository, engine runtime, credentials, protected outcomes, orders, paper/live execution, collector, or extra network source was accessed or modified. Production Strategy Replay V1 allowlists remain empty; engine-derived analytics remain `UNKNOWN` where evidence is unavailable.

## Next mission

Mission 4: add source-neutral, versioned engine-evidence contracts and an owner-approval manifest mechanism without opening new engine paths or creating a live-looking adapter. Keep current source permissions and Strategy Replay admission gates unchanged.
