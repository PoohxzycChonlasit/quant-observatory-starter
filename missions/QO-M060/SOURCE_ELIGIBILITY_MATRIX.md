# QO-M060 Source Eligibility Matrix

**Finding:** no accepted historical market or run instance is eligible for replay or backtest integration. No source trading repository, external data workspace, shadow worktree, restricted dataset, credential store, or engine was accessed for this finding. The classifications below reuse the accepted Observatory inventory; they are not fresh observations of external repositories.

`UNKNOWN` means the accepted inventory does not establish whether a record instance exists. `BLOCKED` marks a surface explicitly outside this mission's access. `NOT_APPLICABLE` means the cited artifact is a document/schema, not an instance of the replay data being evaluated. No trading-data instance is `ELIGIBLE`.

## Accepted source inventory

| Project | Accepted basis | What it establishes | Replay consequence |
|---|---|---|---|
| Adaptive Multi-Regime Crypto Futures | Repository id `adaptive-futures`, `main` at `594f0486e52a74676a0e1b8b7f8a6475697c999b`; fixed workflow artifact `docs/ai_os/CURRENT_LOOP.md`, SHA-256 `ce7a6b7235a2867b303f11398a13b3f8a691a9445421c65123de4a157fe0a2b7`. | The accepted monitor can verify a governance workflow-document claim. | That document has no candle, decision-event, run, fill, or simulation instance; it is not replay evidence. |
| Polymarket EV Inventory Engine | Accepted `main` snapshot `d8e3d7bb17ec776b3e0ecccca35604d2c4a66d3e`; fixed committed blobs: `README.md` SHA-256 `056450b60bf30ec60767e2ccacdb5e18099c309f3fb68f2ca257c29b13112861`, `schemas/run_manifest.schema.json` `29924a25967e1668cfe41c4690c3950ea3fdf420e3e6aff1e72fe1aab363efb8`, and `schemas/event.schema.json` `9dca23e817a7da3f58b9220d4f4aa3bee2535c46374de01fa36d537c79fb2754`. | The README and schemas are accepted documents/contracts; the README records bootstrap-only state. | Schemas define possible shapes but are not run/event instances. No replay or backtest record is admitted. |
| OV1 Adaptive Volatility Quant | No approved source repository identity or read surface in the accepted M000 inventory. | No source observation is available. | No source path may be inferred from the project name. |

These source identifiers, revisions, and blob digests are copied from `docs/INTEGRATION_MATRIX.md` and accepted M000/M030/M040/M050 reports. QO-M060 did not re-read the source repositories.

## Candidate data classification

| Project | Candidate evidence | Classification | Exact accepted basis / limitation |
|---|---|---|---|
| Futures | Historical market candles | UNKNOWN | Only the approved workflow document is in the accepted Futures read surface; no candle instance is recorded. |
| Futures | Timestamped strategy decisions | UNKNOWN | No decision-event instance is recorded; a closed workflow task is not a strategy decision stream. |
| Futures | Backtest runs and metrics | UNKNOWN | No metric-bearing run instance is recorded; the linked older report's deliverables remain unverified. |
| Futures | Orders, fills, and event records | UNKNOWN | No eligible instance is listed; runtime, execution, orders, fills, and outcomes were not read. |
| Futures | Simulation configuration | UNKNOWN | No run configuration artifact is in the accepted inventory. |
| Futures | Dataset provenance and source-event timestamps | UNKNOWN | The accepted workflow-document digest is not a dataset digest or source-event timestamp. |
| Futures | `docs/ai_os/CURRENT_LOOP.md` workflow document | NOT_APPLICABLE | It supports only the approved workflow-document claim and contains no replay records. |
| Polymarket | Historical market candles | UNKNOWN | The accepted fixed README/schema blobs contain no eligible candle instance. |
| Polymarket | Timestamped strategy decisions | UNKNOWN | No run/event instance is available in the approved committed-blob surface. |
| Polymarket | Backtest runs and metrics | UNKNOWN | The README and run-manifest schema are documents, not a run instance or metric record. |
| Polymarket | Orders, fills, and event records | UNKNOWN | The event schema defines shape only; no event instance is approved. |
| Polymarket | Simulation configuration | UNKNOWN | No simulation configuration instance is listed in the accepted inventory. |
| Polymarket | Dataset provenance and source-event timestamps | UNKNOWN | The accepted blob digests identify documents, not a replay dataset or event timestamp. |
| Polymarket | Fixed README and schema blobs | NOT_APPLICABLE | Accepted as document/schema integrity evidence, not as historical market or run evidence. |
| OV1 | Historical market candles | UNKNOWN | No approved source identity or read surface exists in the accepted inventory. |
| OV1 | Timestamped strategy decisions | UNKNOWN | No approved source identity or read surface exists in the accepted inventory. |
| OV1 | Backtest runs and metrics | UNKNOWN | No approved source identity or read surface exists in the accepted inventory. |
| OV1 | Orders, fills, and event records | UNKNOWN | No approved source identity or read surface exists in the accepted inventory. |
| OV1 | Simulation configuration | UNKNOWN | No approved source identity or read surface exists in the accepted inventory. |
| OV1 | Dataset provenance and source-event timestamps | UNKNOWN | No approved source identity or read surface exists in the accepted inventory. |

## Explicitly excluded candidates

| Candidate | Classification | Basis |
|---|---|---|
| Polymarket external data workspace, protected shadow worktrees, and protected outcomes | BLOCKED | Excluded by `docs/contracts/GLOBAL_MONITOR_V1.md`, `docs/contracts/REPORTING_WORKSPACE_V1.md`, and `docs/SECURITY_GATES.md`; not opened. |
| Futures/OV1 protected outcomes, credentials, wallets, and unapproved runtime paths | BLOCKED | Explicit security-gate boundary; not opened or probed. |
| `docs/contracts/EVENT_CONTRACT_PROPOSAL.md` | NOT_APPLICABLE | Proposed contract text only; it does not admit or prove an actual source record. |
| Local mission reports and status documents | NOT_APPLICABLE | Observatory-derived documents and declared mission statuses are not trading-run evidence. |

## Admission decision and smallest owner action

The production replay source-path allowlist is empty for Futures, Polymarket, and OV1. No source adapter or read endpoint was added because none can be bound to an eligible historical artifact without guessing a path or expanding authority.

To admit the first source in a future bounded task, the owner must select and approve **one exact historical artifact** by project/repository identity, immutable revision, fixed relative path and expected SHA-256, plus its declared mode, timestamp/ordering semantics, schema, and fill assumptions if any. That approval would authorize only the named read surface; it would not authorize source writes, execution, restricted outcomes, or other artifacts.
