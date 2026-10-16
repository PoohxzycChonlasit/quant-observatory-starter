# QO-VA001 — Error-State Verification

## Result: `UNVERIFIED` in the production component

The three states are covered at the source-contract level, but the production component was not rendered with synthetic fault fixtures. Browser access to the local app was denied, and the component has no built-in QA fixture switch. Canonical PD001 data was not modified.

| Fixture | Contract-level result | Production UI result |
|---|---|---|
| Missing source (`undefined`) | `missing`, reason `SOURCE_NOT_CONFIGURED` | UNVERIFIED |
| Malformed provenance | `error`, reason `PUBLIC_MARKET_PROVENANCE_INVALID` | UNVERIFIED |
| Changed normalized candle under the original pinned digest | `error`, reason `PUBLIC_MARKET_CANDLE_DIGEST_INVALID` | UNVERIFIED |

Evidence: `tests/public-market-contract.test.mjs` exercises missing, malformed, and changed-digest cases; the full `npm test` run passed. That does not prove browser rendering.

Static inspection of `src/components/market-data-explorer.tsx` shows that every non-`ready` state returns `EmptyMarketState`; the analytics workspace and playback controls are rendered only for `ready`. The component's missing copy is `UNKNOWN · No approved local public-market archive is configured.` Its validation-error copy includes `ERROR`, the reason code, and `Candle rows are withheld.` This is code-path evidence only: no claim is made that stale metrics are visually absent, the labels are legible, evidence remains consistent, or recovery renders correctly in a browser.

## Isolated owner verification

Use a disposable copy of the current commit. At the existing `resolvePublicMarketReadState(candleDocument)` boundary, temporarily select one fixture at a time: `undefined`; a cloned document with invalid provenance; and a cloned document with one candle value changed while the pinned digest remains unchanged. Rebuild and open that disposable app in a browser that can reach its local address. Confirm the state label/reason, withheld metrics, absent playback controls, and that restoring the valid bundled document then rebuilding and reloading shows only verified data. Keep this adapter out of the canonical checkout and discard the disposable copy after the check.
