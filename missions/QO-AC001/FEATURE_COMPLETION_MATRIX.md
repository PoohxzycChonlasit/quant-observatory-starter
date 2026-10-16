# QO-AC001 — Feature Completion Matrix

This matrix is an evidence-linked baseline and campaign tracker. “Verified” is bounded to the cited behavior; it does not imply live engine readiness. Prior mission results are not retroactively changed.

| Capability | Baseline classification | Evidence and limit | Campaign target |
|---|---|---|---|
| Three-engine Overview, fixed source detail and truthful unknown states | `WORKING_VERIFIED` | `missions/QO-M070/MONITORING_CORE_ACCEPTANCE.md`; `docs/contracts/GLOBAL_MONITOR_V1.md`. Futures supports a narrow workflow document; Polymarket supports README/schema integrity; OV1 identity stays unknown. | Preserve; make market catalog and Lab statuses clearly separate. |
| Terminal / historical market exploration | `WORKING_OWNER_ATTESTED` | `missions/QO-FW002/OWNER_ACCEPTANCE_RECORD.md` records 8/8 owner-reported workflows with build ID `UNKNOWN`; contract/data tests exist. QO-MD002 browser result is unverified. | Reuse the explorer and add catalog-backed selection without claiming browser acceptance absent evidence. |
| Strategy Replay V1 | `SOURCE_BLOCKED` | `docs/contracts/REPLAY_V1.md`; `missions/QO-M060/SOURCE_ELIGIBILITY_MATRIX.md`; production allowlists empty, QO-M060 `PARTIAL`. | Preserve gates; keep separate from market Explore/Replay and offline Lab. |
| Engine analytics and cross-project performance | `SOURCE_BLOCKED` | `docs/contracts/REPORTING_WORKSPACE_V1.md`; `docs/PROJECT_STATUS.md`. No eligible run series; metrics remain `UNKNOWN`. | Keep unknown; no market/simulation aggregation. |
| Historical market analytics | `WORKING_VERIFIED` | `missions/QO-MA001/MARKET_ANALYTICS_CONTRACT.md`, `CALCULATION_VERIFICATION.md`; `src/lib/market-analytics.js`. Current sample only: three days/864 rows. | Add documented metrics/comparisons over source-validated catalog data. |
| Trade journal from engine events | `SOURCE_BLOCKED` | `docs/contracts/REPORTING_WORKSPACE_V1.md`; no eligible event instance/feed. `EMPTY` is Observatory-local only. | Preserve empty state; request owner-approved source integration fields where the source contract lacks them. |
| Local user journal notes | `INCOMPLETE` | No separate local note record or export/backup store found in app code/contracts. | Add clearly separated local notes and safe export if bounded validation passes. |
| Incident derivation, inspector and local acknowledgement | `WORKING_VERIFIED` | `missions/QO-M050/MISSION_REPORT.md`, `missions/QO-M070/SECURITY_RELIABILITY_REVIEW.md`; contract/unit coverage. No live incident feed or history. | Preserve evidence meaning; integrate incident-to-evidence/report routes. |
| Mission metadata and report-linked detail | `WORKING_VERIFIED` | `missions/QO-M070/MONITORING_CORE_ACCEPTANCE.md`; `src/lib/mission-center-adapter.js`. Local metadata does not prove agent execution or telemetry. | Add AC001 campaign reporting after a fixed safe allowlist update; do not imply agents are running. |
| Fixed report index, preview and digest-bound download | `WORKING_VERIFIED` | `docs/contracts/REPORTING_WORKSPACE_V1.md`; `tests/reporting-workspace.test.mjs`; QO-M070 API smoke. Fixed list omits AC001 artifacts; docs registry needs reconciliation with code. | Add approved AC001 records and integrate dataset/research manifests safely. |
| Static 30-day data catalog and date coverage | `INCOMPLETE` | `missions/QO-MD002/MULTIDAY_MARKET_CONTRACT.md` and `scripts/ingest_public_market_multiday.py` pin exactly Sep 30–Oct 2. | Implement per-day catalog for Sep 15–Oct 14 with exact provenance, integrity and gap status. |
| Advanced historical descriptive analytics | `WORKING_VERIFIED` | `docs/contracts/MARKET_RESEARCH_ANALYTICS_V1.md`; `tests/market-research-analytics.test.mjs` 12/12; `src/lib/market-research-analytics.js`. Verified on the fixed 30-day/8,640-row catalog. UI/browser rendering, mobile sizing, and 125% zoom remain unverified. | Complete the descriptive market analytics layer; retain browser visual checks for campaign UX acceptance. |
| Offline hypothetical Research Lab | `INCOMPLETE` | No distinct simulator/results store exists. Existing Strategy Replay is empty and must remain so. | Implement deterministic, isolated hypothetical simulation with explicit execution/cost/risk assumptions. |
| Source-neutral engine evidence contracts / owner approval manifest | `INCOMPLETE` | Existing contracts are project-specific and do not provide the campaign’s full runtime/receipt/resource envelope or a new approval manifest. | Add versioned contract/manifest without opening any new engine source path. |
| Browser-local theme, density, timezone and palette | `WORKING_VERIFIED` | `src/lib/preferences.js`; `tests/preferences.test.mjs`; prior M070 desktop/mobile visual evidence. Actual 125% zoom and complete keyboard-only flows remain unverified. | Preserve design and state distinctions; test available responsive/error conditions. |
| Local foreground launcher and isolated build output | `WORKING_VERIFIED` | `scripts/qo-local.mjs`; `missions/QO-FW002/RELEASE_SCOPE_AND_LIMITATIONS.md`. Loopback and occupied-port refusal are implemented. | Correct compiled build identity binding, add readiness/shutdown guidance and safe stale-lock handling. |
| Research-result persistence, retention, backup and restore | `INCOMPLETE` | No separate research store or restore validator found. | Add bounded local persistence/export/backup and integrity-checked restore. |
| Browser E2E and visual acceptance | `WORKING_OWNER_ATTESTED` | Owner reported 8/8 FW001 workflows in FW002; exact owner-tested build is `UNKNOWN`. M070 visual checks cover monitoring core only; zoom/keyboard remain unverified. | Deterministic automated workflow coverage; one final consolidated owner checklist only if required. |
| Live feeds, trading, paper promotion, credentials, protected outcomes, public deployment | `OUT_OF_SCOPE` | Explicit campaign boundary and `docs/SECURITY_GATES.md`. | Do not implement or activate. |

## Classification counts (baseline)

Counts above are capability rows and intentionally include independent capabilities within a single workspace: 7 `WORKING_VERIFIED`, 2 `WORKING_OWNER_ATTESTED`, 6 `INCOMPLETE`, 3 `SOURCE_BLOCKED`, and 1 `OUT_OF_SCOPE`. These counts are not weighted acceptance scores.

## Campaign progress — after Mission 1

The baseline classifications above are preserved as historical audit findings. Current Mission 1 evidence advances the specific catalog capability without upgrading unrelated browser or engine evidence.

| Capability | Current campaign status | Evidence | Remaining limit |
|---|---|---|---|
| 30-day public historical market catalog | `WORKING_VERIFIED` | 30 complete daily partitions, 8,640 normalized rows, 0 missing intervals; fixed catalog SHA-256 `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28`; Node/Python integrity tests pass. | Browser rendering has not been observed. CC BY-NC-SA 4.0 attributed local noncommercial use only. |
| Market Data workspace using catalog source | `IMPLEMENTED_UNVERIFIED` | Fixed-path no-store API, strict catalog/data checks, 30-day date selection, evidence details, loading/missing/error states; typecheck and lint pass. | No screenshot, keyboard-only, 375px, 125% zoom, or production browser evidence in this mission. |
| Engine reports and project source states | `WORKING_VERIFIED` (carried forward within prior evidence) | Existing accepted integration matrix and M020/M030/M070 evidence. | This public market catalog does not change engine source identities, workflow/research/runtime status, or source freshness. |
| Strategy Replay V1 | `SOURCE_BLOCKED` | Existing `missions/QO-M060/SOURCE_ELIGIBILITY_MATRIX.md` and empty production allowlists. | Public market history is not admitted as engine strategy replay evidence. |

## Campaign progress — after Mission 3

The baseline classifications above remain a historical Mission 0 inventory. Current campaign classifications below reflect only the bounded evidence added through Mission 3.

| Capability | Current campaign status | Evidence | Remaining limit |
|---|---|---|---|
| 30-day public historical market catalog | `WORKING_VERIFIED` | `docs/contracts/PUBLIC_MARKET_CATALOG_V1.md`; fixed pinned catalog and 30 normalized partitions. | Attributed CC BY-NC-SA 4.0 local noncommercial use only; browser visual evidence remains pending. |
| Descriptive market analytics | `WORKING_VERIFIED` | `docs/contracts/MARKET_RESEARCH_ANALYTICS_V1.md`; 8,640-row catalog and causal calculation tests. | This is market history only; browser visual evidence remains pending. |
| Offline hypothetical Research Lab | `WORKING_VERIFIED` | `docs/contracts/RESEARCH_LAB_V1.md`; `missions/QO-AC001/RESEARCH_LAB_VERIFICATION.md`; deterministic run and nested-schema/integrity tests. | One fixed SMA hypothesis and 30-day sample; forward segment is unsealed; run hashes are unkeyed; browser visuals remain unverified. |
| Engine evidence readiness | `INCOMPLETE` | At the Mission 3 checkpoint, no source-neutral v1 contract or approval manifest had been accepted yet. | Do not open engine paths or imply a live adapter. |
| Strategy Replay V1 | `SOURCE_BLOCKED` | `missions/QO-M060/SOURCE_ELIGIBILITY_MATRIX.md`; production allowlists remain empty. | Public market and hypothetical Lab outputs are not eligible engine replay evidence. |
| Engine runtime, research outcomes and engine performance | `SOURCE_BLOCKED` / `UNKNOWN` by field | Accepted source contracts and the existing Integration Matrix. | No new source access or source evidence was used in Missions 1–3. |

## Campaign progress — after Mission 4

Mission 4 completes the Observatory-side contract and documents what is not established by current approved source surfaces. This does not advance engine source integration status.

| Capability | Current campaign status | Evidence | Remaining limit |
|---|---|---|---|
| Source-neutral engine evidence contract | `WORKING_VERIFIED` | `docs/contracts/ENGINE_EVIDENCE_V1.md`; `src/lib/engine-evidence-contract.js`; `tests/engine-evidence-contract.test.mjs` (synthetic fixtures only). Exact provenance, typed record union, bounds, ordering, cross-references, and distinct availability/freshness/runtime fields are checked. | Validator does not authenticate source identity or grant permission. It is not connected to a production adapter. |
| Engine evidence access | `SOURCE_BLOCKED` / `UNKNOWN` by project and field | `missions/QO-AC001/ENGINE_EVIDENCE_INTEGRATION_REQUEST.md`; `source-approval-manifest.json` has zero entries; production engine-evidence path lists are empty. | Futures remains workflow-document-only, Polymarket remains README/schema-only, and OV1 identity remains `UNKNOWN`. Fresh owner authorization and a code-owned exact allowlist are prerequisites for any new artifact. |

## Campaign progress — after Mission 5

Mission 5 integrates recovery controls and the current campaign evidence into existing workspaces while preserving source boundaries. These current results do not rewrite the Mission 0 baseline above.

| Capability | Current campaign status | Evidence | Remaining limit |
|---|---|---|---|
| Ten named workspaces plus the separate Research Lab | `WORKING_VERIFIED` for fixed-source/model and automated-regression scope | `missions/QO-AC001/WORKSPACE_INTEGRATION_REPORT.md`; `npm test` passes 168 tests with one Windows symlink-permission skip; lint and typecheck pass. | Browser rendering, mobile layout, 125% zoom, and keyboard-only walkthrough are unverified under the active browser policy. |
| Local user-authored journal notes and export | `WORKING_VERIFIED` for the versioned validation/persistence contract | `docs/contracts/LOCAL_JOURNAL_NOTES_V1.md`; `tests/local-journal-notes.test.mjs` covers bounds, malformed bytes, stale writes, write/readback uncertainty, and export. | Browser storage is local and unencrypted; backups require user export; simultaneous cross-tab writes retain a documented non-atomic race. |
| Report discovery and active campaign evidence | `WORKING_VERIFIED` for fixed local path and digest behavior | `src/lib/reporting-contract.js` contains 29 fixed IDs; QO-AC001 campaign files and local note contract are included; Mission 5 report is available through the same digest-bound adapter. | Document declarations do not independently prove the assertions inside reports. |
| Source-backed engine evidence and Strategy Replay | `SOURCE_BLOCKED` / `UNKNOWN` by field | `missions/QO-AC001/ENGINE_EVIDENCE_INTEGRATION_REQUEST.md`; current `docs/INTEGRATION_MATRIX.md`; production Replay V1 allowlists remain empty. | No new engine source path or runtime feed was opened. |
| Visual and keyboard acceptance | `IMPLEMENTED_UNVERIFIED` | Semantic controls, focus styles, and responsive rules are present in source; no browser review was run. | Carry browser checks to the campaign UX/e2e missions if tooling policy allows. |

## Campaign progress — after Mission 6

Mission 6 adds local operations and restore support. The report status is `PARTIAL` because the root workspace remains occupied by a pre-existing legacy runner whose original foreground console is unavailable; the new launcher was instead verified in a separate checkout with isolated build output.

| Capability | Current campaign status | Evidence | Remaining limit |
|---|---|---|---|
| Foreground Windows launcher and production build identity | `WORKING_VERIFIED` for isolated production startup and shutdown | `missions/QO-AC001/LOCAL_STORAGE_OPERATIONS_REPORT.md`; isolated `qo:serve` printed `BUILD_VERIFIED` and `READY` for the exact compiled build, port, package version, source revision, and child PID; terminal Ctrl+C left the lock absent and port free. | The root port 3003 remains occupied by a legacy runner; the root build output was preserved and not rebuilt. Shortcut target was inspected but not launched. |
| Safe lock status and stale recovery | `WORKING_VERIFIED` for new-schema locks; legacy recovery remains fail-closed | `scripts/qo-local.mjs`; `tests/local-runner-contract.test.mjs`; isolated stale-lock recovery removed only a lock whose PID was absent and port free, without terminating a process. | Exact-CLI process scan and lock unlink retain a documented concurrency race and may miss alternate Next.js invocations. |
| Research Lab export and restore | `WORKING_VERIFIED` for bounded contract/store behavior and loopback route | `docs/contracts/RESEARCH_LAB_BACKUP_V1.md`; focused store tests; isolated GET/empty restore returned 200 and mismatched origin returned 403. | Backup omits candle partitions; a disk failure can leave a reported partial append. Digests do not authenticate authors. |
| User-authored note restore | `WORKING_VERIFIED` for validated merge contract | `docs/contracts/LOCAL_JOURNAL_NOTES_V1.md`; focused merge/conflict/readback tests. | Browser-profile local, unencrypted storage and non-atomic cross-tab writes remain. |
| Root workstation startup and browser acceptance | `BLOCKED` / `UNVERIFIED` | Root status identifies legacy PID 32948 and child 17300 on 127.0.0.1:3003; browser checks are prohibited by the active access policy. | Owner must close the exact legacy runner from its original console before root launcher/build verification; no visual claim is made. |

## Campaign progress — after Mission 7

Mission 7 fixes the local launcher’s redirected-directory boundary and two accessibility semantics without changing the locked visual design. Browser and visual checks remain unverified under the active browser policy; the root legacy runner remains untouched.

| Capability | Current campaign status | Evidence | Remaining limit |
|---|---|---|---|
| Launcher runtime/build path boundary | `WORKING_VERIFIED` for fixed-directory helper and focused tests | `scripts/qo-local-contract.mjs`; `tests/local-runner-contract.test.mjs` (canonical root, direct-child, missing-directory, and junction rejection). Launcher lock/log and Next output call sites are guarded. | No hostile runtime replacement was attempted against the active root runner; a concurrent local directory swap between validation and filesystem use remains possible. |
| Project-filter selected state and Research Lab table scrollers | `IMPLEMENTED_UNVERIFIED` | `aria-pressed` on project filters; named `role="region"` on five focusable horizontal table scrollers; `npm run lint` and `npm run typecheck` pass. | No screen reader, browser, responsive, or keyboard-only runtime check was available. |
| Mission 7 report discovery | `WORKING_VERIFIED` for fixed-path digest-bound index contract | `src/lib/reporting-contract.js` adds `QO-AC001-M07`; `tests/reporting-workspace.test.mjs` checks all 32 records and M7 `PARTIAL`. | Current-root report preview cannot safely be exercised in a browser; byte-index test covers the adapter contract. |
| Visual acceptance and root startup | `UNVERIFIED` / `BLOCKED` | Browser checks remain prohibited; `npm run qo:status` reports the legacy runner PID as present-unverified and port 3003 occupied. | Keep output untouched; visual acceptance requires allowed owner/browser workflow, and root production build requires safe closure of the exact legacy runner. |

## Campaign progress — after Mission 8

Mission 8 adds an explicit twelve-workflow evidence matrix and a validated Markdown report download for saved Research Lab runs. The workflow matrix reports deterministic engineering coverage separately from browser acceptance; the latter remains policy-denied.

| Capability | Current campaign status | Evidence | Remaining limit |
|---|---|---|---|
| Twelve requested workflow paths | `WORKING_VERIFIED` for cited deterministic model, contract, store, and launcher checks | `missions/QO-AC001/E2E_ACCEPTANCE_MATRIX.md`; command groups pass 35/35, 53/53, and 60/61 with one Windows symlink-fixture skip. | The counts are per command and include a repeated launcher suite; they are not a unique combined total. They do not prove rendered UI behavior. |
| Saved Research Lab run evidence report | `WORKING_VERIFIED` for serializer validation and content | `serializeResearchRunReportMarkdown`; `tests/research-lab.test.mjs` verifies exact run/source identifiers, all daily provenance, simulation limits, and rejection of altered data. | HTTP attachment and button flow await isolated production smoke in Mission 9; browser click remains unobserved. The report is a per-run download, not a static Reports registry item. |
| Mission 8 matrix discovery | `WORKING_VERIFIED` for fixed-path digest-bound index contract | `src/lib/reporting-contract.js` adds `QO-AC001-M08`; `tests/reporting-workspace.test.mjs` checks 33 fixed records and M8 `PARTIAL`. | A report declaration and digest bind bytes; they do not independently prove all statements in the report. |
| Browser UI E2E and engine evidence | `UNVERIFIED` / `SOURCE_BLOCKED` | Browser access remains denied; the source authorization and engine evidence contracts are unchanged. | Do not substitute synthetic engine records or use browser automation/alternate control surfaces. |

## Campaign progress — after Mission 9

The final local release candidate is an engineering-complete but partial acceptance: deterministic tests, byte-pinned data loading, production build, and local API workflows are verified; browser acceptance and engine-source integration retain their prior limits.

| Capability | Current campaign status | Evidence | Remaining limit |
|---|---|---|---|
| Windows checkout preserves pinned market evidence | `WORKING_VERIFIED` | `.gitattributes` disables text conversion for the exact 30-day catalog and normalized JSON partitions; all 31 files matched the admitted checkout byte-for-byte after the fix. | Other source files retain their existing Git text rules. |
| Fixed report discovery | `WORKING_VERIFIED` for fixed-path and digest behavior | The registry contains 37 fixed documents; the current-root and production report index returned 37/37 `AVAILABLE` / `VERIFIED`, including M9 `PARTIAL`. | A document digest proves the bytes read; it does not independently prove report claims. |
| Offline Research Lab production flow | `WORKING_VERIFIED` for local API behavior | The isolated production server read 8,640 complete candles, saved run `3372e8d042385917a56001a8aad977bce7139117bae9f866665baaafe13abb79`, returned its bounded Markdown evidence report, and passed backup/restore origin checks. | The result is `HYPOTHETICAL_OFFLINE_SIMULATION`; it does not validate an engine strategy or out-of-sample performance. |
| Local production build and foreground operations | `WORKING_VERIFIED` in the isolated checkout; root launch `BLOCKED` | Build `8dc90261-4e07-43a4-866e-16747f4ecbd3` from clean code revision `e151c9b4e4719d1bdd1988ac438064389f417c3a`; final isolated shutdown left lock absent and port 3101 free. | Root port 3003 remains occupied by the pre-existing runner; root output was not touched. |
| Engine evidence and Strategy Replay V1 | `SOURCE_INTEGRATION_BLOCKED` / `UNKNOWN` | Existing source authorization matrix and empty production Replay allowlists. | No new engine source paths or outcomes were accessed. |
| Browser visual, keyboard, and viewport acceptance | `VISUAL_ACCEPTANCE_PENDING` | No browser automation, screenshots, owner attestation, or alternate control surface was used. | Light/Dark, desktop, 375px, 125% zoom, keyboard-only and visible download behavior remain unverified. |
