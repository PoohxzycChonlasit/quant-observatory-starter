# Quant Observatory

> **📍 Local monitoring workstation · No deployed integration**

A read-only interface for reviewing source evidence from Futures, Polymarket, and OV1. It separates what was observed from evidence freshness, source coverage, and actual runtime status.

[Workflow](#workflow) · [What to know](#what-to-know) · [Start here](#start-here) · [Document index](#document-index)

---

## Workflow

Documented flow; scope and evidence limits are listed below.

```mermaid
flowchart TD
    A["Approved source records"]
    B["Read-only evidence adapter"]
    C["Label source and freshness"]
    D["Review in local workspaces"]
    E["Open evidence or diagnostics"]
    A --> B --> C --> D --> E
```

**In order:** Approved source records → Read-only evidence adapter → Label source and freshness → Review in local workspaces → Open evidence or diagnostics.

## What to know

- **Accepted scope:** The project status records monitoring-core acceptance, which is narrower than cross-engine acceptance or a deployed release.
- **Replay:** The recorded research replay mission was partial. It is not proof of verified live feeds.
- **UI handoff:** The visual acceptance document is a checklist; unchecked items are not a passed gate.
- **Safety:** Read-only monitoring; no automatic repair, wallet, or order paths are authorized by the UI.

## Start here

Check the status and integration matrix to tell verified sources from missing or stale data. For local UI review, use the runbook in the previous README and the package commands. Do not infer connected feeds from a visible dashboard.

## Document index

| Open | File |
| --- | --- |
| Project status | [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) |
| Integration matrix | [`docs/INTEGRATION_MATRIX.md`](docs/INTEGRATION_MATRIX.md) |
| Architecture | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| Security gates | [`docs/SECURITY_GATES.md`](docs/SECURITY_GATES.md) |
| Quality gates | [`docs/QUALITY_GATES.md`](docs/QUALITY_GATES.md) |
| Owner visual checklist | [`missions/QO-FW001/OWNER_FINAL_ACCEPTANCE.md`](missions/QO-FW001/OWNER_FINAL_ACCEPTANCE.md) |
| Local scripts | [`package.json`](package.json) |
| Previous README (immutable reference) | [View at `390d06d`](https://github.com/PoohxzycChonlasit/quant-observatory-starter/blob/390d06df1970d272551537a33b516d357f0cfba0/README.md) |
