# QO-AC001 Mission 1 — Historical Market Data Catalog

Status: **PASS** for the bounded 30-day historical acquisition, catalog contract, local reader, and Market Data workspace integration. This does not close browser/visual acceptance for the campaign.

## Result

The Observatory now admits one fixed Binance USD-M Futures BTCUSDT 5-minute dataset from 2026-09-15 through 2026-10-14 UTC. The catalog has 30 complete daily partitions, 8,640 ordered source candles, zero duplicate rows, and zero missing five-minute intervals.

| Measure | Verified result |
|---|---:|
| Daily partitions | 30 / 30 complete |
| Newly acquired days | 27 |
| Accepted days reused without a new request | 3 (2026-09-30, 2026-10-01, 2026-10-02) |
| Requests for newly acquired data | 54 (archive + checksum per day) |
| Attempts per URL | 1; no retries used |
| HTTP results / redirects | All HTTP 200; no redirects followed |
| Observed candles | 8,640 / 8,640 |
| Missing intervals / duplicate rows | 0 / 0 |
| Retained archive bytes | 408,859 total |
| Extracted CSV bytes | 1,008,992 total |
| Catalog file SHA-256 | `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28` |
| Combined normalized candle SHA-256 | `ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0` |

Every newly acquired archive matched its companion publisher checksum and passed the accepted bounded ZIP, CSV schema, OHLCV, date, ordering, and per-day completeness validators. Existing accepted raw bytes were reused; the 2026-10-01 capture time remains explicitly `UNKNOWN`. Source modification, HTTP observation, local request capture, ingestion, and catalog times remain separate fields.

## Implemented components

- `scripts/acquire_public_market_catalog.py`: exact-host/date-only HTTPS acquisition with redirect refusal, size limits, two-retry ceiling, per-date checkpoints, durable pre-request attempt reservations, verified raw-pair storage, and resumable recovery.
- `scripts/build_public_market_catalog.py`: revalidates all raw pairs, reuses the accepted three dates, checks receipt responses against the request ledger (including capture timestamps and observed headers), emits per-day normalized partitions and a fixed catalog, and refuses changed immutable outputs.
- `docs/contracts/PUBLIC_MARKET_CATALOG_V1.md`: strict dataset scope, provenance, completeness, status, time, licensing, and use contract.
- `src/lib/public-market-catalog-contract.js` and `src/lib/public-market-catalog-adapter.js`: fixed-path reader; pinned raw catalog and normalized partition digests; source, path, row, order, time, and completeness validation; explicit missing/error results.
- `src/app/api/public-market-catalog/route.ts`: local no-store API with no path or source-selection input.
- `src/components/market-data-explorer.tsx`: Market Data now reads the 30-day catalog, shows catalog/source status and per-day evidence, supports the existing Explore and causal market Replay controls, and keeps missing rows explicit.
- `src/lib/market-analytics.js`: the existing analytics input remains strictly bounded and now accepts at most 8,640 rows, matching the 30-day catalog so Explore and Replay do not fail at the former 2,000-row ceiling.
- `tests/test_public_market_catalog_acquisition.py` and `tests/public-market-catalog.test.mjs`: bounded acquisition, crash reservation, fixed-path, checksum, integrity, and missing/malformed/changed-data coverage.

The existing `qo.public-market-multiday.v1` artifact, validator, and 2,000-row maximum remain unchanged. The 30-day catalog is a separate contract and is not admitted to Strategy Replay V1.

## Verification evidence

- `py -3 -m unittest discover -s tests -p test_public_market_catalog_acquisition.py -v` — PASS, 8/8. Includes interrupted-response reservation recovery, exact allowlist, retry ceiling, redirect refusal, checksum/ZIP validation, size cap, and missing interval behavior.
- `py -3 -m py_compile scripts\acquire_public_market_catalog.py scripts\build_public_market_catalog.py` — PASS.
- `py -3 scripts\build_public_market_catalog.py` — PASS; 30 complete days, 8,640 rows, zero missing intervals; combined digest `ec158529...`.
- Acquisition QC over the durable receipt and ledger — PASS; 27 new dates, 54 requests, one attempt per URL, HTTP 200, exact host/effective URL, no redirects; all 30 days complete; archive bytes under the campaign-wide 150 MiB ceiling.
- `node --test tests/public-market-catalog.test.mjs tests/public-market-multiday-contract.test.mjs tests/market-analytics.test.mjs` — PASS, 27/27. Verifies current catalog read and full 8,640-row analytics compatibility, late-cursor no-lookahead across the former 2,000-row boundary, the strict row ceiling, client-side canonical digests, the accepted three-day contract, missing catalog versus missing partition, changed partition bytes, malformed payloads, retained empty/missing/unknown/blocked/error states, rejected undefined `STALE` status, and changed candle/source data.
- `npm run typecheck` — PASS.
- `npm run lint` — PASS, no warnings.
- `git diff --check` — PASS at the QO-AC001 Mission 1 commit checkpoint.

## Limits and residual risks

- No browser automation, screenshots, desktop/mobile visual inspection, keyboard walkthrough, or 125% zoom claim is made. The repository's browser access denial remains in force. Automated contract checks do not establish visual rendering.
- The catalog digest is intentionally pinned to this exact immutable dataset. A later authorized dataset revision must update its contract pin and evidence in a separate reviewed change.
- Current UI admission is limited to the pinned complete catalog. The builder can record incomplete-source `PARTIAL` catalogs, but the UI fails closed until a later catalog digest is reviewed and pinned. Static historical archives do not use `STALE`; no freshness threshold is defined. A missing catalog is `UNKNOWN`; a missing daily partition is an integrity `ERROR`.
- Local path checks reject symlinks and detect replacement during reads but do not eliminate every parent-directory replacement race on Windows. The existing Futures adapter Git metadata/index race was not exercised or changed by this market-data work.
- New requests durably reserve an attempt before network access, but the builder does not independently validate the entire historical ledger's reservation/completion pairing or every sequence transition. The three already accepted legacy request receipts cannot retrospectively prove whether an interrupted attempt preceded their recorded completions; each retained URL has one successful recorded attempt.
- Source terms remain CC BY-NC-SA 4.0 under attributed local noncommercial use only. No public hosting, publication, or commercial redistribution is authorized.
- Engine workflow/research/runtime states remain unchanged. No trading-source repository, protected outcome, credential, wallet, order endpoint, live feed, or collector was accessed or activated.
