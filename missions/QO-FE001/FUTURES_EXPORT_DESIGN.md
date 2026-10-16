# QO-FE001 — First Futures export design

## Status

Design only. No export implementation, source-data capture, source code execution, production allowlist change, or engine modification occurred. The exact existing historical artifact path is `UNKNOWN`.

## Smallest safe route

1. **Select one source.** An owner identifies one immutable historical artifact by repository identity, full revision, exact relative path, and permitted data class. If no artifact is known, a separate owner-authorized task must name the exact recorder/storage code paths for static review. Do not repeat a broad repository scan.
2. **Confirm its contract.** Read only the approved source-code/document blobs. Establish file format, run/dataset identity, declared mode, timestamp and timezone semantics, candle close meaning, event schema/order, and simulation/fill assumptions. Reuse the existing public-data recorder/conversion only if its exact code and output semantics are verified for this Futures artifact.
3. **Capture once after fresh authorization.** Read only the approved artifact at the approved revision/path. Record repository ID, full revision, relative path, source-declared timestamp (or `null`), actual capture time, byte length, and SHA-256 of the captured bytes. Keep capture isolated from the source worktree; do not execute a collector, backtest or engine module.
4. **Transform outside the Futures repository.** If required, use a small offline Observatory-side converter from the verified source schema to `qo.replay-dataset.v1`. It must have no network, order, source-repository write, or source-engine side effect; it may write only one explicitly approved Observatory output artifact. Reject unknown or conflicting semantics; never synthesize candles, events, IDs, timestamps, PnL, or fill assumptions.
5. **Validate before admission.** Require exact source provenance, captured SHA match, safe fixed path, bounded bytes/records, canonical UTC timestamps, ordered finite OHLC data, source event ordering, and no future leakage. Validate a candle association when one is supplied; it must explicitly reference a candle whose half-open interval contains the event. Exercise missing, malformed, and changed-input failure paths using test values only.
6. **Keep production disconnected pending a separate gate.** The current production allowlist stays empty. A future adapter/read endpoint and any allowlist change require a distinct reviewed approval after the artifact and its semantics pass the data-admission gate.

## Fail-closed rules

- No owner-approved exact path/revision or no verifiable byte digest: no capture and no admission.
- Unknown source timezone, timestamp meaning, candle close/open meaning, event ordering or source mode: preserve `UNKNOWN`; do not transform those fields by guesswork. If a source-declared event-to-candle association exists, it must be explicit and valid; an absent optional association is not invented.
- Missing strategy/run/dataset identity or fill assumptions: do not mint values. Admit only if the final contract explicitly permits the field to be null; otherwise reject.
- Any source state change, hash mismatch, malformed value, oversized artifact, unsupported event or unauthorized sensitivity class: stop without partial admission.
- A Git metadata/index race remains possible around local Git reads; existing M020 checks reduce but do not eliminate concurrent-change risk. Do not attempt risky mutation to test it.

## Effort estimate

No implementation estimate is supportable until a concrete source representation is identified. Planning estimate only: **0.5–1.5 engineer-days** for a small converter and focused tests if one stable artifact already contains the required source identities, timestamps and event/candle semantics. A new source-side export capability or unresolved data contract would add work and requires a separate scope; this range is not measured.

## Current handoff

The next safe action is for the owner to provide either (a) one exact immutable candidate artifact and authorize a one-time bounded capture, or (b) exact safe recorder/storage code paths for another static review. Do not infer that authorization from this design. QO-FE001 stops here.
