# QO-MD002 mission report — Multi-Day Historical Market Analytics

## Verdict

**PARTIAL.** The bounded public-source acquisition, 864-row transformation, fixed provenance contract, cross-day analytics, date navigation, causal playback implementation, regression gates, and production build pass. Required new-interface browser acceptance is `UNVERIFIED`, so the mission does not meet the visual acceptance criterion for `PASS`.

## Scope and repository state

- Executed QO-MD002 only. No later mission was started.
- Preflight branch: `main`; preflight HEAD: `ec02fb14fa6543107bdbdfa736174dd0bd146a97`; working tree was clean.
- Closeout is committed locally on `main`; the tree is clean after commit. The exact resulting commit is the final repository `HEAD` reported with this closeout.
- QO-M060 remains `PARTIAL`. Strategy Replay V1 production source allowlists remain empty. Engine workflow/research/runtime status is unchanged.
- The existing `qo.public-market-candles.v1`, its accepted 2026-10-01 normalized JSON, raw archive, and checksum were not modified.

## Source evidence

Only these four URLs were newly requested, all over HTTPS from `data.binance.vision`, returning HTTP 200 on the first attempt, with no redirects:

- `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-09-30.zip`
- `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-09-30.zip.CHECKSUM`
- `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-10-02.zip`
- `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-10-02.zip.CHECKSUM`

| UTC day | Archive SHA-256 | Publisher checksum file SHA-256 | Extracted CSV SHA-256 | Rows |
|---|---|---|---|---:|
| 2026-09-30 | `07fe062df71b841bbc022c0ecd8d0496ac53bb5099c82ab9df199ee1374b1afe` | `1204cdd1d153eda6abfecd867642c2b17230f000ffaa9916f1d4b98b34a35b4d` | `e97e88df8fc5846644883db897defbedc80e57d71cf3843859bcb54c2b3b94ca` | 288 |
| 2026-10-01 | `10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e` | `684be13388dea631957e8685b2afda5e0b0be566f0c3c38ae57dd33960a88961` | `77f4af057831db20ac57bfc50fee3c73a63d0b474d21c89e08d51ec1f2588243` | 288 |
| 2026-10-02 | `2a492563746eba6c3689b90c00a081bfce3ceab86a06493e80f22c4d55e8c7ea` | `08a44ce37d64a18ebe83ee1b7eb5e1307314134c4b9b509227dddea5ba0bf3e1` | `14dc88dd66d78f44b73daa9243d62e35d539ace64d26adb0ba4b32aefb599c73` | 288 |

October 1 reuses the accepted PD001 artifact and was not downloaded again. Its original archive/checksum capture time remains `UNKNOWN`. Across all three days, 864 of 864 five-minute intervals are present, ordered and unique; there are zero missing intervals and zero duplicates. The normalized per-day digests are Sep 30 `c67acd0db86834431508fd40fa026ea2c82c6d7e636e651ef7825eab49b46cd9`, Oct 1 `e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb`, and Oct 2 `27c315b648c6aa4097912a97e103628f3c25373002b2d2f63fc5c1c7fa11b4fd`. Combined normalized row SHA-256: `8996cf1c50c31dba4a1e06e818b340322d957a0969134f39bef687a79c49a8ab`.

The raw source request receipt, acquisition metadata and complete verification table are in [MULTIDAY_SOURCE_VERIFICATION.md](MULTIDAY_SOURCE_VERIFICATION.md). A publisher checksum match establishes file consistency with the companion checksum file; it is not independent evidence of market accuracy, completeness or a publisher warranty.

## Implemented components

- `scripts/ingest_public_market_multiday.py`: offline, fixed-path transformation with SHA-256 pins, publisher filename binding, strict one-member ZIP/CRC/path/size controls, exact CSV schema, UTC/time ordering, duplicate and OHLCV checks, coverage reporting, and bounded rows. It fails on missing local input and never fetches data.
- `qo.public-market-multiday.v1` in `src/lib/public-market-multiday-contract.js`: exact source pins and manifests, count/coverage/time semantics validation, combined and per-day normalized digest verification, and explicit loading/missing/error/ready read states.
- `src/lib/market-chart-window.js`: causal chart window bounded to 288 source-time slots, retaining blank positions for missing intervals.
- `.gitattributes` protects raw `.CHECKSUM` bytes from newline conversion and keeps the normalized multi-day JSON on LF so recorded artifact hashes remain reproducible on Windows.
- `src/components/market-data-explorer.tsx` and `src/app/globals.css`: three-day coverage and date navigation, previous/next day controls, continuous cursor/playback, source-time day boundaries, chart window status, cursor-prefix metrics, and expandable evidence for each archive. Existing controls, palette tokens and pixel-inspired styles remain.
- Added Python and JavaScript contract, chart-window, cursor, gap, archive-safety, and calculation regression coverage. `qo.market-analytics.v1` calculation logic itself was not changed.
- Added project-status and integration-matrix entries. Strategy Replay and engine statuses were not changed.

## Calculation verification

The actual verified rows immediately before and after 2026-10-01 00:00 UTC differ by exactly 300,000 ms. Tests verify close change, simple return, SMA10/20, SMA-seeded EMA10/20, 20-return unannualized realized volatility, and 20-candle mean volume continue across midnight. A synthetic missing 00:00 candle verifies that the 00:05 candle resets rolling calculations. Cursor tests at rows 287, 288, and 863 verify that candles and metric calculations do not expose future rows. No synthetic values are rendered as source data.

## Verification results

All required commands completed successfully:

| Command | Result |
|---|---|
| `npm test` | PASS — 91 tests, 0 failures |
| `npm run lint` | PASS — no errors or warnings |
| `npm run typecheck` | PASS |
| `npm run build` | PASS — Next.js production build completed |
| `py -3 scripts/validate_starter.py` | PASS — required docs, design hash, roles, mission DAG and safe defaults |
| `py -3 -m unittest discover -s tests -v` | PASS — 31 tests |
| `git diff --check` | PASS — no whitespace errors |

The exact Oct 1 raw archive, checksum and normalized JSON hashes were rechecked and still match the accepted values. `git diff` contains no Replay contract/allowlist or engine repository changes. The new raw files and generated JSON hashes are listed in `MULTIDAY_SOURCE_VERIFICATION.md`.

## Browser and owner acceptance

No browser UI run or screenshot was made for the new MD002 interface. Browser policy prohibited retrying denied automated access or switching to alternate automation; therefore desktop, Light/Dark, 375 px mobile, actual 125% zoom, date navigation, playback behavior and visual error-panel readability remain `UNVERIFIED` in a browser. Automated contracts, calculation tests, typecheck, lint and production build pass, but do not substitute for browser observation.

The owner's previously reported Mobile 375×812, Edge 125% zoom, and source-error-panel checks are recorded as `REPORTED PASS · OWNER_ATTESTATION_ONLY` in [OWNER_QA_ACCEPTANCE_ADDENDUM.md](OWNER_QA_ACCEPTANCE_ADDENDUM.md). No screenshot, browser version, independent measurement or timestamp was provided. These observations do not update QO-MA001, QO-VA001 or QO-QA002 historical reports. Owner-run MD002 steps are in [UI_ACCEPTANCE_REPORT.md](UI_ACCEPTANCE_REPORT.md).

## Safety, license and residual risks

- The existing accepted source terms evidence is CC BY-NC-SA 4.0. Attribution and noncommercial restrictions apply. Commercial redistribution, public hosting or sale of the new dataset is not authorized.
- No trading source repository, dataset registry, protected outcome, credential, wallet, account, live collector, WebSocket, order path, backtest or strategy-replay admission was accessed or activated. No source engine was modified.
- Engine runtime and research results remain `UNKNOWN`; QO-M060 remains `PARTIAL`; Replay V1 allowlists remain empty.
- This is a static three-day sample and cannot establish current market state, strategy performance or long-term market behavior. The original October 1 raw capture time remains `UNKNOWN`.
- The pre-existing Futures Git metadata/index race remains documented and unmodified; MD002 did not exercise the Futures adapter.
- Browser acceptance is the completion blocker for a full `PASS`.

## Next bounded action

Have the owner run the MD002 UI acceptance steps and provide actual browser/version, viewport/zoom observations, and screenshots if available. Until that review exists, keep this mission `PARTIAL`. No subsequent mission is authorized by QO-MD002.
