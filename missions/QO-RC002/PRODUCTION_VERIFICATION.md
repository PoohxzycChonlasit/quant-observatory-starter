# QO-RC002 — Production verification

## Source and dataset integrity

The independent read-only byte audit found no digest or length mismatches in the fixed BTCUSDT USD-M Futures 5-minute catalog.

| Check | Result |
|---|---|
| Catalog SHA-256 | a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28 |
| Normalized daily partitions | 30/30 match each catalog day_data_sha256 |
| Retained ZIP archives and CHECKSUM files | 30/30 pairs match catalog byte lengths and digests |
| Publisher checksum contents | Each checksum names the matching archive and digest |
| Dataset | Binance USD-M Futures BTCUSDT, 5-minute candles |
| Period | 2026-09-15 00:00 UTC through 2026-10-15 00:00 UTC exclusive |
| Candles | 8,640 ordered rows; 30 complete UTC days; zero missing or duplicate intervals |
| Canonical normalized-candle digest | ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0 |
| License and scope | CC BY-NC-SA 4.0; attributed local noncommercial research |

The 30 exact normalized partition digests are:

    2026-09-15 c8c5006f11c9def007ccf719888e7f128e4317b4f100cb96fc2b34ec1035f89a
    2026-09-16 1c1d2f6e363fc37800e81a78b86771b806802c048548707414a5e06721497212
    2026-09-17 1da7894a9adfed6419297fb71e74139b16634dce0adf084f067b446fee8fbc56
    2026-09-18 4004eadb11b1750e496edb19154ef229a1f4db9126829204c40ec0fb3fb1d39e
    2026-09-19 a48b2ae833ff67d99256fbf05a9d81a626bd54eca72ff338dce917e1df6f331b
    2026-09-20 b155e98ab1dabeaa8e0e2e4c13172570da05d29e5a11952e6cdaaa65791aace6
    2026-09-21 c04198c68da1c97196f54eb447be51a9b7843f2900054a92fefc7f1b46bd1197
    2026-09-22 1a8fbc8860428b7cb78a2768faf3fbd25d0e2d104bb0d0a5d232a358f517cd22
    2026-09-23 c95e096316f29e1edfdbf2f5dd3786dc6f974dad6d338203bf2ff8f46fe5946e
    2026-09-24 3769d98fa02d9768f6735bf11ebe318a38158199bf6033a6e73898274051745d
    2026-09-25 aa16f1e9ec6c669b8fdbfb585f725bc4fc0858f127a034df3381dc715d717f57
    2026-09-26 22c6ee79fedd47d63a4cf21e591123b1d24c4baa06f26792207085483db0eb7b
    2026-09-27 0eaaf76eb384c41622d29275628471351bf5dfee8f10231a1c1896af2e3e2f77
    2026-09-28 c78cd8b982f09793c04236a7b5048483036da4d7c5d27c359b450f984172d2ac
    2026-09-29 86dfc8dc4bdf88b0def4b451920da53cf6c3800f26d721d4137c757c88ed701f
    2026-09-30 e8068326a878eb78069f30a7cf908a04f851434358da5e7d23f90142b9124fb0
    2026-10-01 b2b9f1af6a09213761de8619507d87b4e32a8cb0e8ad3fcdfc355e733331bc7c
    2026-10-02 3f6360bb335847d385be60a346cb6aadff8521421b7677044a40ed02a63b852c
    2026-10-03 d35323e50c3cd3d647668e2b40a0ab98ca4166b5e246545a7a148b30197fbdbe
    2026-10-04 f03911efd54483cb5c3c93dc1db6b0e880aa58e37270de621eb3d036e07a5c99
    2026-10-05 38e8090bdf1d956f54ca0467ead4bd38f7fcac8cd8ba6fa73cb1011486316a3a
    2026-10-06 9ed851ddc9435aede71c22c76d47f960e940bfdddae700bec9eb2daf6025b123
    2026-10-07 a8894443f81fcaf9523e04abf889a032bf134374454a3fab2c40869eea5283ce
    2026-10-08 cb2c9af256e8e27708bd018088712bb0773840cbe079035cce11d7c1e1c2e3f1
    2026-10-09 0e1e37f8fc9a41c9e07ecbcf5e3fb7dce23d6e6313f799248446668b98771c9e
    2026-10-10 47303dd3fc7f5c099b6d7573d021329b7ee7d2259548cc0ad139fa350df8fba2
    2026-10-11 bb7fe9442fe63320e50023ac6dde8c600bafdee4ddbe76043d67a726e44c98b8
    2026-10-12 c868641dee0dd93677a2cab7afe99d7bbba90af1b75a0a2cf7aed56ac1ef7671
    2026-10-13 2df875af488bf19ed0b3de23d4ce3810c9453e19628c79feddffd59928ef24b3
    2026-10-14 a3d7ebdca64c9440fc7c786c0b7dbfe43f0d8fb8d5aa2749c19e762567afc48e

### Windows checkout byte preservation

The first Windows worktree audit found that Git had converted line endings in 27 retained QO-AC001 `.CHECKSUM` files. The normalized partitions and archive bytes remained unchanged, but those checksum files no longer matched their catalog-pinned byte lengths and hashes. This was a verified release-blocking checkout-integrity issue. The narrow Observatory-local fix adds `missions/QO-AC001/data/raw/** -text` to `.gitattributes` (commit b804a2ad60a4ef445feb0535d3258e9cb9b0006e), then rematerializes only those 27 checksum files from the canonical checkout. No candle values, archives, catalog metadata, or source-engine repositories were changed. A repeat byte audit in the final release worktree found zero mismatches across all 30 normalized partitions, 30 ZIP archives, and 30 checksum files; the catalog SHA-256 remains a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28.

The accepted catalog records 27 newly acquired days and three reused days: 2026-09-30, 2026-10-01, and 2026-10-02. Reused bytes match the pinned archive/checksum digests, but those days have no new campaign response receipts. The 2026-10-01 capture time remains UNKNOWN. Static archives have no approved freshness threshold, so they are not labeled STALE.

Canonical evidence is in missions/QO-AC001/data/catalog.json, missions/QO-AC001/data/normalized/, missions/QO-AC001/data/raw/, docs/contracts/PUBLIC_MARKET_CATALOG_V1.md, and missions/QO-AC001/DATA_CATALOG_REPORT.md. The catalog digest binds per-day source and partition metadata. The release worktree’s local reader returned AVAILABLE for the pinned catalog.

## Build and local runtime

The production build completed from clean source revision b804a2ad60a4ef445feb0535d3258e9cb9b0006e. The Next BUILD_ID and runtime build identity both equal 88cbfebb-26af-4c09-a8c5-4d45f5e42510. The build emitted the static Overview page and dynamic APIs for build identity, Futures workflow status, global status, mission center, public catalog, reports, and Research Lab/backup/report.

At runtime, GET /api/build-identity returned VERIFIED, source revision b804a2ad60a4ef445feb0535d3258e9cb9b0006e, dirty_at_build=false, version 0.1.0, port 3101, and the spawned Next child PID. The server printed READY for http://127.0.0.1:3101. The final production API smoke was stopped with Ctrl+C in its foreground console. The listener and recorded runner PID (28872) were absent afterward, and port 3101 was free, but the launcher left its versioned lock without a `runner_exit` event. The authorized recovery command `npm run qo:recover-lock -- --port 3101` removed that stale lock after rechecking the PID and port; it terminated no process. Final status reported lock ABSENT and port FREE.

One bounded default Research Lab API run was saved in this release checkout to verify production persistence. It is HYPOTHETICAL_OFFLINE_SIMULATION, uses the fixed 8,640-candle catalog, and has run ID 3372e8d042385917a56001a8aad977bce7139117bae9f866665baaafe13abb79 and output SHA-256 0d227ce70aa6017780255b03dbaf81dbdbab174a536f3beaab0d8443da96224c. It contains 354 hypothetical fills, not engine or live trading outcomes.

## Exact regression checks

| Command | Result |
|---|---|
| npm ci --no-audit --no-fund | PASS; 337 packages installed from lockfile; peer warnings noted above |
| npm test | PASS; 179 total: 178 passed, 0 failed, 1 skipped because this Windows account could not create the symlink fixture |
| npm run lint | PASS; exit 0 |
| npm run typecheck | PASS; exit 0 |
| npm run build | PASS; isolated production build and verified BUILD_ID |
| py -3 scripts/validate_starter.py | PASS |
| py -3 -m unittest discover -s tests -v | PASS; 39 tests |
| git diff --check | PASS; exit 0 on the clean final-source worktree |

Build lifecycle timestamps differ by about 14 seconds. CPU and memory were not measured.

## Production API smoke

All requests were sent to the isolated loopback release process. No browser E2E result is implied.

- GET /api/build-identity — 200, VERIFIED, correct build/source/port.
- GET /api/global-status — 200, all three projects. Futures workflow CLOSED with research/freshness/runtime UNKNOWN; Polymarket overall UNKNOWN with source validation VERIFIED; OV1 source identity and dependent statuses UNKNOWN.
- GET /api/public-market-catalog — 200, 30 days and 8,640 candles with the catalog and candle digests above.
- GET /api/research-lab — 200, fixed source AVAILABLE. Default bounded POST — 201 saved; GET by run_id — 200 with matching run/output digests.
- GET /api/research-lab/report?run_id=… — 200, 95,852 UTF-8 bytes; report contains the hypothetical label, catalog digest, and UNKNOWN creation time.
- GET /api/reporting-workspace — 200, 37 fixed records. Digest-bound preview and download of QO-AC001-M09 each returned 200 and 6,991 bytes, matching index SHA-256 d4e983d846f3367c9428ffe95e29e548aabaac490e00e7d34d535caa9b65704b.
- GET /api/research-lab/backup — 200 with the saved local run. Same-origin POST of the exact exported JSON returned 200 and recognized the already-present run idempotently. Cross-origin restore returned 403, RESEARCH_LAB_ORIGIN_BLOCKED.
- GET /api/mission-center — 200, schema v2 and nine fixed mission records. Its existing campaign remains QO-FULL-WEB-COMPLETION-001 / PLANNED with QO-FW001 PARTIAL; QO-RC002 is not registered in that existing mission index.

The first restore probe reserialized the response through PowerShell and was rejected as invalid. Posting the exact JSON returned by the export endpoint passed, exercising the real export/restore payload without altering the saved run.
