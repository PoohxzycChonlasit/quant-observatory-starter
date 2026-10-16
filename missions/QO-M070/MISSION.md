# QO-M070 — Quant Observatory Monitoring Core Acceptance

Status: **AUTHORIZED — QO-CORE-ACCEPTANCE-001 / QO-M070 only.** The user-pasted attachment `454aae19-de32-4f37-a1d2-ac9c6ad0b5df` authorizes this mission only. The receipt is an owner assertion recorded separately; the local harness does not authenticate the user's identity. Dependencies: QO-M050. Optional QO-M060 remains PARTIAL and does not block Monitoring Core acceptance.

## Objective
Perform end-to-end quality acceptance and bounded hardening of the existing Quant Observatory Monitoring Core. M070 may accept the Monitoring Core independently; QO-M060 remains PARTIAL, historical replay is not integrated, and no replay dataset is approved.

## Expected output
Monitoring Core acceptance, UX/UI verification, performance benchmark, security/reliability review, local run guide, and a mission closeout report. Save local browser screenshots under this directory only if the available browser tooling supports file export.

## Non-negotiable boundary
No public deployment, trading permission, replay data access/admission, or QO-RS002/later work. No source-engine writes or execution, protected datasets, live market collection, wallets, or credentials. General constraints from `AGENTS.md` and `docs/SECURITY_GATES.md` remain in force.

## Verification and acceptance
- Record inspected source paths and exact version/Git SHA; UNKNOWN when unavailable.
- Provide command/test evidence relevant to output, include counterexamples or failures.
- Deliver mission-specific `MISSION_REPORT.md` and update `docs/PROJECT_STATUS.md` **only with verified results**.
- Use single integrator, selective read-only specialist reviews, bounded resource budget.
- Don't claim PASS merely because files exist. STOP if authority or source access is unsafe.
- Full-product acceptance is prohibited; historical replay remains PARTIAL until source-backed replay is independently verified.

## Handoff
After verification report PASS/PARTIAL/BLOCKED/FAIL and propose at most one bounded next mission (or next approved item in a separately authorized campaign).
