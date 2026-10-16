import assert from "node:assert/strict";
import test from "node:test";
import {
  LOCAL_JOURNAL_NOTES,
  appendLocalJournalNote,
  createEmptyLocalJournalNotes,
  mergeLocalJournalNotes,
  readLocalJournalNotes,
  removeLocalJournalNote,
  saveLocalJournalNotes,
  serializeLocalJournalNotesExport,
  validateLocalJournalNotes,
} from "../src/lib/local-journal-notes.js";

class MemoryStorage {
  values = new Map();

  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, value); }
}

test("local journal notes are visibly typed as user-authored data with no source event fields", () => {
  const store = appendLocalJournalNote(createEmptyLocalJournalNotes(), "Research thought", "Check the hourly market summary.", "note-1");
  assert.deepEqual(store, {
    schema_version: "qo.local-journal-notes.v1",
    note_state: "USER_AUTHORED_LOCAL_NOTES",
    notes: [{ id: "note-1", title: "Research thought", body: "Check the hourly market summary." }],
  });
  assert.equal("project_id" in store.notes[0], false);
  assert.equal("source_timestamp_utc" in store.notes[0], false);
  assert.equal("trade_id" in store.notes[0], false);
  assert.deepEqual(validateLocalJournalNotes(store), store);
});

test("local note persistence round-trips, verifies the write, and exports a bounded JSON document", () => {
  const storage = new MemoryStorage();
  const store = appendLocalJournalNote(createEmptyLocalJournalNotes(), "Idea", "User note only.", "note_2");
  assert.deepEqual(saveLocalJournalNotes(storage, store), { status: "ready", store });
  assert.deepEqual(readLocalJournalNotes(storage), { status: "ready", store });
  assert.equal(JSON.parse(serializeLocalJournalNotesExport(store)).note_state, "USER_AUTHORED_LOCAL_NOTES");
  assert.match(serializeLocalJournalNotesExport(store), /"schema_version": "qo.local-journal-notes.v1"/);
});

test("malformed saved data and unavailable storage stay explicit and are not overwritten", () => {
  const storage = new MemoryStorage();
  const malformed = "{ malformed";
  storage.setItem(LOCAL_JOURNAL_NOTES.storageKey, malformed);
  assert.deepEqual(readLocalJournalNotes(storage), { status: "error", reason: "LOCAL_NOTES_INVALID" });
  assert.deepEqual(saveLocalJournalNotes(storage, createEmptyLocalJournalNotes()), { status: "error", reason: "LOCAL_NOTES_INVALID", write_attempted: false });
  assert.equal(storage.getItem(LOCAL_JOURNAL_NOTES.storageKey), malformed);

  const denied = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  assert.deepEqual(readLocalJournalNotes(denied), { status: "error", reason: "LOCAL_NOTE_STORAGE_UNAVAILABLE" });
  assert.deepEqual(saveLocalJournalNotes(denied, createEmptyLocalJournalNotes()), { status: "error", reason: "LOCAL_NOTE_STORAGE_UNAVAILABLE", write_attempted: false });
});

test("notes enforce exact keys, safe limits, unique IDs, and explicit removal", () => {
  const store = appendLocalJournalNote(createEmptyLocalJournalNotes(), "One", "First.", "one");
  assert.throws(() => validateLocalJournalNotes({ ...store, notes: [{ ...store.notes[0], source_status: "VERIFIED" }] }));
  assert.throws(() => appendLocalJournalNote(store, "Duplicate", "Second.", "one"));
  assert.throws(() => appendLocalJournalNote(store, "", "Blank title.", "two"));
  assert.throws(() => appendLocalJournalNote(store, "Too long", "x".repeat(LOCAL_JOURNAL_NOTES.maxBodyChars + 1), "two"));
  assert.deepEqual(removeLocalJournalNote(store, "one").notes, []);
  assert.throws(() => removeLocalJournalNote(store, "missing"));
});

test("local note restore merges without replacing current notes and rejects divergent IDs", () => {
  const current = appendLocalJournalNote(createEmptyLocalJournalNotes(), "Current", "Keep this note.", "same");
  const backup = appendLocalJournalNote(createEmptyLocalJournalNotes(), "Recovered", "Restore this note.", "restored");
  const merged = mergeLocalJournalNotes(current, backup);
  assert.deepEqual(merged.notes.map((note) => note.id), ["restored", "same"]);
  assert.deepEqual(mergeLocalJournalNotes(merged, backup), merged);
  assert.throws(
    () => mergeLocalJournalNotes(current, appendLocalJournalNote(createEmptyLocalJournalNotes(), "Different", "Conflict.", "same")),
    (error) => error.code === "LOCAL_NOTES_IMPORT_CONFLICT",
  );
  assert.throws(() => mergeLocalJournalNotes(current, { ...backup, unexpected: true }), (error) => error.code === "LOCAL_NOTES_INVALID");
});

test("note store bounds both note count and UTF-8 storage size", () => {
  const tooMany = Array.from({ length: LOCAL_JOURNAL_NOTES.maxNotes + 1 }, (_, index) => ({ id: `n-${index}`, title: "Short", body: "Text." }));
  assert.throws(() => validateLocalJournalNotes({ ...createEmptyLocalJournalNotes(), notes: tooMany }));

  const tooLarge = Array.from({ length: 20 }, (_, index) => ({ id: `n-${index}`, title: "Wide", body: "界".repeat(5000) }));
  assert.throws(() => validateLocalJournalNotes({ ...createEmptyLocalJournalNotes(), notes: tooLarge }), (error) => error.code === "LOCAL_NOTES_TOO_LARGE");

  const storage = new MemoryStorage();
  storage.setItem(LOCAL_JOURNAL_NOTES.storageKey, " ".repeat(LOCAL_JOURNAL_NOTES.maxStoreBytes + 1));
  assert.deepEqual(readLocalJournalNotes(storage), { status: "error", reason: "LOCAL_NOTES_TOO_LARGE" });
});

test("a throwing local note write is reported as unverified after its write attempt", () => {
  const storage = {
    getItem() { return null; },
    setItem() { throw new Error("quota"); },
  };
  const store = appendLocalJournalNote(createEmptyLocalJournalNotes(), "Idea", "Not saved.", "note-3");
  assert.deepEqual(saveLocalJournalNotes(storage, store), { status: "error", reason: "LOCAL_NOTE_WRITE_UNVERIFIED", write_attempted: true });
});

test("stale browser state cannot overwrite notes saved since the editor loaded", () => {
  const storage = new MemoryStorage();
  const staleBase = createEmptyLocalJournalNotes();
  const firstTab = appendLocalJournalNote(staleBase, "First tab", "Keep this note.", "first");
  assert.deepEqual(saveLocalJournalNotes(storage, firstTab, staleBase), { status: "ready", store: firstTab });

  const staleWrite = appendLocalJournalNote(staleBase, "Second tab", "This must not erase the first note.", "second");
  assert.deepEqual(saveLocalJournalNotes(storage, staleWrite, staleBase), {
    status: "error",
    reason: "LOCAL_NOTES_CONFLICT",
    write_attempted: false,
  });
  assert.deepEqual(readLocalJournalNotes(storage), { status: "ready", store: firstTab });
});

test("write verification failures are reported as unverified after a write attempt", () => {
  let written = false;
  const storage = {
    getItem() {
      if (written) throw new Error("readback denied");
      return null;
    },
    setItem() { written = true; },
  };
  const store = appendLocalJournalNote(createEmptyLocalJournalNotes(), "Idea", "Readback cannot verify this write.", "note-4");
  assert.deepEqual(saveLocalJournalNotes(storage, store, createEmptyLocalJournalNotes()), {
    status: "error",
    reason: "LOCAL_NOTE_WRITE_UNVERIFIED",
    write_attempted: true,
  });
  assert.equal(written, true);
});
