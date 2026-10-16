# QO-QA002 — Safety Verification

## Repository and evidence baseline

- Expected and observed preflight branch/HEAD: `main`, `84d2058c7b178a8993ae9e4d2912b76a59d8db51`; the worktree was clean.
- PD001 raw archive SHA-256: `10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e`.
- Publisher checksum file SHA-256: `684be13388dea631957e8685b2afda5e0b0be566f0c3c38ae57dd33960a88961`.
- Normalized market JSON SHA-256: `5a3de8678757fca034c6dad9e430b94ff01b894b22c8e6d2a6364b2aab026e76`.
- Pinned normalized candle-row digest from accepted PD001/MA001 evidence: `e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb`.
- Replay manifest remains scoped to QO-M060 with `owner_authorized: false`. QO-M060, QO-MA001, and QO-VA001 remain `PARTIAL`.

The raw archive, checksum, and normalized JSON were hashed read-only and matched the accepted reports. The market source files were not modified. No engine repository, restricted outcome, registry dataset, external market feed, collector, backtest, or trading engine was accessed or started.

## Runtime source-read finding

Static inspection found that `src/components/observatory-shell.tsx` requests `/api/global-status` on mount. The normal route calls `readGlobalMonitorStatus()`, which calls the Futures workflow and Polymarket project adapters. Under this mission's explicit no-engine-repository-access boundary, the owner must not browse the normal canonical app route.

The owner guide therefore requires a disposable worktree and a QA-only global-status handler returning HTTP 503 with no adapter imports before app startup. The app shell then shows its unavailable/error state without an engine status claim. The Market Data workspace remains read-only and uses the existing local JSON plus its pinned digest gate. Other workspace navigation is unnecessary; remain in Market Data.

The QA-only error fixtures are created using `structuredClone` in memory. Missing, invalid-provenance, and modified-candle inputs are rejected before chart/analytics rendering. No new market values are persisted or presented as evidence. No QA fault selector is added to the canonical application.

## Independent fixture check

From the canonical Observatory checkout, Node loaded the local market JSON and passed in-memory variants to `resolvePublicMarketReadState`. No file was written. Assertions passed with these results:

```text
baseline: ready
missing: SOURCE_NOT_CONFIGURED
malformed: PUBLIC_MARKET_PROVENANCE_INVALID
digest mismatch: PUBLIC_MARKET_CANDLE_DIGEST_INVALID
```

This validates fixture construction and contract reasons only; it does not establish browser rendering or recovery. The intended Next.js Route Handler stub was checked against the installed Next 16.4.0 Route Handler guide. No browser was operated and no screenshot was created.

## Verification commands

The required regression suite was run against the clean baseline to prepare the owner workflow. Results are recorded in `MISSION_REPORT.md`. No browser automation tools or dependencies were installed. The local QA route and component edits described in the instructions were not applied to the canonical checkout.
