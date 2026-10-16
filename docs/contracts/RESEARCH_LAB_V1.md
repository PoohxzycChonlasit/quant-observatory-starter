# Offline Research Lab V1

Status: QO-AC001 Mission 3 contract. This is an Observatory-local hypothetical simulator. It is separate from Market Data's market-only Explore/Replay and from production Strategy Replay V1.

## Admitted input and provenance

- The only admitted input is the complete, fixed Binance USD-M Futures `BTCUSDT` five-minute catalog for 2026-09-15 through 2026-10-14 UTC, with the exact catalog SHA-256 `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28` and normalized candle SHA-256 `ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0`.
- The catalog reader revalidates the fixed local catalog and each normalized day partition before a run. The Lab then pins the exact 30 source days, exact source/archive/checksum URLs and byte/candle hashes, per-day normalized paths, source license/use scope, row counts, interval, symbol and evaluation period into the run.
- Caller input may contain only the versioned configuration. It cannot select a filesystem path, market source, candle array, engine, strategy artifact, or execution endpoint. There is no network access or market collector in the Lab route.
- Static historical archives do not define a freshness threshold. The Lab uses `AVAILABLE` for the admitted immutable catalog, `UNKNOWN` when the catalog is absent, and `ERROR` when source bytes or validation fail; it does not invent a source timestamp or mark this static history `STALE`.
- Source terms are CC BY-NC-SA 4.0 under the accepted attributed local noncommercial research scope. Publication and commercial redistribution are outside authorization.

## Strategy and calculation semantics

- Output schema: `qo.research-lab-run.v1`; request schema: `qo.research-lab-request.v1`.
- Strategy identity: `qo.hypothetical.sma-crossover` version `1.0.0`. The only strategy is a long-only fast/slow close-price SMA crossover. The first complete SMA pair establishes state without a signal. A crossover is compared only after one more completed close.
- The fixed run uses all 8,640 admitted candles. Input timestamps must be canonical UTC, exactly five-minute contiguous, and have valid OHLCV. Gaps, malformed candles and insufficient warm-up fail closed; no missing candle is synthesized.
- Signals are created at a completed candle close. A pending fill executes at the next observed candle open. Since input gaps are rejected, this is the immediately following five-minute open. A final-candle signal stays explicitly unfilled.
- Event order is: pending fills at open; current close mark; risk evaluation; then a new signal. There are no same-close fills.
- Initial hypothetical cash is 10,000 USDT. The position is long-only, unleveraged, and sized as a configured 1%–25% fraction of marked equity at the next open. Buys are cash-funded and affordability includes the fee.
- Fees and adverse slippage are configurable from 0–100 basis points per fill. Slippage is applied to the observed open and may place a hypothetical fill outside that candle's OHLC range. These are assumptions, not venue execution evidence.
- Drawdown is close-marked portfolio equity peak-to-trough drawdown. A configured 2%–50% threshold schedules a full exit at the next observed open and permanently halts entries. The threshold is a trigger, not a guaranteed maximum loss.
- Any remaining position is valued at the last observed close. No same-close liquidation or exit fee is invented. Funding, order-book depth, bid/ask, queue priority, latency, liquidation and intrabar path are unavailable from OHLCV and are not modeled.
- The chronological split is 70% exploratory / 30% forward segment. Holdings and state carry through the boundary; the latter is visibly unsealed and is not independent out-of-sample validation. Four nearby period variants and up to nine fee/slippage combinations are reported without ranking or automatic parameter selection.
- Results are always labeled `HYPOTHETICAL_OFFLINE_SIMULATION`. They are not realized PnL, an engine backtest, a live result, or a profitability claim.

## Reproducibility and validation

- `run_id` is SHA-256 over classification, dataset identity and hashes, period, strategy identity/version, configuration, execution-model version and split policy.
- `output_sha256` is SHA-256 over the canonical JSON of the complete output. Numeric outputs use IEEE-754 calculations and are rounded to ten decimal places before persistence.
- Both digests are unkeyed self-consistency checks. They detect accidental changes when recomputed against a retained run; they are not signatures, trusted timestamps, or tamper-proof evidence against the local machine owner.
- Stored records are validated against exact nested keys and the fixed schemas, provenance, configuration, time ranges, signal/fill timing, fill arithmetic, cash/position reconciliation, risk event, daily series, split and sensitivity grid before the API returns them. A changed output digest alone cannot make an unsupported nested field valid.
- A passing hash verifies consistency with the admitted local bytes and simulator output, not correctness or warranty of the original publisher's market data.

## Local request and storage boundary

- The Node.js API accepts same-origin writes only when the request origin and destination are the same loopback HTTP origin; `Origin` is mandatory. JSON request bodies are bounded to 4 KiB and contain exactly `schema_version` and the fixed config object.
- GET reads only the fixed run store. Run IDs must be 64 lowercase hexadecimal characters. Responses are `no-store` and include `X-Content-Type-Options: nosniff`.
- Persistence is isolated to `.qo-runtime/research-lab/runs/` under the Observatory repository. The store is capped at 20 records, 2 MiB per record, and 20 MiB total; it does not delete older runs automatically. Writes use a unique temporary file, fsync, and rename. Reads use bounded, fatal-UTF-8 decoding, strict JSON/schema/digest checks and file identity checks.
- The local file store is controlled by the same machine account. Fixed paths, symlink checks and metadata checks reduce risk but do not eliminate a concurrent Windows parent-directory replacement race or provide protection against a privileged/local owner who can rewrite both data and hashes.
- A computed run whose persistence fails is reported as `computed_not_saved`; it is not represented as retained evidence.
- M6 adds `qo.research-lab-backup.v1`; the strict bundle validates all stored run manifests and limits before an append-only restore. Conflicts are rejected and there is no automatic deletion. See `docs/contracts/RESEARCH_LAB_BACKUP_V1.md`.

## Verification coverage and limits

`tests/research-lab.test.mjs` covers fixed-source admission and repeatability, nested schema drift, causal signals, next-open fills, fees/slippage, final unfilled signals, risk-stop scheduling, period-end marking, invalid/gapped input, changed source data, request boundaries, and store idempotence/corruption/size states. A symlink test is skipped when Windows denies symlink creation. Browser visual, keyboard, 375px, 125% zoom, and production-build checks are campaign-level pending work; no screenshots or browser observation are claimed here.
