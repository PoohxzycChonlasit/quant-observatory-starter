# Security and license review — QO-MD002

## Scope and data handling

- The only network host used for acquisition was `data.binance.vision`, at the two fixed daily archive URLs and their companion `.CHECKSUM` URLs for 2026-09-30 and 2026-10-02. All requests used HTTPS, returned HTTP 200 on first attempt, followed no redirects, and stayed under the receipt's timeout and byte limits. The accepted 2026-10-01 artifact was reused without a new request.
- The transformer is offline-only and reads fixed Observatory-local paths. It applies archive/checksum/CSV SHA-256 pins; filename binding; one-member ZIP, regular-file, traversal, encryption, compression, expansion-size and CRC checks; exact CSV field/time validation; ordered unique five-minute timestamps; finite and internally consistent OHLCV; and row bounds.
- Narrow `.gitattributes` rules keep retained `.CHECKSUM` source bytes out of Windows newline conversion and keep the normalized JSON artifact on LF, preserving the recorded file digests across checkout.
- Raw archives, checksums, receipt and normalized output remain inside this Observatory repository. No source trading repository, registry, outcome, credential, wallet, account or protected dataset was accessed. No trading engine was run or modified. No WebSocket, polling, order, strategy signal, Replay admission, backtest or public deployment was activated.
- No source mutation was attempted. The accepted October 1 ZIP, checksum and normalized JSON remain byte-for-byte unchanged at their accepted hashes.

## License limitation

The accepted QO-MA001 terms evidence is reused; no new external terms lookup was made. It records Binance public-data terms as CC BY-NC-SA 4.0. This supports attributed local noncommercial research under the recorded interpretation. This authorization does not allow commercial redistribution, public hosting of these new datasets, sale of resulting market data, or removal of attribution. The publisher checksum establishes file consistency with its companion checksum, not market-data accuracy, completeness, or a warranty.

## Residual risks

- The previously documented Futures Git metadata/index race remains a known risk of the unrelated source adapter. MD002 did not access, stress-test or change that adapter; this mission's local market-data transform does not call Git or the source repositories.
- As with a local content-addressed fixed bundle, the UI pins known source digests. A future authorized source update requires a new review and new pins rather than silently accepting changed bytes.
- Browser rendering and visual error-panel behavior for the new UI remain `UNVERIFIED`; see [UI_ACCEPTANCE_REPORT.md](UI_ACCEPTANCE_REPORT.md).
