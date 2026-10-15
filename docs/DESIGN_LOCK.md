# QUANT OBSERVATORY — DESIGN LOCK v1.0

Design decision: **FROZEN FOR IMPLEMENTATION**, owner-approved visual direction (2026-10-16).  
Primary reference: `design_reference/APPROVED_UI_REFERENCE.png`. All figures shown are illustrative, **not actual trading/financial results**.

## 1. Visual DNA

Pixel-inspired, precision-oriented research workstation. Tight alignment, fine 1px separators, squared/minimally rounded controls, tactile segmented toolbars, crisp charts, restrained dotted/pixel motifs, readable high-density tabular data. Avoid generic SaaS hero/KPI-card layouts, neon/glow, gradients, gratuitous status pills, strong shadows and exaggerated motion.

### Theme modes

- LIGHT default: warm off-white (`#F7F5F0`) canvas, white/cream panels (`#FFFEFA`), ink (`#202328`), muted text (`#62666E`), separators (`#D6D4CE`).
- DARK: neutral graphite (`#15181C`) canvas, layers (`#1C2025`), warm-light text (`#ECEBE6`), secondary (`#A3A8AE`), separators (`#343A42`).
- Both use **the same semantic series**, adjusted for legibility, and allow a visible theme switch.
- Token HEX values are **starting candidates**, not verified accessibility colors: theme testing can adjust shades without changing approved design identity.

### Non-emotional, restrained accent system

| Semantic role | Light draft token | Dark draft token | Use |
|---|---|---|---|
| Candle up / project Futures | `#159DAD` | `#5BC7D1` | rises, selected timeseries |
| Candle down | `#7B8087` | `#D1D3D5` | declines, monochrome-neutral |
| Polymarket / second series | `#A078D5` | `#C19AEF` | venue identity, comparisons |
| Options / attention | `#C7963C` | `#E0BC6F` | options identity, caution |
| Supporting blue | `#477DC6` | `#82ACEE` | indicators, selected paths |
| Critical status | neutral bold + text/icon; optional muted plum | neutral bold + text/icon; optional muted plum | do not rely on color alone |

**No red/green as the default buy/sell, up/down, order-book or PnL semantic pair.** A metric's sign uses `+ / −`, triangle/direction, label and tabular figures. Default order book can use cyan-toned bid and gray/plum ask but must label SIDES and direction explicitly. Chart colors configurable per user without overriding safety status labels.

## 2. Type (Latin + Thai)

- Pixel/terminal feel in logo, section microhead and numeric instrumentation; never force an all-pixel font on Thai body copy.
- Evaluate an open-licensed readable Thai sans (e.g. Noto Sans Thai) for UI/body, a Latin sans for menus, and a tabular mono font for numeric columns; check Thai tone marks at 100% and 125% zoom, licenses, text width and font loading.
- Market numerals align decimal points; use true units, consistent sign and locale. Thai text must not be clipped in dense rows.

## 3. Desktop workspace grid

- Persistent compact app header: workspace/project/source mode/time/theme.
- Left rail: Overview, Terminal, Replay, Analytics, Journal, Incidents, Missions, Reports, Settings; collapsible.
- Terminal: chart is largest working canvas, docked order book, right decision/risk inspector, bottom synchronized tabbed journal/orders/logs.
- Overview: three engines, last verified state and timestamp, performance only when comparable/authorized, incidents and recent evidence.
- Analytics: run comparisons, equity/drawdown, metric tables, provenance and research findings.
- Mobile: clear read-only inspector/navigation, not forced complete professional multi-panel desktop parity.

## 4. Controls and interactions

- Dock/panel resizing where it materially helps; layout preset + reset + local persistence.
- Context-linked chart marker -> event row -> inspector -> source evidence.
- Charts pan/zoom without remounting entire page; decimate/virtualize on large series.
- Keyboard access, visible focus, tooltips, adequate semantic labels, reduced-motion support.
- Theme and candle color customization as user-controlled preferences, separate from data truth/state.
- Show empty/error/stale/unknown/offline/demo/paper/replay as genuinely different states.

## 5. Performance/QA goals (not yet achieved)

- Smooth panning/panel resizing on target desktop with a **60 FPS aspiration**, measured, not presumed.
- Web Vitals guidance when deployed: p75 INP <=200 ms, LCP <=2.5 s, CLS <=0.1. Local desktop instrument independently.
- Visual snapshots: light + dark at 1920x1080, 1440x900, 1280x800, and a narrow viewport; Thai and English content; edge cases with large/negative numbers.
- Human design review: compare to approved reference on layout and density; no generic AI dashboard template regression.

## 6. Lock/change process

- Source-of-truth visual direction does not change without explicit owner decision.
- Accessibility fixes, accurate status/data labels, required source timestamps and non-destructive layout issues can be repaired without changing the visual concept.
- No misleading demo numbers in production views. Demo mode clearly watermarked.
- Maintain `DESIGN_CHANGELOG.md` only if/when real design changes are accepted.
