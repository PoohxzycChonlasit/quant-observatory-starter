# Multi-day source verification — QO-MD002

## Acquisition boundary

Only the two newly authorized UTC days were requested from `https://data.binance.vision/`. The accepted 2026-10-01 archive was reused from QO-PD001 without downloading or modifying it. The four requests returned HTTP 200 on the first attempt, used the exact requested HTTPS URLs, and followed no redirects. The durable request receipt is `data/acquisition-receipt.json`. The recorded request limits were 10 seconds per request, 30 seconds total per request, 5 MiB per archive, 4 KiB per checksum response, and at most two retries.

Publisher checksum matching establishes that each archive matches its companion checksum file; it does not independently establish market-data accuracy or completeness. Completeness was checked separately from extracted timestamps.

## Per-day evidence

| UTC day | Archive bytes / SHA-256 | Publisher checksum result | Checksum file SHA-256 | Extracted CSV SHA-256 | Rows and coverage | Capture / source time |
|---|---|---|---|---|---|---|
| 2026-09-30 | 13,729 / `07fe062df71b841bbc022c0ecd8d0496ac53bb5099c82ab9df199ee1374b1afe` | MATCH | `1204cdd1d153eda6abfecd867642c2b17230f000ffaa9916f1d4b98b34a35b4d` | `e97e88df8fc5846644883db897defbedc80e57d71cf3843859bcb54c2b3b94ca` | 288/288; ordered; zero duplicates; zero missing; 00:00–23:55 UTC | Archive captured 2026-10-16 12:11:38.767Z; checksum 12:11:38.903Z; source `Last-Modified` 2026-10-01 09:37:24Z |
| 2026-10-01 | 13,773 / `10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e` | MATCH; accepted QO-PD001 evidence reused | `684be13388dea631957e8685b2afda5e0b0be566f0c3c38ae57dd33960a88961` | `77f4af057831db20ac57bfc50fee3c73a63d0b474d21c89e08d51ec1f2588243` | 288/288; ordered; zero duplicates; zero missing; 00:00–23:55 UTC | Original archive/checksum capture time is `UNKNOWN`; no new request was made. Source `Last-Modified` 2026-10-02 09:20:12Z |
| 2026-10-02 | 14,036 / `2a492563746eba6c3689b90c00a081bfce3ceab86a06493e80f22c4d55e8c7ea` | MATCH | `08a44ce37d64a18ebe83ee1b7eb5e1307314134c4b9b509227dddea5ba0bf3e1` | `14dc88dd66d78f44b73daa9243d62e35d539ace64d26adb0ba4b32aefb599c73` | 288/288; ordered; zero duplicates; zero missing; 00:00–23:55 UTC | Archive captured 2026-10-16 12:11:39.046Z; checksum 12:11:39.187Z; source `Last-Modified` 2026-10-03 08:50:51Z |

Exact archive and `.CHECKSUM` URLs follow the fixed Binance pattern and are recorded per day in `data/acquisition-receipt.json` and in the normalized contract. For example, the new September archive is `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-09-30.zip`; its checksum URL appends `.CHECKSUM`. The October 2 URLs substitute `2026-10-02` in the same path.

The four newly requested URLs were exactly:

- `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-09-30.zip`
- `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-09-30.zip.CHECKSUM`
- `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-10-02.zip`
- `https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-10-02.zip.CHECKSUM`

The original October 1 accepted normalized-row digest is `e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb`. No new source capture timestamp is asserted for that day.

## Combined result

- Observed rows: 864 of 864 expected, exactly 288 for each UTC day.
- Ordering: strictly increasing, with a five-minute delta across both midnight boundaries.
- Duplicate intervals: 0. Missing intervals: 0. No candle was filled or interpolated.
- Per-day normalized candle digests: Sep 30 `c67acd0db86834431508fd40fa026ea2c82c6d7e636e651ef7825eab49b46cd9`; Oct 1 `e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb`; Oct 2 `27c315b648c6aa4097912a97e103628f3c25373002b2d2f63fc5c1c7fa11b4fd`.
- Combined normalized candle digest: `8996cf1c50c31dba4a1e06e818b340322d957a0969134f39bef687a79c49a8ab`.
- Combined artifact: `src/data/public-market/btcusdt-5m-2026-09-30--2026-10-02.json` (331,820 bytes; file SHA-256 `24f0539a321da850070b054f4619dae790956f2f98fe3d13aca4268776bca7c7`). Its recorded transformation time is 2026-10-16 12:16:37.853Z; that is not source-capture time.

Raw archive and checksum files for the two newly acquired days are retained in `data/raw/`. The transform refuses redirects or non-allowlisted source identity, checksum mismatch, unsafe ZIP members, corrupt CRCs, unexpected CSV schema, invalid timestamps, duplicates, invalid OHLCV, and changed local bytes. It does not perform network access.
