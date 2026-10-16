# QO-M070 Performance Benchmark

## Environment and method

- Windows PowerShell, Node.js `v24.15.0`, npm `11.12.1`, Next.js `16.4.0`, local production server at `127.0.0.1:3107`.
- HTTP timings use five sequential Node `fetch` samples per endpoint, with elapsed time around response headers and full body read. Values are local request/response times, not browser paint or user-perceived targets.
- Source-adapter comparison used two direct samples per adapter pair. No CPU, memory, React render, FPS, or browser heap instrumentation was available.

## API measurements

| Endpoint | HTTP | Bytes | Median | Maximum | Notes |
|---|---:|---:|---:|---:|---|
| `/` | 200 | 17,743 | 5.43 ms | 91.28 ms | First sample was the cold outlier; remaining samples were 4.27–6.73 ms. This is HTML response time, not full page load. |
| `/api/global-status` | 200 | 2,058 | 754.56 ms | 794.89 ms | All three projects returned with the expected independent source/workflow/research/freshness/runtime states. |
| `/api/futures/workflow-status` | 200 | 708 | 675.36 ms | 729.72 ms | Existing Futures adapter remains in place. |
| `/api/mission-center` | 200 | 8,355 | 7.78 ms | 11.41 ms | Core campaign selected; M070 `RUNNING`, M060 `PARTIAL` at measurement time. |

The Global Monitor previously queried the independent Futures and Polymarket adapters sequentially: five HTTP samples had a 1,472.31 ms median and 1,548.32 ms maximum. Direct adapter-pair checks measured 1,310.9–1,350.1 ms sequentially and 725.1–764.6 ms with `Promise.all`. The adapter calls are now started concurrently; response order remains Futures, Polymarket, OV1, and each failure still maps independently to `ERROR`. The five post-change route samples measured 702.03–794.89 ms (754.56 ms median), approximately 48.7% below the prior median in this local run.

## Browser and unmeasured areas

- Navigation click-to-updated-heading/body round trips across the main workspaces ranged from 304 ms to 571 ms (median 383 ms) in a single post-build browser pass. This includes the CUA automation round trip and any data refresh; it is not a browser rendering metric.
- CUA's page context did not expose the browser Performance API, so LCP/CLS/INP and full initial-page-load timing are `UNVERIFIED`.
- CPU, RAM, browser heap, FPS, re-render count, and large-table stress were not measured. The authorized source inventory contains only three projects; no artificial trading or market rows were introduced to create a larger benchmark.
- No performance threshold was defined. The one verified avoidable delay—sequential independent source reads—was reduced without changing source semantics. No broader dependency or rendering rewrite was attempted.
