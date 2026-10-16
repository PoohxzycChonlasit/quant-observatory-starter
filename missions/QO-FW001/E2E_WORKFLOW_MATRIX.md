# QO-FW001 end-to-end workflow matrix

This matrix distinguishes code/model/API checks from browser-observed end-to-end acceptance. The campaign explicitly forbids automated browser access. Therefore **0/8 workflows are browser-observed PASS**, even where underlying contracts or API paths pass automated checks.

| # | Workflow | Expected result and source | Automated/model evidence | Browser E2E | Remaining verification |
|---:|---|---|---|---|---|
| 1 | Overview → select project → inspect evidence → open related report/diagnostic | Fixed read-only source evidence, then fixed local report; engine state is not inferred from a report. | Existing Global Monitor contract tests and report registry checks; URL navigation model tests. No production Global Monitor request was made in this mission. | UNVERIFIED | Owner checks project selection, evidence inspector, link destination, and browser Back. |
| 2 | Market Data → Explore → select day/candle → review market analytics | Accepted 864-candle local dataset and causal market-derived indicators only. | Existing market-data/analytics contract and cursor tests; full JS regression suite. | UNVERIFIED | Owner checks date selection, candle detail, chart, and analytics in both themes. |
| 3 | Market Data → Replay → step/play → inspect metrics → return to Explore | Visible candle prefix and metrics remain bounded by replay cursor; no strategy results. | Existing market replay and analytics model tests; full JS regression suite. | UNVERIFIED | Owner checks transport, cursor causality, and return navigation. |
| 4 | Strategy Replay → inspect source blocker → open market-only Replay | Strategy replay stays empty/disabled; destination is explicitly labeled historical market replay. | Existing Replay V1 admission tests, navigation-state model tests, and code review of the fixed cross-workspace link. | UNVERIFIED | Owner checks labels and navigation do not imply engine replay/backtest. |
| 5 | Reports → search/category/availability filter → preview → digest-bound download | Fixed report IDs only; preview and download must match indexed SHA-256; changed/missing data fails closed. | Reporting adapter tests plus final production HTTP checks for index, preview, download, unknown ID, and digest mismatch. | UNVERIFIED | Owner checks report filters, preview readability, integrity status, and download affordance. |
| 6 | Incident → filter source/severity/project/state → inspect evidence/report | Filters change only the derived local incident list; acknowledgement remains local and does not resolve a source issue. | Existing diagnostics/acknowledgment tests; source-filter implementation review. No browser interaction test. | UNVERIFIED | Owner checks combined filters, evidence details, related link, and local acknowledgement wording. |
| 7 | Mission → inspect dependency/authorization/report → next permitted action | Local mission metadata and report-declared status remain separate from runtime/authorization receipts. | Mission Center contract tests plus final local API smoke; fixed report index and report declaration checks. | UNVERIFIED | Owner checks QO-FW001 row, historical campaign selection, report link, and no launch control. |
| 8 | Settings → change theme/density/timezone → reload → reset | Validated browser-local preferences; source UTC timestamps remain canonical; reset returns defaults. | Preference parser/store tests and timestamp formatter tests; full JS regression suite. | UNVERIFIED | Owner checks persistence through reload and reset in Light/Dark at 375px and desktop. |

## Count

- Browser-observed full workflows: **0/8 PASS**.
- Underlying model/contract/API verification exists for all eight, but it is not equivalent to visual or browser E2E evidence.
- Report workflow API path is checked directly against a production build. Mission Center API is local-only. No endpoint that reads the Futures or Polymarket project repositories was called for this matrix.
