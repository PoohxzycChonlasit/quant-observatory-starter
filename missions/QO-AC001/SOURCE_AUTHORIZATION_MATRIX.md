# QO-AC001 — Source Authorization Matrix

This matrix records the campaign’s current read boundaries. A listed project or source identity does not itself authorize access. Existing approved adapters remain fixed; new source paths require a separate future owner authorization.

| Source / data | Authorized surface | Purpose | Status and limits |
|---|---|---|---|
| Futures engine | Existing M020 fixed source adapter only | Existing workflow-document status | Keep current root, artifact, and validation. Do not inspect additional source paths, source runtime, outcomes, credentials, or adjacent repositories. Workflow evidence does not prove runtime or performance. |
| Polymarket engine | Existing approved README/schema integrity adapter only | Existing document evidence | No runtime data workspace, event instances, protected outcomes, or adjacent repositories. Current workflow, research, freshness, and runtime remain `UNKNOWN`. |
| OV1 engine | No approved repository identity or read surface | Preserve unknown source state | Do not search for or open a new engine path. Source identity/status remain `UNKNOWN`. |
| Binance historical market data | `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/` | USD-M Futures BTCUSDT 5-minute archives dated 2026-09-15 through 2026-10-14 | Exact host only; no redirects to another host; one acquisition at a time; maximum two retries per URL; at most 30 daily archives. Reuse the three retained verified dates. Archive and extracted member each at most 5 MiB; per-day rows at most 2,000. Preserve publisher checksum and exact request/byte provenance. |
| Local public-market artifacts | Fixed Observatory mission/data locations | Normalize, catalog, and analyze the authorized archives | Local only. Keep acquisition, source observation, transform, and catalog-check times distinct. Missing dates/gaps remain visible. Accepted source terms are CC BY-NC-SA 4.0 for attributed noncommercial local use; no publication/commercial redistribution. |
| Strategy Replay V1 sources | Existing empty production allowlists | None in this campaign | Preserve empty `futures`, `polymarket`, and `ov1` allowlists. Public candles and hypothetical Lab output are not engine Replay evidence. |
| Tests | In-memory synthetic fixtures | Contract/regression coverage only | Never display fixtures as real engine, trading, or market evidence. |
| Engine evidence v1 | No production source path; compiled source path lists are empty for all three engines | Future static read-only export contract and request record | The approval manifest is currently empty and is metadata only. Manifest entries cannot enable reads or modify Strategy Replay allowlists. Any source instance requires fresh owner authorization and a separate code-owned exact allowlist update. |
| Network | Exact Binance host and path above only | Bounded historical archive acquisition | No other host, live API, WebSocket, account/API endpoint, paid action, or redirect escape. |
| Filesystem | Observatory repository and its explicitly listed mission/data folders | Implementation, local evidence, and isolated research results | No source trading repository, protected/restricted data, credential/wallet locations, or broad filesystem discovery. |

## Provenance rules

Store exact source URL and effective URL, observed HTTP status and redirect fact, source headers if returned, observed retrieval time, publisher checksum bytes/hash, raw archive size/SHA-256, extracted member name/size/SHA-256, schema and row validation, daily completeness/gaps/duplicates, normalized rows/digest, and transformation version. An unavailable or malformed source stays missing/`UNKNOWN` or `ERROR` as appropriate; no source timestamps or runtime status are invented.

## QO-AC001 Mission 1 observed use

The authorized Binance surface was used once for 27 missing dates, with one archive and one checksum request per date. The three previously accepted dates were reused. All 54 new responses were HTTP 200 from the exact allowlisted host/effective URLs with redirects refused; all per-URL attempt counts were 1. The resulting fixed catalog SHA-256 is `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28`, containing 30 complete days and 8,640 source rows with zero gaps. Detailed source evidence is in `missions/QO-AC001/DATA_CATALOG_REPORT.md` and `missions/QO-AC001/data/catalog.json`.

The three engine source permissions and empty Replay V1 source allowlists are unchanged. The catalog is local public market history; it is not engine, strategy, execution, or runtime evidence.
