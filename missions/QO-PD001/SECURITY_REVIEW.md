# QO-PD001 — Security and data-safety review

## Boundaries checked

- Only the Observatory repository was edited. No Futures, Polymarket, or OV1 trading repository was opened or changed for this mission.
- The only data download was one public ZIP and its publisher checksum from the exact approved `data.binance.vision` URLs. No redirect was followed. No REST market polling, WebSocket, collector, account, credential, wallet, order, source-engine code, backtest, protected outcome, or gated dataset was accessed or activated.
- The raw source is stored only in `missions/QO-PD001/data/raw/`; the transformed static contract is stored in `src/data/public-market/`. Nothing was copied to the application's `public/` web root. No production network endpoint or scheduled/background process was added.
- Engine workflow, research, freshness, and runtime fields remain unchanged. The static public archive's availability is not represented as a live market feed, engine state, or strategy Replay dataset. Replay V1 allowlists remain empty.

## Input and integrity controls

- Bounded the HTTP response to 5 MiB, used connect and total timeouts, and limited retries to two. Compared exact effective URLs against the allowlisted HTTPS URLs and required HTTP 200 before accepting downloaded bytes.
- Verified the exact downloaded archive SHA-256 against the official companion file, including the expected archive filename binding.
- ZIP inspection requires one exact expected CSV member, regular-file type, no absolute/traversal/backslash/drive path, no encryption or symlink, supported compression, bounded compressed and extracted bytes, bounded ratio, and valid CRC. No general-purpose archive extraction path is used.
- CSV parsing requires the exact 12-column header, exact field count, supported timestamps, range-checked numeric fields, valid OHLC relationships, strict ascending unique 5-minute opens, correct inclusive source close convention, and a row cap. Missing intervals are disclosed; duplicates, malformed rows, changed checksum bytes, or unsupported schema fail closed.
- The app validator binds the contract to the fixed Binance host, exact URL/member, verified publisher digest, raw relative storage path, captured source `Last-Modified`, transform version, market identity, and timestamp semantics. It validates each candle, then recomputes a separately pinned SHA-256 over the normalized candle values before displaying them. The browser does not recompute the raw ZIP hash; the ingester's output and preserved raw bytes provide that check.

## Presentation controls

- Browser state exposes `loading`, `missing` (`UNKNOWN`), and validation `error` states without substituting sample rows.
- Playback exposes only the candle prefix through the selected cursor and uses the current source candle for OHLCV inspection. Future candle values are withheld from the rendered chart and inspector.
- The interface explicitly excludes bot replay/backtest, runtime, signals, orders, fills, PnL, and live status. Terms attribution is preserved with the local artifact.

## Scope deviation

The official Binance README and terms document were read on `github.com` during preflight. Although they are official documentation and Phase A requests those documents, `github.com` is outside the mission's explicit public-network allowlist of `data.binance.vision`. This is recorded as a network-scope deviation. The data acquisition itself used only the two exact approved `data.binance.vision` URLs; no further off-host lookup occurred during acquisition.

The source is governed by the published CC BY-NC-SA 4.0 terms. This local noncommercial repository use retains attribution. Commercial reuse or public redistribution would need a separate rights review and is outside authorization.

## Residual risks

- Binance provides the public data as-is and does not guarantee accuracy or completeness. The archive is verified against Binance's companion checksum, not independently cross-checked against an exchange ledger.
- The UI bundle contains this single public daily dataset. It is not deployed or published by this mission; future publication or commercial use requires separate authorization and license review.
- The inherited Futures adapter Git metadata/index race remains documented in the integration matrix and was not exercised. The existing local report/mission parent-path replacement limitation remains. PD001 does not change either adapter.
- No frame-rate, memory, or 125% browser zoom measurement was made.
