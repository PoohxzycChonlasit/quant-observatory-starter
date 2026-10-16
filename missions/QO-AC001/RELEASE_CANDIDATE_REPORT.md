# QO-AC001 Mission 9 — Release Candidate Report

Status: **PARTIAL**

## Release scope

This release candidate covers the local Quant Observatory research workstation inside the authorized Observatory repository. It does not claim engine-source completeness, browser acceptance, trading readiness, source-engine runtime, or live order capability.

| Area | Current classification | Evidence / limit |
|---|---|---|
| Local market research | `WORKING_VERIFIED` for fixed historical data, causal analytics and contract-level workflows. | `DATA_CATALOG_REPORT.md`, `MARKET_ANALYTICS_REPORT.md`, and the fixed 30-day Binance catalog. Local noncommercial CC BY-NC-SA 4.0 use only. |
| Offline Research Lab | `WORKING_VERIFIED` for deterministic hypothetical simulation, strict validation and bounded persistence. | `RESEARCH_LAB_VERIFICATION.md`; outputs remain `HYPOTHETICAL_OFFLINE_SIMULATION`. |
| Three engine sources | `SOURCE_INTEGRATION_BLOCKED` / `UNKNOWN` by project and evidence field. | `SOURCE_AUTHORIZATION_MATRIX.md`; no new engine path was read. Futures workflow-document-only, Polymarket README/schema-integrity-only, OV1 identity UNKNOWN. |
| Strategy Replay V1 | `SOURCE_BLOCKED` / `PARTIAL`. | Production source allowlists remain empty. Public candles and Lab results do not qualify as engine Replay evidence. |
| UI and browser acceptance | `VISUAL_ACCEPTANCE_PENDING`. | The active policy denies browser automation and alternate control surfaces; no screenshot, Light/Dark, mobile, zoom, or keyboard-only claim is made. |
| Local operations | `WORKING_VERIFIED` for isolated production build/start/API/stop; root launch remains `BLOCKED`. | The final isolated build reported `BUILD_VERIFIED` and `READY`; report, backup, same-origin restore, and cross-origin rejection passed. Root port 3003 and its existing build output were left untouched. |

## Required release checks

| Command or check | Result |
|---|---|
| `npm test` | PASS — 178 passed, 0 failed, 1 skipped (Windows symlink fixture unavailable). |
| `npm run lint` | PASS, exit 0. |
| `npm run typecheck` | PASS, exit 0. |
| `npm run build` | PASS — isolated Windows checkout, source `e151c9b4e4719d1bdd1988ac438064389f417c3a`, build ID `8dc90261-4e07-43a4-866e-16747f4ecbd3`, `dirty=false`. |
| `py -3 scripts/validate_starter.py` | PASS, exit 0. |
| `py -3 -m unittest discover -s tests -v` | PASS — 39 tests, exit 0. |
| `git diff --check` | PASS, exit 0 after final documentation edits; Git printed only Windows LF-to-CRLF working-copy notices. |
| Foreground production launcher and API smoke | PASS on loopback port 3101; details below. |

## Build and production evidence

- Build ran in the task-owned isolated checkout at `C:\Users\POOHXYZ\AppData\Local\Temp\qo-ac001-isolated-e6f5222c62d04f20a44e143eb29f1fdf`. The final build captured clean source `e151c9b4e4719d1bdd1988ac438064389f417c3a`, version `0.1.0`, build ID `8dc90261-4e07-43a4-866e-16747f4ecbd3`, and `dirty_at_build=false`.
- `npm run start -- --port 3101` bound to `127.0.0.1` and emitted `READY` for that exact build. The runtime identity returned `VERIFIED`, port 3101, child PID 15364.
- The reporting API returned 37/37 fixed documents as `AVAILABLE` / `VERIFIED`; M9 declared `PARTIAL`. A Research Lab source read returned `AVAILABLE`, 8,640 complete candles, catalog SHA-256 `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28`.
- One bounded local run was saved as `HYPOTHETICAL_OFFLINE_SIMULATION`: run ID `3372e8d042385917a56001a8aad977bce7139117bae9f866665baaafe13abb79`, output SHA-256 `0d227ce70aa6017780255b03dbaf81dbdbab174a536f3beaab0d8443da96224c`, 354 hypothetical fills. No engine result or real trading outcome was created.
- `GET /api/research-lab/report?run_id=…` returned 200 and 95,852 UTF-8 bytes with Markdown, no-store, and nosniff headers. The response stayed below 8 MiB and contained exact provenance values for all 30 days, plus the hypothetical classification and unknown timestamps.
- A malformed report ID returned 400; a missing valid-format ID returned 404. Backup GET returned 200 and 188,095 bytes; same-origin restore returned 200; mismatched-origin restore returned 403.
- Ctrl+C stopped the final foreground server. The isolated runner status then showed lock `ABSENT` and port 3101 `FREE`. An earlier interrupted probe left a stale lock after its PID had exited; the guarded recovery command confirmed that PID absent and port free before removing only that lock. No process was terminated.

## Checkout integrity correction

The first isolated runtime probe correctly rejected the catalog because Windows `core.autocrlf=true` had converted the 31 digest-pinned JSON files to CRLF. All 31 files differed from the admitted main checkout only by line endings. The fix in `.gitattributes` marks the catalog and normalized partitions `-text`; the final isolated checkout then matched all 31 files byte-for-byte, the focused Lab/analytics suite passed, and the full build/runtime check above succeeded. No catalog content or source repository was changed.

## Source and safety boundaries

- No trading repository was modified, executed, or newly inspected. No trading action, order, collector, live API, WebSocket, credential, wallet, or external deployment was used.
- Only the previously authorized Binance public history was retained. No new market download is part of M9. The fixed catalog is 30/30 complete days and 8,640 BTCUSDT 5m candles.
- Source observations, runtime, engine-reported performance, orders, fills, and realized PnL remain UNKNOWN/SOURCE_BLOCKED where the existing adapters do not provide evidence.
- Research results are offline hypothetical calculations over the fixed public catalog, not engine results. No source publication or engine time is invented.

## Final limitations and closeout state

- Verdict is `PARTIAL`: authorized local engineering checks pass, but visual/browser acceptance remains unverified under the active browser policy. No screenshots, desktop/mobile, Light/Dark, 375px, 125% zoom, keyboard-only, or download-button observation is claimed.
- Engine research/runtime, source timestamps, orders, fills, realized PnL, and agent/resource telemetry remain `UNKNOWN` or `SOURCE_BLOCKED` by field. Strategy Replay V1 production allowlists remain empty.
- Root status was rechecked after the isolated run: legacy lock identity `76c8f9b7-1cfb-49c9-a07c-c6bdc0d8e849`, runner PID 32948 `PRESENT_UNVERIFIED`, child PID 17300 listening on `127.0.0.1:3003`; root build ID remains `adde6cf0-938e-4736-a0e9-f117fc0468d8`. Neither process nor root output was modified.
- CPU/RAM telemetry was not measured. The known store-directory and Futures Git metadata/index race limits remain in `SECURITY_REVIEW.md`.
- Final repository verification is on `main`; the final commit ID and clean/dirty state are reported after the closeout commit. No mission beyond QO-AC001 Mission 9 was started.
