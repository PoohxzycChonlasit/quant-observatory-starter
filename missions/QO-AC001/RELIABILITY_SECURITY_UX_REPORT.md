# QO-AC001 Mission 7 — Reliability, Security and UX

Status: **PARTIAL**

## Objective and boundary

Audit the Observatory’s fixed-path local operations, accessibility semantics, responsive/table behavior, timezone formatting, and API state handling. Fix bounded, reproducible defects while preserving the accepted pixel-inspired Light/Dark design, fixed source allowlists, empty Strategy Replay V1 allowlists, engine `UNKNOWN` states, market catalog hashes, and the pre-existing root runner. Work began at `main` HEAD `4e3adce5588a6c54920dd497e84865ec8fd05a67` with a clean worktree.

No source trading repository, engine runtime, credentials, order path, market endpoint, protected outcome, or unapproved filesystem root was accessed. The active root runner and its production output were not modified.

## Findings and changes

- The read-only security review identified that a local `.qo-runtime` junction could redirect launcher lock and event-log writes outside the Observatory. Added `ensureFixedDirectory`, which checks the repository root’s `lstat` and canonical path, permits only a fixed direct-child directory, rejects links and non-directories, and creates a missing child non-recursively. Lock creation, status reads, stale-lock recovery, lock release, and event logging now pass through this guard. Lock release also validates stable bytes and the exact new-schema lock identity before unlinking.
- The production output `.next-qo-full-web` and development output `.next-qo-dev` are checked as fixed direct-child directories before use; a missing production output is permitted before build and rejected when a manifest must be read or written. This does not eliminate a hostile local directory-swap race between the check and later filesystem operation; see residual risks.
- The read-only UX review found project-filter buttons visually exposed their selected state without `aria-pressed`. The controls now expose their current pressed state.
- Five focusable Research Lab horizontal table scrollers had labels but no named region role. They now use `role="region"` with their existing accessible names.
- Added the Mission 7 report to the fixed digest-bound Reports allowlist so the campaign report is discoverable with existing evidence.

The independent reviews were read-only. The security reviewer’s finding was based on code inspection; live runtime exploitation was not attempted because `.qo-runtime` is owned by the active root launcher. The UX reviewer did not run a browser.

## Verification evidence

- `node --test tests\local-runner-contract.test.mjs` — **PASS, 6 passed, 0 failed, 0 skipped**. Tests cover canonical/missing directory behavior, fixed direct-child scope, and redirect rejection. The junction fixture succeeded on this Windows host.
- `node --test tests\research-lab.test.mjs tests\local-journal-notes.test.mjs tests\reporting-workspace.test.mjs` — **PASS, 31 passed, 0 failed, 1 skipped**. The skipped pre-existing Research Lab symlink test could not create a symlink under this Windows account.
- `npm run lint` — **PASS** (exit 0).
- `npm run typecheck` — **PASS** (exit 0).
- `npm run qo:status` — **PASS, read-only**. It reported legacy lock identity `76c8f9b7-1cfb-49c9-a07c-c6bdc0d8e849`, PID `32948` as `PRESENT_UNVERIFIED`, and requested port 3003 as `OCCUPIED`. No process identity was inferred from PID presence, and no process or build output was changed.
- `readReportingIndexAtRoot` — **PASS**, 32 fixed records; `QO-AC001-M07` is `AVAILABLE` / `VERIFIED`, declared `PARTIAL`, with source SHA-256 `87431f611f2e430483d137371e70bf11df2cf83b9e52cd54e21c6901229caff7` and no source timestamp.
- `git diff --cached --check` — **PASS** after staging all Mission 7 changes.
- Fixed-directory unit tests exercise the boundary helper, and source inspection confirms launcher call sites use it. No launcher was run against a malicious replacement in the active root runtime directory.
- No production build, browser, screenshot, Light/Dark visual inspection, 375px rendering, 125% zoom, or keyboard-only walkthrough was run. The active browser policy denial remains in force; these checks are **UNVERIFIED**.

## Remaining limits and risks

- Mission 7 is **PARTIAL** because desktop/mobile/zoom and browser keyboard acceptance could not be verified, and the root launcher/build output remains unavailable while the pre-existing legacy runner occupies port 3003.
- The path guard checks canonical paths immediately before use, but Node’s ordinary path-based filesystem APIs do not make the check-plus-open/unlink atomic against a hostile concurrent local directory swap. This residual time-of-check/time-of-use race remains.
- Existing process-scan, lock, and port checks also retain their previously documented race windows. The pre-existing Futures Git metadata/index race was not exercised.
- No engine evidence, project status, strategy result, order, fill, runtime, or market event was added or inferred. Market data is not treated as engine evidence.

## Next bounded action

Continue to Mission 8: add the deterministic end-to-end acceptance matrix for the 12 authorized research workflows, clearly marking source-blocked flows and browser-only acceptance as unverified. Preserve the active root runner and do not use browser automation or alternate control surfaces.
