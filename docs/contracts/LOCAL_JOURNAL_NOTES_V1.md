# Local Journal Notes v1

## Purpose and separation

`qo.local-journal-notes.v1` stores optional user-authored research notes in the current browser's local storage. It is a separate workspace beside the source-backed Trade Journal. Notes are not engine records, trades, decisions, orders, fills, source events, market observations, or performance outcomes.

The source journal stays `record_state: EMPTY` with `rows: []` until an eligible source-event instance is approved and ingested. Saving or exporting a local note does not change that source state.

## Contract

- Storage key: `qo-local-journal-notes.v1`.
- Exact top-level keys: `schema_version`, `note_state`, and `notes`.
- `schema_version` is `qo.local-journal-notes.v1` and `note_state` is `USER_AUTHORED_LOCAL_NOTES`.
- Each note has exactly `id`, `title`, and `body`. There are no project IDs, source paths, event timestamps, trade IDs, or status fields.
- IDs are unique ASCII letters, digits, `_`, or `-`, from 1 to 64 characters.
- Titles are trimmed, nonempty, and at most 120 characters. Bodies are trimmed, nonempty, and at most 5,000 characters.
- The store contains at most 50 notes and at most 256 KiB of UTF-8 JSON.
- New notes appear first. Deletion affects only the selected browser-local note.
- Before replacing the store, the editor compares the current validated store with the version it loaded. A mismatch returns `LOCAL_NOTES_CONFLICT` without writing and offers a reload action. A browser storage event refreshes the editor when another tab changes the note key.
- Browser storage read/write failures and malformed saved content remain explicit errors. Invalid bytes are not overwritten by a save attempt.
- A failure after `setItem` is attempted is `LOCAL_NOTE_WRITE_UNVERIFIED`; reload before deciding whether to retry. The read-then-write conflict check is not an atomic compare-and-swap, so near-simultaneous writes in separate tabs can still race.
- Export is a JSON copy of the validated schema. Export time is intentionally omitted; no source or event time is invented.
- Restore accepts the same exact schema and merges into the current browser store. Existing notes remain; repeated identical IDs are idempotent, while a duplicate ID with different content is rejected. The complete import and merged store are validated against the 50-note / 256 KiB limits before the compare-before-write persistence step.
- Imported bytes are not authenticated. Malformed current localStorage is preserved and is not overwritten by import. Import uses the same non-atomic browser storage path and retains the documented cross-tab race limitation.

## Security and limitations

Rendering uses escaped text. The store has no server endpoint, filesystem path, trading-engine access, or network action. It is local to one browser profile, is not encrypted, and does not provide backup until the user downloads an export. A successful local write is not a source-integrity claim or a trading record.
