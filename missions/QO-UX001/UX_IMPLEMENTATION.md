# QO-UX001 — UX implementation record

## Updated interface

The Market Data workspace now opens with an explicit mode selector and defaults to Explore. The page leads with instrument/source identity and verification state, date selection, chart, volume, and context-specific controls. `How to use this chart` gives a short first-time sequence. Detailed source and formula evidence remains accessible in collapsed disclosures.

Explore shows the complete selected UTC day, with previous/next date controls, full-day/2×/4× zoom, a bounded pan slider, chart selection, and a keyboard-operable candle inspector slider. Replay explicitly reveals only the prefix through its timeline cursor and provides play, pause, single-step, restart, speed, selected timestamp, and progress. Replay price/volume windows fit the visible prefix and remain capped at 288 time slots.

Price and time ticks are clearer, selected candles have a vertical focus line, candle hover titles provide OHLCV, and the inspector shows source timestamps and units. SMA/EMA toggles have a visible legend; volume uses the same horizontal source-time domain as price. The design continues to use the existing ivory/graphite tokens, cyan rises, neutral declines, and pixel-inspired controls. Responsive rules target narrow screens without changing the design direction.

## Changed files

- `src/components/market-data-explorer.tsx` — mode selection, separate mode-specific analytics slices, date/inspection controls, evidence disclosures, chart focus and replay transport.
- `src/lib/market-chart-model.js` — fixed-time Explore windows, chart price/volume domains, UTC ticks, overlay/date helpers, and bounded Replay cursor advancement.
- `src/app/globals.css` — chart hierarchy, aligned price/volume layout, clearer controls, focus treatment and narrow-screen rules.
- `src/components/observatory-shell.tsx` — update Market Data nav description to reflect three verified days.
- `tests/market-chart-model.test.mjs` — deterministic chart/window/mode behavior checks.

No chart dependency was added. No canonical candle data, contracts, source allowlists, engine repositories, network collectors, trading paths, or outcomes were changed or activated. Readable browser rendering is not claimed until owner-operated visual review.
