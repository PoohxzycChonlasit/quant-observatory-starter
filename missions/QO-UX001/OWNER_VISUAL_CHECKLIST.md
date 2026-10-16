# QO-UX001 — Owner visual acceptance checklist

The interface is available from the Observatory's root route. To avoid the existing production process on 3001, launch an isolated local development server on 3002:

```powershell
Set-Location C:\quant\quant-observatory-starter
npm run dev -- --port 3002
```

Open `http://127.0.0.1:3002/`, choose **Market Data**, and do not enable a collector or live feed. Leave the existing port-3001 process alone unless you choose to manage it yourself.

## Visual and interaction checks

1. At desktop width, confirm **Explore — View all loaded historical candles** is selected and the complete `2026-09-30` UTC day is visible in the chart and volume panel.
2. Use previous/next and the date selector to inspect each of the three days. Confirm coverage stays at 864/864 total source rows, while Explore shows one full selected date at a time.
3. Select 2× and 4×, move the pan slider to its beginning and end, then reset to **Full day**. Confirm date boundaries and UTC labels remain correct.
4. Click candles and move the inspector slider. Confirm timestamp, OHLCV, cursor-selected statistics, and overlay curves refer to the selected candle, with no strategy return or PnL claim.
5. Switch explicitly to **Replay — Reveal candles one at a time**. Check the first candle, a short prefix, positions around 287/288, and the final candle. Confirm no chart candle, overlay, or metric passes the cursor; chart time spacing ends at the visible prefix.
6. Exercise Play, Pause, Step backward/forward, Restart, all speeds, and timeline boundaries. Confirm end-of-data pauses and Restart returns to the first source candle.
7. Toggle SMA/EMA overlays and compare the chart legend, price range, and selected statistics. Confirm volume bars remain horizontally aligned with candle slots.
8. Repeat in Light and Dark at desktop widths (e.g. 1440px and 1280px), then at exactly 375px wide. Check readable axes/labels and no page-level horizontal overflow.
9. Set actual browser zoom to 125% and repeat date selection, mode switch, replay controls, and evidence expansion. Record browser/version, viewport, zoom, and observations.
10. Expand source evidence and confirm each archive/checksum/CSV/normalized hash and source-time limitation remains readable. Do not edit data to force error states; automated tests cover malformed, missing, and changed source cases.

No screenshots are provided by QO-UX001. The automated browser-policy restriction means visual acceptance remains `UNVERIFIED` until these owner-operated checks are recorded.
