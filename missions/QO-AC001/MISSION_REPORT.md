# QO-AC001 Mission 4 — Engine Evidence Readiness

## Verdict

**PASS for Observatory-side contract readiness.** No engine evidence instance was integrated: current source access remains `SOURCE_BLOCKED` or `UNKNOWN` by project and field. The contract, approval manifest, and integration request do not authorize or activate a source adapter.

## Scope and result

- Added `qo.engine-evidence-bundle.v1` with strict exact-key schemas for source identity/revision/artifact provenance, source/observation/ingestion times, explicit freshness rules, dataset/run/strategy identity, decision, risk gate, incident, runtime heartbeat, agent execution receipt, and resource/token telemetry.
- Added bounds, source path syntax/allowlist checks, captured byte hash/length checks, record ordering and deduplication, typed payload checks, evidence pointer binding, cross-reference validation, and explicit `AVAILABLE`/`EMPTY`/`UNKNOWN`/`BLOCKED`/`ERROR` semantics.
- Added `qo.engine-evidence-approval-manifest.v1`. The checked-in manifest is empty. An authorization record binds exact scope with a digest, but the digest and manifest cannot authenticate an owner or grant file access.
- Added a per-project integration request based only on already-approved Observatory evidence. It labels fields not observed through approved surfaces as unestablished; it does not claim that a project cannot export them.
- Preserved existing adapters and all Strategy Replay V1 production path allowlists. The new production engine-evidence path lists remain empty. No engine repository, new engine path, protected dataset, credential, external market host, order path, or collector was accessed or changed.

## Source limitations

- Futures: current approved surface remains the single workflow/governance document; it does not provide a connected evidence bundle.
- Polymarket: current approved surface remains README and committed schema integrity only; no run/event instance is connected.
- OV1: repository identity and source path remain `UNKNOWN`; no inspection was performed.
- The contract module has no route or production adapter. Synthetic evidence exists only in `tests/engine-evidence-contract.test.mjs`.
- Manifest presence, a request status, or an `OWNER_AUTHORIZATION_RECORDED` field cannot populate a compiled allowlist. Any future source needs fresh owner authorization, identity confirmation, separate security review, and a code-owned exact allowlist change.

## Verification

| Command | Result |
|---|---|
| `node --test tests/engine-evidence-contract.test.mjs` | PASS — 13 passed, 0 failed, 0 skipped. Covers valid typed records; unknown/blocked/error/empty distinction; exact schemas; unsafe paths; changed hashes/lengths; source freshness; event ordering and deduplication; run/dataset/strategy cross-references; heartbeat, incident, receipt and telemetry bounds; approval scope binding; and proof that a manifest does not enable a production path. |
| `node --test tests/engine-evidence-contract.test.mjs tests/replay-contract.test.mjs tests/global-monitor.test.mjs tests/mission-center.test.mjs` | PASS — 44 passed, 0 failed, 0 skipped. Existing monitor, Replay and Mission Center contract tests remain green alongside Mission 4 coverage. |
| `npm run lint` | PASS, exit 0. |
| `npm run typecheck` | PASS, exit 0. |
| `git diff --check` | PASS, exit 0; Git printed expected Windows LF-to-CRLF working-copy notices for existing Markdown files. |

An independent read-only review identified future-dated payload observations and ingestion-before-observation as validation gaps. The validator and tests were updated to reject both; a second static review confirmed those checks and found no remaining nearby temporal gap. No production build, full `npm test`, Python suite, or browser check was run for this bounded contract mission; those remain for the later campaign gates.

## Runtime and Git safety

- Started from `main` at `9d2ed8842f4c3dd0a0a7fe74aed53c393e46a51a` with a clean worktree.
- Mission implementation commit: `aabd3ad5215c357e0f2f808f90dc833b738aead2` (`feat: add source-neutral engine evidence contracts`).
- The existing `scripts/qo-local.mjs serve --port 3003` runner and child server were left untouched. No build was run, so `.next-qo-full-web` ownership was not disturbed.
- The durable campaign checkpoint and next executable step are in `missions/QO-AC001/PROGRESS.md`.

## Next mission

Continue with Mission 5 — workspace integration. Reuse the existing fixed adapters and evidence contracts; preserve empty engine source states, separate market/simulation/engine data, and keep the approval manifest disconnected from production reads.
