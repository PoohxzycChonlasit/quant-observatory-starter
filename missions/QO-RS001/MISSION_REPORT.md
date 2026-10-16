# QO-RS001 — Historical Replay Source Discovery & Admission Proposal

Status: **PASS — bounded source discovery and a reviewable admission proposal completed.** This does not mean a replay artifact was found, captured, admitted, or integrated.

## Mission, authority, and baseline

- Campaign / mission: `QO-REPLAY-SOURCE-DISCOVERY-001 / QO-RS001`.
- Authority: user-pasted QO-RS001 mission prompt attached as `adf09710-d3f4-44f5-9fa2-3a9d81e2e78a`; this grants QO-RS001 only.
- Scope cap: 60 minutes. Exact wall time, tokens, CPU, and memory are not instrumented by this harness; no usage figures are claimed.
- Observatory baseline: branch `main`, HEAD `ce764c41cd947b2d4532b1e7f0aa5c1c5c372982`, clean before work.
- Pre-existing mission truth verified from local state/docs: QO-M060 `PARTIAL`; QO-M070 planned and not authorized. This mission did not modify the mission runtime state or advance either mission.

## Objective and result

Reconcile the accepted Replay V1 source gap; verify the two mission-named repository roots; inspect only committed path metadata; and prepare the smallest owner-gated proposal. No source content was opened. No suitable historical data artifact could be identified from the permitted metadata surface. This is a bounded discovery result, not evidence that no data exists in skipped trees, worktrees, or external stores.

| Project | Verified repository observation | Discovery result |
|---|---|---|
| Futures | `adaptive-futures`, `main`, HEAD `594f0486e52a74676a0e1b8b7f8a6475697c999b`; root and sanitized origin match accepted evidence. | Name-only reports, inventories, and scripts are not verified data artifacts. Ambiguous `data`, `artifacts`, runtime, log, research, and evidence trees were skipped. Replay remains `UNKNOWN`. |
| Polymarket | `polymarket-ev-inventory`, `main`, HEAD `d8e3d7bb17ec776b3e0ecccca35604d2c4a66d3e`; root and sanitized origin match accepted evidence. | Accepted manifest/event schemas remain contracts only. JSON task-path and snapshot-script names are not verified run/event instances or read-only export mechanisms. Protected/ambiguous trees and external data workspace were not accessed. Replay remains `UNKNOWN`. |
| OV1 | No approved repository identity; no search performed. | `SOURCE_IDENTITY_UNKNOWN`; replay remains `UNKNOWN`. |

Detailed path-name observations and limits are in [SOURCE_CANDIDATES.md](SOURCE_CANDIDATES.md). The fallback, single-artifact approval sequence, and later adapter boundary are in [DATA_ADMISSION_PROPOSAL.md](DATA_ADMISSION_PROPOSAL.md). The independent boundary review and residual risks are in [SOURCE_DISCOVERY_RISK_REVIEW.md](SOURCE_DISCOVERY_RISK_REVIEW.md).

## Changes

- Added the three QO-RS001 discovery/proposal/review documents and this mission report.
- Added a short QO-RS001 metadata-only discovery note to `docs/INTEGRATION_MATRIX.md`. No source eligibility or monitor state changed.
- Did not update `docs/PROJECT_STATUS.md`: all three replay statuses remain `UNKNOWN`, no source artifact is eligible, and the production allowlist is still empty.
- Did not change source repositories, source files, replay code, production allowlist, or `.harness_runtime/mission_state.json`.
- Did not add the new campaign to the fixed missionctl registry. The harness selector does not include QO-RS001; shared mission history was left unchanged and this report is the durable mission checkpoint.

## Verification

Commands run and final results:

| Command / observation | Result |
|---|---|
| Initial `git status --short`, `git rev-parse HEAD`, `git branch --show-current` | PASS — clean `main` at baseline `ce764c41cd947b2d4532b1e7f0aa5c1c5c372982`. |
| `git -C <approved-root> rev-parse --show-toplevel`, `rev-parse HEAD`, `symbolic-ref --short -q HEAD`, and sanitized `config --get remote.origin.url` | PASS — both roots and current revisions match accepted identities; see `SOURCE_CANDIDATES.md`. |
| `git ls-tree --format='%(objectmode)|%(objecttype)|%(objectname)|%(path)' <verified-tree>` at each approved root | PASS — committed path metadata only; protected/ambiguous trees, symlinks, and submodules were not followed. No source blobs or working files were opened. |
| `node --test tests/replay-contract.test.mjs` | PASS — 13 tests passed. |
| `py -3 scripts/validate_starter.py` | PASS — starter validation passed. |
| `git diff --check` | PASS — no whitespace errors; Git emitted only the expected LF-to-CRLF working-copy notices on Windows. |

The successful Git metadata checks were read-only. An initial PowerShell attempt to decode Git's NUL-delimited path output produced malformed path strings and was discarded; no path from that output was used or opened. Final inventory counts above came from the structured `git ls-tree --format` walk.

## Mission and repository closeout

- QO-M060 remains `PARTIAL`; QO-M070 remains unauthorized. The QO-RS001 authorization does not authorize content capture, admission, QO-RS002, or QO-M070.
- Local atomic Observatory commit: this report, the other QO-RS001 reports, and the integration-matrix metadata addendum are committed together; identify the commit through this report's Git history.
- Final branch, HEAD, and clean/dirty state at closeout: recorded in the execution closeout.
- No screenshots apply; this mission did not change or launch the UI.

## Remaining risks and next bounded action

- No artifact content, schema, exact path eligibility, captured SHA-256, byte length, source mode, timezone, event timestamps, or fill assumptions are verified.
- Name-only metadata may conceal candidate files in the skipped trees; no absence claim is made for them or for external/untracked locations.
- Existing Futures Git metadata/index race remains as documented in the integration matrix; a later capture must pin and recheck an immutable revision and hash the exact authorized bytes.

**Next action:** the owner must select and authorize exactly one artifact for bounded content capture, providing its project/repository identity, immutable revision, relative path, explicit read/hash scope, and any known expected digest and source semantics. If no exact artifact exists, separately authorize a one-time source-side export. Stop here; do not begin QO-RS002 or QO-M070.
