# QO-FW001 — Full Website Functional Completion

## Authorization

- Campaign: `QO-FULL-WEB-COMPLETION-001`.
- Mission: `QO-FW001` only.
- Owner instruction: pasted campaign attachment `0754a8f4-dcfb-4185-b252-9cb8f79e9d35`.
- The instruction authorizes bounded, Observatory-only implementation, verification, local commits, and closeout. It does not authorize source trading repository access or writes, protected datasets, new external source access, collectors, live/paper trading, orders, credentials, deployment, or publication.
- Do not advance to any mission after QO-FW001 without a new owner instruction.

## Objective

Deliver a coherent, locally operated Full Web V1 release candidate using existing accepted evidence and functionality. Preserve truth, source integrity, fixed-path security, the locked visual direction, and unavailable-data states. Complete the required workspace behavior where existing authorized local sources permit it. Record source-dependent or visual work that cannot be verified without new authority or owner observation.

## Baseline

- Repository: `C:\quant\quant-observatory-starter`.
- Branch: `main`.
- Pre-work HEAD: `4800af1e8e6070a93139b888a4a8f583c1e1c346`.
- Pre-work Git state: one pre-existing generated `next-env.d.ts` modification was present. The QO-FW001 isolated `distDir` change caused Next to regenerate its type references for the new build folders; the final generated-reference change is included with this task and described in the report. No user-authored content was overwritten.
- An existing Node listener owns `127.0.0.1:3002` (PID `9376` at preflight). It was left untouched; command/build identity was not established in the initial inspection.

## Dependencies and work boundaries

- Reuse accepted QO-M000–QO-M070 contracts and QO-UX001 market-data work.
- Keep the accepted public BTCUSDT history separate from Futures/Polymarket/OV1 engine status, strategy Replay, PnL, orders, and fills.
- Keep QO-M060 `PARTIAL` and its production replay allowlists empty.
- Do not query protected projects or data. Rely on the accepted `docs/INTEGRATION_MATRIX.md` snapshot unless a future, explicitly authorized source observation is provided.
- Read the installed Next.js 16.4.0 guides before changing Next-specific behavior.

## Acceptance and stop conditions

Acceptance is tracked by criterion IDs and weights in `FULL_WEB_FEATURE_MATRIX.md`; weights indicate safety/product importance and are not progress percentages. Required phases are audited and checkpointed in order. Browser visuals not already observed by the owner stay `UNVERIFIED` under the explicit browser-denial policy. Stop only on the campaign's listed safety/authorization gates, a material integrity/security failure, an unsafe resource condition, or campaign/session limits. Close with `PASS`, `PARTIAL`, `BLOCKED`, or `FAIL` and distinguish engineering completion, visual acceptance, source limitations, and overall Full Web acceptance.
