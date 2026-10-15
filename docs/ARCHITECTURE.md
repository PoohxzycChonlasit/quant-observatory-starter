# QUANT OBSERVATORY — TECHNICAL ARCHITECTURE v1.0

Status: PROPOSED; repository access/actual source interfaces still unverified. Local-first. No live trading control.

## 1. Proposed layers

```text
    OWNER / BROWSER
      Next.js UI (TypeScript, Tailwind, custom tokens)
      Overview | Terminal | Replay | Analytics | Journal | Incidents | Missions | Reports
                       |
                   READ ONLY
                Local BFF/API
       validate requests, filter, annotate truth & timestamps
                       |
           SQLite derived read index
      events / runs / missions / incidents / evidence refs
                       ^
       idempotent snapshot ingestion + schema checks
                       ^
          per-project READ-ONLY ADAPTERS
          /             |                 \
     Futures          Polymarket           OV1
   original repo     original repo       original repo

   [OPTIONAL, LATER] Isolated bounded read-only AI summarizer
   [OPTIONAL, LATER] Validated engine-owned Replay/Paper viewers

   HARD DENY: order endpoints, API wallets, broker credentials,
   edits to source bot code, autonomous live/paper campaigns.
```

**Rule:** First connect to proven accepted reports/snapshots. Do not build a new simulation/trading engine before identifying and qualifying existing engine-owned components.

## 2. Initial technology shortlist

- Next.js + TypeScript for UI/BFF; localhost-only initially.
- Custom semantic CSS tokens + Tailwind; headless interactive primitives only as needed.
- TradingView Lightweight Charts for main candlestick/replay view; test chart overlays, attribution/license and data adapters.
- TanStack Table + optional Virtual for logs/tables; **only** use AG Grid if necessary.
- TanStack Query for bounded stale-aware polling; avoid unconditional sub-second polling and giant re-render trees.
- React Resizable Panels first; consider full docking later only if justified by tasks.
- SQLite for derived local indexes with migration versioning; original repo files remain source of truth.
- Python read-only adapters where file parsing/report conversion needs Python. No always-on heavy collector initially.

## 3. Source, data, and truth

Canonical minimal **event envelope proposal**:

```text
schema_version, project_id, event_id, run_id?, mission_id?,
source_artifact_path_or_id, source_hash, source_git_sha?,
mode [RESEARCH|SYNTHETIC|BACKTEST|REPLAY|SHADOW|PAPER|LIVE],
event_type, time_event_utc?, time_observed_utc?, time_ingested_utc,
entity_id?, venue?, instrument?, strategy_version?,
status [VERIFIED|PARTIAL|UNKNOWN|STALE|REJECTED],
units?, currency?, evidence_refs[], payload (allowlisted)
```

- Mode from source evidence, not guessed from result format or UI tab.
- Separate `process_health` from `research_gate` from `market_data_health` from `execution_mode`.
- Preserve nullable timestamps; no 'now' as fake event time.
- Data freshness computed from real observed/ingested timestamps with per-source budgets.
- Idempotent importer with stable evidence hash + event identity; append/import derived records without rewriting original records.
- Never merge equity, paper PnL, synthetic outcomes or different currencies into a single displayed total without explicit, validated reconciliation.
- Source path exposure: use safe evidence IDs and allowlisted roots; sanitize path/credentials before UI/API exposure.

## 4. Streaming vs polling

MVP: bounded refresh of local indexed data, with meaningful source timestamps. Later: streaming only if source supports admissible real feed and there is a measurable UX benefit. The UI may be smooth even without low-latency data. Polling/replay logic must not run heavy jobs inside Next.js handlers.

## 5. Research / diagnostic pipeline

`verified artifact -> normalized data -> rule-based symptom detector -> evidence-backed incident -> optional AI explanation -> owner handoff`.

Incident categories: DATA, STRATEGY, EXECUTION, RISK, RUNTIME, SCIENCE. Hypotheses are tentative until tested; do not confuse a plausible explanation with root-cause verification.

AI is read-only; it drafts possible causes, counterevidence and next tests. To fix a bot, the owner starts **another independent mission in the owning engine repository**.

## 6. Security and resource boundaries

- Bind web only to localhost initially; no internet exposure or cloud deployment without new review.
- Read-only dedicated file adapter paths; deny access to environment secrets, wallets, broker config, protected outcomes, credential directories.
- Set total worker cap: `MAX_HEAVY_CONCURRENCY=1`, optional browser/test processes bounded with cleanup.
- No simultaneous heavy engines for UI preview; no 24/7 costly collectors.
- Limit import batch size, file read size, job duration, retained logs, CPU/RAM and cache memory. Values measured and set during first preflight.
- Safe cancellation, checkpoint/resume, limited retry budget, no endless loops, no runaway polling.

## 7. Testing strategy

- Contract tests: missing/invalid/stale data, duplicate events, cross-project contamination, source hash mismatch.
- Golden fixture tests using **sanitized permitted** examples only (never private/gated outcomes).
- UI behavior tests: navigation, selected project, theme, chart/event/table synchronization, Markdown export, keyboard.
- Visual regression: approved v1 ref compared for light/dark and key viewports; screenshots are layout benchmarks not pixel-identical demands.
- Performance: browser traces for chart pan, scroll, resize, idle RAM/CPU on user hardware.
- Negative controls: app must not offer real order endpoints; ensure source directories unchanged.

## 8. Decision to postpone

Cloud hosting, user accounts, paid subscriptions, live broker connections, public Plugin SDK, multi-tenant architecture, orderflow premium charts and autonomous code repair are not in the first product.
