# Frontend UX/UI implementation contract — design frozen

Read `docs/DESIGN_LOCK.md` and see `design/reference/APPROVED_UI_REFERENCE.png` (SHA in `design/reference/SHA256.txt`). The **approved image is a conceptual reference, NOT real PnL**.

## Product task hierarchy
1. Within seconds: identify each bot's verified/UNKNOWN state and timestamps; no faux-LIVE badges.
2. In one action: navigate from summary → project → incident/run/evidence.
3. In Trading Terminal: chart gets the largest canvas; orderbook/market data on the right, orders/journal dock below, synchronized event inspector.
4. In Analytics: run ID, cohort, costs, expectancy and drawdown, with honest data-mode distinctions.
5. In Replay: causal event ordering, no look-ahead, explicit data source/time zone and simulation assumptions.
6. In Missions: show progress, agent identity, accepted SHAs, review and report without permitting source-engine edits.

## Layout and visual system
- Pixel-inspired strict grid, narrow separators, squared buttons and subdued halftone motifs. Never generic elevated KPI-bento SaaS.
- Default warm light; dark graphite switch; cyan UP, off-white/gray DOWN, purple Polymarket, amber Options. No green/red as paired up/down/bid/ask/PnL semantics.
- UI body Thai + English must be legible. Pixel font is for brand/headings/short numbers only; choose and bundle **licensed** Thai sans and neutral mono later after checking licenses. Do not embed or redistribute fonts casually.
- User-adjustable chart palette with Reset to Locked Default. Use signs and labels for negative/positive/direction/status, never color alone.
- Responsive read-only inspector on narrow viewport; desktop trading panels first.

## Functional baselines
- Chart controls, toggles, tabs, select, filters and export buttons must work as advertised. No inert UI or unsupported action buttons.
- Data must be from verified adapters, or explicit UNKNOWN/NO SOURCE/STALE. For visual tests, use an unmistakable DEMO watermark and fixture provenance.
- Theme preference persisted locally when implemented; keyboard focus, accessibility, reduced motion.
- Large journal/event rows virtualized when needed. Measure real UI frame time, chart pan/zoom and memory before optimizing; avoid motion distracting from price changes.

## Technology candidates (not yet installed)
Next.js + TypeScript, custom CSS tokens/Tailwind, React Aria for tricky controls, TradingView Lightweight Charts for candles, TanStack Query/Table, React Resizable Panels if needed. Determine versions and dependency licensing at QO-M010; do not install every optional chart/animation library.

## Screenshot acceptance
1920x1080, 1440x900, 1280x800, one narrow viewport; Light/Dark; positive/negative/empty/stale/unknown; Thai/English body legibility. Compare density, spacing, alignment, chart dominance to reference. Human signoff for aesthetics, automated tests for controls/structure.
