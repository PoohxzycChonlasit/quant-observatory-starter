# QO-AC001 Security Review

Status: **PARTIAL**

## Scope and evidence

This is the campaign-close security review of the Observatory-local changes and existing source boundary. It consolidates the source allowlist and Mission 6–8 evidence. It does not reopen the closed engine-source audits or establish permission for new paths.

| Boundary | Verified evidence | Result |
|---|---|---|
| Futures source | Existing M020 workflow-document adapter only; exact path and Git artifact checks are covered by `tests/futures-workflow-contract.test.mjs`. | No new path, repository operation, runtime, trade, or outcome evidence was accessed. |
| Polymarket source | Existing approved README/schema-integrity adapter only; committed bytes are bound to Git HEAD in `tests/global-monitor.test.mjs`. | Runtime, event instances, protected outcomes, performance and research remain UNKNOWN/SOURCE_BLOCKED. |
| OV1 source | No approved repository identity or read surface in `SOURCE_AUTHORIZATION_MATRIX.md`. | Identity and all source statuses remain UNKNOWN. No search or access was performed. |
| Public market data | Fixed `data.binance.vision` BTCUSDT USD-M Futures 5m catalog and retained archives under the exact allowlist. | Static history only; CC BY-NC-SA 4.0 attributed local noncommercial use. No live API, WebSocket, other host, or publication. |
| Strategy Replay V1 | Existing production source allowlists are empty. | No engine replay admission. Market candles and hypothetical Lab runs remain separate. |
| Local Research Lab | Fixed catalog adapter, exact run validation, bounded local store and loopback API. | No source-engine write or execution path. No trading operation was activated. |

## Mission 8 report-export review

- `GET /api/research-lab/report` accepts exactly one lowercase 64-hex `run_id` query and rejects additional or repeated query fields.
- The handler reads through the existing fixed local store, which rechecks file identity and validates the full run contract and digest. Serialization validates the run again before rendering.
- The response is Markdown with `no-store` and `nosniff` headers, a filename derived only from the validated hexadecimal run ID, and an 8 MiB output cap. The client separately checks media type and output size. The request does not mutate the store.
- The serializer escapes dynamic Markdown text and code spans, emits exact run/catalog/candle and per-day source references, labels absent run/source publication timestamps `UNKNOWN`, and identifies all outputs as `HYPOTHETICAL_OFFLINE_SIMULATION`. The unkeyed digest is explicitly not described as a signature.
- The new endpoint exposes the same local saved run already returned by the existing local run-detail API. It adds no engine evidence, filesystem selector, network fetch, credentials, or source timestamp.
- An independent read-only static review of this M8 serializer/route path found no actionable issue in scope; it did not verify browser behavior or replace the M9 production checks.

## Mission 9 checkout and production review

- A fresh isolated Windows checkout with `core.autocrlf=true` initially changed the exact bytes of `catalog.json` and all 30 normalized JSON partitions. The digest-pinned catalog adapter returned `PUBLIC_MARKET_CATALOG_DIGEST_INVALID`; it did not expose unverified candles or save a run.
- Comparison of the fixed 31 files showed the only difference was CRLF conversion. `.gitattributes` now disables text conversion for the fixed catalog and normalized partitions. After the correction, each isolated file matched the admitted main checkout byte-for-byte; the adapter reported the 30-day catalog `AVAILABLE` with 8,640 complete rows.
- The production smoke used only loopback port 3101 and the committed fixed catalog. It verified the build identity, 37 fixed report records, validated hypothetical run/report output, bounded same-origin restore, and rejection of a mismatched origin. No browser automation or external endpoint was used.

## Residual risks and limits

- Browser policy denied visual, keyboard-only, Light/Dark, and download-button observation. No browser automation, raw CDP, or alternate control surface was used.
- The local runner is intended for loopback. It is not an authenticated multi-user service; the local machine/user boundary remains the trust boundary.
- M7's fixed-directory check and subsequent path-based filesystem operation are not atomic against a hostile concurrent directory swap. No attack was attempted against the live root runtime.
- The Research Lab store performs path/file identity checks, but compare/open/unlink sequences retain a local filesystem race window.
- Root runner status is `LEGACY_PRESENT`, identity `76c8f9b7-1cfb-49c9-a07c-c6bdc0d8e849`, PID 32948 `PRESENT_UNVERIFIED`. Current process inspection shows PID 32948 running this repository's `node scripts/qo-local.mjs serve --port 3003`, with child PID 17300 running `next start --hostname 127.0.0.1 --port 3003` on `127.0.0.1:3003`. The root build ID was unchanged; neither process nor `.next-qo-full-web` was modified.
- The previously recorded Futures Git metadata/index race remains a known residual; this campaign did not exercise or change it.
- No secrets, wallet material, source-engine credentials, restricted outcomes, or protected dataset paths were opened.

## Conclusion

The reviewed local additions preserve fixed source boundaries and hypothetical-result classification. This review is `PARTIAL` because visual browser checks are policy-denied and the documented local filesystem/process races remain. It does not certify source-engine integration, live trading, or public deployment.
