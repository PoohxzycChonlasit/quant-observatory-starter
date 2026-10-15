# Quality gates — measurable not performative

1. **Source truth:** every external bot metric links project/run/source timestamp, mode, and evidence SHA; absent facts visibly UNKNOWN.
2. **Read-only isolation:** adapters don't write to/execute origin bot repos; tests cover denied endpoints/actions.
3. **Data contracts:** reject malformed schema and impossible status transitions, preserve time zone and received/event time.
4. **Scientific semantics:** don't merge PnL from Backtest/Synthetic/Paper/Live; no invented win-rate confidence or shared options/futures execution model.
5. **UI fidelity:** approved design; functional tabs/search/filters; screen readers/keyboard; measured performance on a real browser.
6. **Agent harness:** mission state machine, deps, STOP/checkpoint/resume, no unauthorized advance, report evidence and SHA.
7. **Security:** no secrets, safe path handling, no public bind, no credentials, no wallet.
8. **Performance:** benchmark rather than claim 60 FPS; resources bounded; no unnecessary heavy background polling.
9. **Mission closure:** PASS requires artifact exists, verification commands/results and reviewer/evidence references; no check from summary alone.
10. **Commercial future:** not in current acceptance; public SaaS, billing and live trading require separate explicit owner authorization.

For initial starter package acceptance: `python scripts/validate_starter.py`, `python -m unittest discover -s tests -v`, `python scripts/missionctl.py status` and ZIP integrity/hash checks. **These validate the starter files and CLI only**, not production readiness or three engine integrations.
