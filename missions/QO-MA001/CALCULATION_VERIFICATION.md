# QO-MA001 — calculation and source verification

## Source preflight

The only input is the already admitted local PD001 public sample. No download or source-engine repository access was performed.

| Evidence | Observed result |
|---|---|
| Instrument and venue | Binance USD-M Futures, BTCUSDT, 5-minute candles |
| Date and rows | 2026-10-01 UTC; 288 complete, ordered, unique source rows |
| First / last open | `2026-10-01T00:00:00.000Z` / `2026-10-01T23:55:00.000Z` |
| Raw archive | 13,773 bytes; SHA-256 `10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e`; matches exact filename-bound publisher checksum |
| Retained checksum file | 92 bytes; SHA-256 `684be13388dea631957e8685b2afda5e0b0be566f0c3c38ae57dd33960a88961` |
| Extracted source CSV | SHA-256 `77f4af057831db20ac57bfc50fee3c73a63d0b474d21c89e08d51ec1f2588243` |
| Normalized candle rows | Pinned digest `e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb`; the existing browser contract gate recomputed and accepted it |
| Local normalized JSON file | SHA-256 `5a3de8678757fca034c6dad9e430b94ff01b894b22c8e6d2a6364b2aab026e76` at preflight |
| Classification | Static historical market data only; no engine workflow, runtime, order, fill, strategy, PnL, or Replay claim |
| License | Binance public-data terms CC BY-NC-SA 4.0; local attributed noncommercial research only |

The archive/checksum file hashes were computed locally with PowerShell `Get-FileHash`; the exact companion checksum bytes matched the raw archive. `node --test tests/public-market-contract.test.mjs` passed all 10 source-contract checks, including fixed provenance, normalized-row digest, malformed input, and cursor prefix behavior. The new analytics calculator does not rewrite the JSON file or alter any source candle object.

## Independent mathematical expectations

Expected values in tests are hand-derived from the formula definitions in [MARKET_ANALYTICS_CONTRACT.md](MARKET_ANALYTICS_CONTRACT.md):

- Closes 100 → 101 produce a close change of 1 USDT and simple return `101/100 - 1`; the first change/return is `null`.
- Closes 10 through 30 produce SMA10/EMA10 seed 14.5 at bar 10 and SMA20/EMA20 seed 19.5 at bar 20. The next EMA values use their documented recurrence and are compared within `1e-12` for binary64 rounding.
- Twenty consecutive 1% close ratios produce realized volatility `sqrt(20) * ln(1.01)` at the 21st candle, with no annualization.
- Volumes 0 through 20 produce trailing means 9.5 at bar 20 and 10.5 at bar 21; a true zero volume and a flat close produce zero return/volatility without being treated as missing.
- A missing interval resets close returns and rolling windows. The test asserts the true row count remains unchanged and no series bridges the gap.
- Non-finite values, zero/non-positive price denominators, invalid OHLC, unordered/unaligned timestamps, and overflowing derived results fail closed.
- Mutating candles after a cursor does not change any metric in the visible prefix; moving the cursor adds exactly one source row and updates the selected metric row.

## Test results

| Command | Result |
|---|---|
| `node --test tests/market-analytics.test.mjs` | PASS — 10/10 |
| `node --test tests/public-market-contract.test.mjs` | PASS — 10/10 during source preflight |
| `npm test` | PASS — 82/82 JavaScript tests, including analytics, source-integrity, Replay, reporting, and existing monitor regressions |
| `npm run lint` | PASS — exit code 0 |
| `npm run typecheck` | PASS — exit code 0 |
| `npm run build` | PASS — Next.js 16.4.0 production build; `/` static, existing APIs dynamic |
| `py -3 scripts/validate_starter.py` | PASS |
| `py -3 -m unittest discover -s tests -v` | PASS — 24/24 |
| `git diff --check` | PASS — no whitespace errors before commit |

Source tampering and missing-source behavior are tested using in-memory modified copies/fixtures. The retained normalized market JSON and raw archive were not modified during testing.
