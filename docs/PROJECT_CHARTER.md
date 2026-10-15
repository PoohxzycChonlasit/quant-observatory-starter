# QUANT OBSERVATORY — PROJECT CHARTER v1.0

Status: PLAN APPROVED IN PRINCIPLE; IMPLEMENTATION NOT STARTED / NOT RECONCILED  
Owner: project owner (manual approval for consequential operations)  
Primary integrator: one nominated Codex executor with ChatGPT planning and evidence review.  
Usage: private/local-first, not public SaaS.

## 1. User problem

The owner has three independent quantitative trading projects, numerous missions, historical runs, reports, gates and incidents. Their present status, blockers, failures, and experiment results are difficult to understand without manually reading multiple reports/logs.

**Product job:** Open one web app and (1) identify the latest verified state of each engine, (2) inspect market/strategy/run/evidence context, (3) diagnose and report issues, (4) visualize existing validated backtests/replay, and (5) take an evidence-backed improvement report to the owning engine/agent. The website monitors, does not automatically repair bots.

## 2. Scope

- Adaptive Multi-Regime Crypto Futures (crypto perpetuals)
- Polymarket EV Inventory Engine (binary/prediction markets)
- OV1 Adaptive Volatility Quant (crypto options / volatility)

The engines and their canonical research rules remain separate. Observability is a cross-cutting *read model*, not a unification of trading/settlement code.

## 3. Product capability inventory (30 grouped features)

A. Monitor: global overview; project workspaces; runtime health; research gates; alerts (5).  
B. Terminal: price charts; signals/decision overlay; order/position/fill viewer; market-specific panels; synchronized linked timeline (5).  
C. Analytics: PnL/equity; metrics; drawdown/risk; strategy/version/regime comparison (4).  
D. Backtest: historical run explorer; market replay; paper/shadow monitor; scenario/stress review (4).  
E. Reports: trading journal; experiment journal; source evidence/artifact explorer; Markdown/CSV exports (4).  
F. Diagnostics: incidents; decision/root-cause inspector; AI-assisted evidence-linked diagnostic report (3).  
G. Missions: mission board; agent/usage/resource monitor; run/experiment registry (3).  
H. Foundation: source adapters; normalized event/read store (2). Total = 30 **planned** feature groups, not existing implementation.

### First-value journey

1. Select project => show its **current verified gate/status**, not an inferred Running status.
2. Click an incident or blocked stage => inspect symptom, timestamps, report excerpt and original artifact reference.
3. Open historical run => see **mode**, dataset, provenance, result and uncertainty; missing events remain UNKNOWN.
4. Export a read-only `.md` diagnostic report => use it in the original engine's owner-controlled mission.

## 4. Success criteria

- First usable vertical slice loads **one real permissible artifact** into a visible, source-linked read-only screen.
- All three workspaces show VERIFIED/STALE/UNKNOWN/BLOCKED honestly; absence of data is never presented as zero.
- Project identity, evidence hash/path/ID, timestamp, data mode, and run identity available wherever a result is shown.
- Trading, experimental and financial results use consistent units; HISTORICAL, SYNTHETIC, SHADOW, PAPER, LIVE never silently merge.
- Reports explain finding, evidence, uncertainties, next bounded owner action.
- UI tests: linked selection, mode labels, empty/stale/error paths, keyboard, dual-theme and performance capture.
- Zero orders, zero credential reads, zero unauthorized source-modifying actions from the web app.

## 5. Explicit exclusions

- No strategy modifications from Observatory.
- No live deployment, auto-trading, approvals bypass or wallet/broker secrets.
- No production claim based on UI demo, synthetic or unqualified source data.
- No public registration, billing, social/marketplace or global SaaS at this stage.
- No bespoke charting engine, generic exchange connector suite or microservice infrastructure at inception.

## 6. Risks

- Source/runtime freshness unknown -> preflight reconciliation.
- Different accounting models -> project-specific valuation and fee/settlement handling.
- Protected outcomes/research gates -> allowlisting and inherited denial.
- Apparent UI smoothness hides stale data -> dual source/receipt timestamps and stale labels.
- Excessive scope -> small milestones and one tested vertical slice at a time.
- Overfitting and non-realistic fills -> integrate only validated historical evidence; no false extrapolation to performance.

## 7. Product success vs trading profitability

A successful Observatory is *not* evidence that a bot can trade profitably. Improvements must be validated separately by each engine's research and risk gates. A losing strategy with clear and reproducible evidence is still a valid Observatory result.
