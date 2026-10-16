# UI acceptance report — QO-MD002

## Engineering implementation

The Market Data Explorer now presents the verified 2026-09-30 through 2026-10-02 UTC sample, per-day source and checksum evidence, coverage and gap counts, UTC day selection, previous/next day controls, and one continuous 864-candle historical cursor. Existing play/pause, restart, step, speed, overlay, volume, and OHLCV inspection controls remain. Both charts use a trailing source-time window capped at 288 five-minute slots and preserve empty intervals; the analytics calculation still receives the complete causal cursor prefix. Light/Dark theme tokens and the existing pixel-inspired component styles are retained.

Production browser acceptance is `UNVERIFIED`. This mission's browser policy prohibits retrying denied automated access or using alternate automation. No UI screenshot, actual viewport measurement, browser zoom measurement, or rendering observation was produced for MD002. The previous owner-reported 375×812, 125% Edge zoom, and error-panel results are recorded separately as `OWNER_ATTESTATION_ONLY` and are not MD002 browser proof.

## Owner-run acceptance steps

1. Start the local Observatory in the repository with `npm run dev` and open its local Market Data workspace in the owner's normal browser. Do not enable a network collector or market feed.
2. In Light and Dark themes, confirm the historical-only banner, 2026-09-30—2026-10-02 range, 864/864 rows, three complete days, zero gaps, and the existing cyan UP / gray DOWN candle colors.
3. Use the date selector and Previous day / Next day controls. Confirm each day moves to its first 00:00 UTC candle, the disabled boundary buttons behave correctly, and no source row is created during navigation.
4. Move the timeline through positions 287 and 288 and confirm the chart crosses midnight smoothly while the selected date and full UTC cursor update. Confirm the final position is 864/864, forward step is disabled, playback stops at the end, and Restart begins at the first row.
5. At an intermediate position, inspect OHLCV, overlay and volume values. Confirm chart candles stop at the cursor, the visible chart is capped at 288 source-time slots, and the displayed formulas remain market statistics rather than strategy results or PnL.
6. At 375×812, check that navigation, timeline, source details, and chart have no horizontal page overflow. At 125% actual browser zoom, repeat the date navigation and inspect source evidence. Record browser/version, actual viewport and zoom, and screenshots if available.
7. Expand each daily evidence detail and confirm source URLs, archive/checksum/CSV/normalized digests, per-day coverage, retained path, and the October 1 capture-time `UNKNOWN`. Confirm the display stays historical and does not claim engine runtime or current market state.

The fixed bundle's contract tests exercise missing and malformed source states. This production UI has no test-only source injection control, so do not mutate the source artifact to force those panels; record a visual check of those panels only if an approved test harness is separately available.

Record the observations in an owner-provided addendum or screenshot set before marking visual acceptance complete. Until then, MD002's overall verdict remains `PARTIAL`.
