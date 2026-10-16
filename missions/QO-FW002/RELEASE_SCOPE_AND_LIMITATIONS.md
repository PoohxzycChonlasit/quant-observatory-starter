# QO-FW002 release scope and limitations

## Decision

**LOCAL_FULL_WEB_V1_ACCEPTED_WITH_LIMITATIONS**

QO-FW002 closes **PASS** for formal acceptance and release documentation. The owner reported PASS for all eight QO-FW001 workflows and no additional defects. The requested non-invasive regression checks passed, and no new material release-blocking issue was found. This verdict accepts only the local research, read-only scope below. It does not revise QO-FW001's historical PARTIAL result or declare all weighted criteria complete.

## Included scope

- The existing ten local workspaces and navigation.
- Evidence-backed monitoring for Futures, Polymarket, and OV1 using the previously accepted source snapshot.
- The admitted historical market-data sample and its market-derived analytics.
- Explore and market-only Replay, separate from strategy Replay.
- Local incidents, fixed Observatory reports, mission metadata, and browser-local settings.
- Truthful UNKNOWN, missing, BLOCKED, ERROR, and empty states.

## Excluded scope

- Live market feeds, collectors, order execution, automated trading, paper promotion, wallets, or credentials.
- Verified bot runtime monitoring, connected trade events, strategy PnL, or trading performance aggregation.
- Strategy Replay without an approved and admitted source dataset.
- Protected research outcomes or restricted datasets.
- Public or commercial deployment, external publication, or distribution.

No engine source repository, new market-data source, source allowlist, trading path, or engine status was changed in QO-FW002. Existing engine UNKNOWN states and QO-M060 PARTIAL remain unchanged.

## Acceptance limits and residual risks

- The eight workflow results are owner-attested only. No screenshot, browser version, exact observation time, measured 375px viewport, measured 125% zoom, keyboard-only run, or session-to-build binding was provided.
- OWNER_TESTED_BUILD_ID is UNKNOWN. The prior QO-FW001 build identity is recorded in the acceptance record and is not attributed to the owner's session.
- Independent browser E2E remains 0/8. Twenty-three weighted criteria remain unverified; see [ACCEPTANCE_MATRIX_RECONCILIATION.md](ACCEPTANCE_MATRIX_RECONCILIATION.md).
- Futures retains the documented Git metadata/index race during concurrent source changes. Local reporting and mission path checks cannot atomically exclude a hostile concurrent replacement of a parent path. These pre-existing risks were not stress-tested or changed.
- The three-engine source snapshot was not refreshed. Missing run, research, runtime, event, and strategy Replay evidence remains UNKNOWN or source-blocked.
- At verification, a listener was present on 127.0.0.1:3003 under PID 17300. Its application/build identity was not established. It was left untouched. No production build was attempted because the active candidate output could be in use.

## Safe local startup procedure

The local runner is the supported foreground launcher. It binds to loopback, uses the isolated .next-qo-full-web output, holds .qo-runtime/active-runner.json, refuses an occupied port or existing runner lock, and stops through Ctrl+C in its own foreground terminal.

The listener on port 3003 observed during QO-FW002 has unknown identity. **Do not start or rebuild against that port/output while it remains active.** Before a later owner-operated launch:

1. In PowerShell at the repository root, check the intended port with **Get-NetTCPConnection -State Listen -LocalPort 3003 -ErrorAction SilentlyContinue**. If it returns a listener, leave that process untouched and use the owner's process/session records to resolve whether the candidate output is still in use. Do not kill it.
2. Check the Observatory runner's own lock state. If the runner reports an existing lock, inspect the owning terminal and process; do not delete a lock that may belong to a live process.
3. Once the owner has established that no local run is using the isolated output and the chosen 3000–3999 port is free, start in a foreground terminal with **npm run qo:serve -- --port 3003** (replace 3003 only with a verified-free port). This builds the current checkout into the isolated output and serves it on 127.0.0.1. Keep that terminal open.
4. Stop only that owner-started candidate by pressing Ctrl+C in the same terminal. Confirm shutdown there. Do not stop an unrelated listener.

This procedure describes a future owner-operated launch. QO-FW002 did not launch, rebuild, or inspect the serving process identity.
