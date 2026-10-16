# QO-M070 UX/UI Verification

## Environment and method

- Windows PowerShell; Node.js `v24.15.0`, npm `11.12.1`, Next.js `16.4.0`; local production server on `127.0.0.1:3107`.
- Microsoft Edge through the Codex CUA browser, at a 1280×900 desktop viewport and a 375×812 mobile viewport.
- Reviewed the approved reference and the existing design lock. Captures came from the rendered application; no image model or synthetic asset was used.

## Verified interactions and states

- Navigated through Overview, Trading Terminal, Replay & Backtest, Analytics, Trade Journal, Incidents, AI Missions, Reports, and Settings; the brand link returns to Overview.
- Project selector filtered the source inventory to exactly Futures, Polymarket, or OV1, and restored all three with “All engines”. Evidence detail exposed the approved Futures path/digest and Polymarket committed paths/digests.
- Replay remained empty with no admitted dataset; step/play controls were disabled and the UI explained the source-time requirement.
- Analytics showed no eligible run metrics, unknown return/drawdown/win rate, and no series. The journal showed `EMPTY` and stated this does not establish that an engine had no trades.
- Incidents showed zero supported incident conditions and a separate diagnostic inspector that kept causes unknown. Mission Center showed M060 `PARTIAL` and M070 within the separate core acceptance receipt scope; the view labels mission data as local metadata only.
- Report index and integrity-bound download behavior were verified by production API smoke; details are in `MISSION_REPORT.md`.

## Layout, themes, and readability

| Viewport | Theme | Observed document width | Result |
|---|---|---:|---|
| 1280×900 | Light | 1265px | PASS; no horizontal overflow beyond the 15px browser scroll gutter. |
| 1280×900 | Dark | 1265px | PASS; same layout and status distinctions. |
| 375×812 | Light | 360px | PASS; no horizontal document overflow beyond the 15px scroll gutter. Navigation is horizontally scrollable. |
| 375×812 | Dark | 360px | PASS; same responsive structure and status distinctions. |

The desktop and mobile captures showed the locked warm monochrome/graphite shell, cyan accents for rising series, neutral gray for falling series, and purple/amber project accents. English and Thai empty-state copy rendered in Edge with the configured Thai-capable font fallback. The compact typography follows the approved workstation density.

Representative text-token contrast ratios, calculated from the CSS token hex colors against their corresponding canvas/panel backgrounds:

| Pair | Contrast |
|---|---:|
| Light ink / canvas | 14.46:1 |
| Light muted / canvas | 5.29:1 |
| Light quiet / panel | 5.31:1 |
| Light accent text / panel | 5.64:1 |
| Dark ink / canvas | 14.92:1 |
| Dark muted / canvas | 7.44:1 |
| Dark quiet / panel | 6.42:1 |
| Dark accent text / panel | 8.21:1 |

These are representative token pairs, not a complete automated contrast audit of every status, chart, and focus color.

## Accessibility and verification limits

- The global search wrapper now exposes a visible `:focus-within` outline. The source inventory is a labeled, `tabIndex=0` region with a focus-visible outline. The brand link selects Overview before returning to the main content.
- The stylesheet includes a `prefers-reduced-motion: reduce` rule that removes smooth scrolling and reduces transitions/animations.
- Keyboard-only activation and scroll-through of every table column were not driven by the available browser automation API. Semantics, labels, tab stops, and focus styles were inspected; keyboard-only workflow status remains `UNVERIFIED`.
- Actual browser zoom at 125% remains `UNVERIFIED`; CUA exposed viewport sizing but no browser zoom control. Changing viewport size is not a substitute for zoom.
- Screenshots were returned as inline CUA captures for desktop Light/Dark and mobile Light/Dark. The CUA interface exposed no filesystem export path, so persistent screenshot files could not be saved under this mission directory.
- No controlled live API outage was induced for the UI. Missing, malformed, oversized, and changed local evidence paths are covered by disposable unit-test fixtures; M060's prior controlled report-index error/retry result remains accepted evidence.
