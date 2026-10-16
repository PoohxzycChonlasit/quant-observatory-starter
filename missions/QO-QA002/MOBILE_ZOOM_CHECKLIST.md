# QO-QA002 — Mobile and Zoom Checklist

Use the isolated application procedure in `OWNER_RUN_GUIDE.md`. Record each result as `PASS`, `FAIL`, or `UNVERIFIED`; add screenshot filenames and notes to `EVIDENCE_INTAKE_TEMPLATE.md`. Do not use the canonical checkout or agent-controlled browser.

## Mobile: 375 × 812 CSS pixels

1. In Microsoft Edge, open DevTools with **F12** (or **Ctrl+Shift+I**). Turn on the device toolbar with **Ctrl+Shift+M**.
2. Choose **Responsive** and enter width **375** and height **812**. These fields represent CSS viewport dimensions. Do not use a device preset or DPR as a substitute.
3. Open the DevTools Console and evaluate:

   ```js
   ({
     innerWidth,
     innerHeight,
     clientWidth: document.documentElement.clientWidth,
     documentWidth: document.documentElement.scrollWidth,
     bodyWidth: document.body.scrollWidth,
     devicePixelRatio
   })
   ```

   Record `innerWidth` and `innerHeight`; require 375 and 812. Record DPR separately. Check `documentWidth <= clientWidth` for document-level horizontal overflow; inspect `bodyWidth` as supporting evidence.

4. Test both **Use light theme** and **Use dark theme**.
5. In each theme, inspect main navigation, chart and candles, all moving-average overlays, volume chart, metric groups, OHLCV inspector, source evidence details, and methodology details.
6. Exercise restart/play/pause, step backward/forward, speed selection, and timeline slider. Check the first-candle insufficient-history labels and end-of-data behavior.
7. Click within the page and use Tab/Shift+Tab. Confirm visible focus, usable controls, readable labels, wrapping, and no clipped critical content.
8. Save screenshots outside the checkout. Include viewport, theme, browser/version, zoom, and workspace in each filename. Do not claim a screenshot was saved until the file exists.

## Actual browser zoom: 125%

1. Turn off device emulation or return to a normal browser tab. In Edge's **Settings and more (…) → Zoom**, choose **125%**.
2. Confirm the browser menu displays **125%**. Record that display and browser version; do not infer zoom from `devicePixelRatio`, CSS transform, or CSS `zoom`.
3. At genuine 125% browser zoom, inspect navigation, chart, controls, metric cards, source/methodology details, tables/evidence, text wrapping, clipped information, and document overflow.
4. Record the observed viewport at this zoom separately from the 375×812 mobile test. Save screenshots with `zoom-125` in the filename.
5. Restore the browser zoom to its prior setting after capturing evidence.

If the browser cannot set or visibly confirm 125%, mark that gate `UNVERIFIED`; do not approximate it.
