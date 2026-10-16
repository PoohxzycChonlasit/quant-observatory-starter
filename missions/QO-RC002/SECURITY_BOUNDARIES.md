# QO-RC002 — Security boundaries and residual risks

## Preserved boundaries

- No trading engine source repository was edited, built, or executed. The Overview smoke used only the existing fixed Observatory read surface for previously approved Futures workflow and Polymarket README/schema evidence. No new source path or protected outcome was accessed.
- OV1 identity remains UNKNOWN. Futures research/freshness/runtime remain UNKNOWN. Polymarket workflow/research/freshness/runtime remain UNKNOWN.
- Production Strategy Replay V1 source allowlists remain empty. QO-M060 remains PARTIAL.
- No order endpoint, broker/wallet credential, trading action, market collector, WebSocket, external deployment, or publication was activated.
- The one saved QA run is HYPOTHETICAL_OFFLINE_SIMULATION. Its fills and metrics are simulator output only; they are not engine outcomes or aggregated with engine PnL.
- The market catalog is static Binance public history under CC BY-NC-SA 4.0 and attributed local noncommercial research. No additional market data was downloaded.
- The release server bound only to 127.0.0.1. Same-origin restore succeeded; cross-origin restore was rejected with HTTP 403 / RESEARCH_LAB_ORIGIN_BLOCKED.
- Existing validators and tests reject changed/malformed catalog or run bytes, invalid source paths, unsafe restore requests, digest mismatches, and unsupported statuses. No risky source mutation or live-data failure injection was performed.
- A Windows checkout line-ending conversion affecting 27 retained catalog checksum files was corrected locally with a narrow `.gitattributes` rule and byte-preserving rematerialization. The final fixed-path catalog audit passed; no normalized candle or archive source bytes were regenerated.
- The final smoke stop left a stale runner lock after the recorded PID was absent and its port was free. The supported recovery command rechecked both facts and cleared only the lock; it did not terminate a process. Final runner status is ABSENT and port 3101 is FREE.

Evidence: missions/QO-AC001/source-approval-manifest.json has zero approval entries; missions/QO-M060/SOURCE_ELIGIBILITY_MATRIX.md records Replay eligibility; docs/INTEGRATION_MATRIX.md preserves engine status limits; docs/contracts/RESEARCH_LAB_V1.md defines the hypothetical-only boundary.

## Residual risks

- Fixed-path checks and later filesystem operations are not atomic against a hostile concurrent directory replacement. Research Lab store compare/open/unlink sequences retain a local filesystem race window.
- The Futures adapter retains a small Git metadata/index race possibility during concurrent source changes. RC002 did not reopen that closed audit or alter source data.
- Port reservation and Next binding have a time-of-check/time-of-use window. The foreground runner narrows it, refuses an occupied port, and does not terminate the listener.
- Runner locks and unkeyed run digests provide consistency checks, not cryptographic identity or tamper-proof records. The app is a local single-user tool, not an authenticated multi-user service.
- Three accepted legacy market dates were reused without new campaign response receipts. Their retained bytes match recorded hashes, but historical capture evidence is limited; see PRODUCTION_VERIFICATION.md.
- Browser-rendered acceptance remains unverified. No screenshot, Light/Dark, 375px, zoom, keyboard, or download-button PASS is claimed.
- Dependency installation emitted ESLint peer-range warnings; lint, typecheck, build, and tests passed. CPU/RAM were not measured.

These are recorded limitations, not claims of remediation.
