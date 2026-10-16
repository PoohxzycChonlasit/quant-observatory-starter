const NOTES_SCHEMA = "qo.local-journal-notes.v1";
const NOTES_STATE = "USER_AUTHORED_LOCAL_NOTES";
const NOTES_STORAGE_KEY = "qo-local-journal-notes.v1";
const MAX_NOTES = 50;
const MAX_TITLE_CHARS = 120;
const MAX_BODY_CHARS = 5000;
const MAX_STORE_BYTES = 256 * 1024;
const STORE_KEYS = ["schema_version", "note_state", "notes"];
const NOTE_KEYS = ["id", "title", "body"];

export class LocalJournalNotesError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "LocalJournalNotesError";
    this.code = code;
  }
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** @param {Record<string, unknown>} value @param {string[]} keys */
function hasExactKeys(value, keys) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

/** @returns {{ schema_version: string, note_state: string, notes: { id: string, title: string, body: string }[] }} */
export function createEmptyLocalJournalNotes() {
  return { schema_version: NOTES_SCHEMA, note_state: NOTES_STATE, notes: [] };
}

/** @param {unknown} value @returns {ReturnType<typeof createEmptyLocalJournalNotes>} */
export function validateLocalJournalNotes(value) {
  if (!isPlainRecord(value) || !hasExactKeys(value, STORE_KEYS)
    || value.schema_version !== NOTES_SCHEMA
    || value.note_state !== NOTES_STATE
    || !Array.isArray(value.notes) || value.notes.length > MAX_NOTES) {
    throw new LocalJournalNotesError("LOCAL_NOTES_INVALID");
  }

  const ids = new Set();
  for (const note of value.notes) {
    if (!isPlainRecord(note) || !hasExactKeys(note, NOTE_KEYS)
      || typeof note.id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(note.id) || ids.has(note.id)
      || typeof note.title !== "string" || note.title.length < 1 || note.title.length > MAX_TITLE_CHARS || note.title.trim() !== note.title
      || typeof note.body !== "string" || note.body.length < 1 || note.body.length > MAX_BODY_CHARS || note.body.trim() !== note.body) {
      throw new LocalJournalNotesError("LOCAL_NOTES_INVALID");
    }
    ids.add(note.id);
  }

  if (new TextEncoder().encode(JSON.stringify(value)).length > MAX_STORE_BYTES) {
    throw new LocalJournalNotesError("LOCAL_NOTES_TOO_LARGE");
  }
  return /** @type {{ schema_version: string, note_state: string, notes: { id: string, title: string, body: string }[] }} */ (value);
}

/** @param {unknown} current @param {string} title @param {string} body @param {string} id */
export function appendLocalJournalNote(current, title, body, id) {
  const store = validateLocalJournalNotes(current);
  const nextTitle = typeof title === "string" ? title.trim() : "";
  const nextBody = typeof body === "string" ? body.trim() : "";
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id) || !nextTitle || nextTitle.length > MAX_TITLE_CHARS
    || !nextBody || nextBody.length > MAX_BODY_CHARS || store.notes.some((note) => note.id === id)) {
    throw new LocalJournalNotesError("LOCAL_NOTE_INPUT_INVALID");
  }
  if (store.notes.length >= MAX_NOTES) throw new LocalJournalNotesError("LOCAL_NOTES_LIMIT_REACHED");
  return validateLocalJournalNotes({ ...store, notes: [{ id, title: nextTitle, body: nextBody }, ...store.notes] });
}

/** @param {unknown} current @param {string} id */
export function removeLocalJournalNote(current, id) {
  const store = validateLocalJournalNotes(current);
  if (typeof id !== "string" || !store.notes.some((note) => note.id === id)) {
    throw new LocalJournalNotesError("LOCAL_NOTE_NOT_FOUND");
  }
  return validateLocalJournalNotes({ ...store, notes: store.notes.filter((note) => note.id !== id) });
}

/** Merge a validated backup without replacing existing notes or accepting divergent duplicate IDs. */
/** @param {unknown} current @param {unknown} imported */
export function mergeLocalJournalNotes(current, imported) {
  const currentStore = validateLocalJournalNotes(current);
  const importedStore = validateLocalJournalNotes(imported);
  const existingById = new Map(currentStore.notes.map((note) => [note.id, note]));
  const additions = [];
  for (const note of importedStore.notes) {
    const existing = existingById.get(note.id);
    if (existing) {
      if (existing.title !== note.title || existing.body !== note.body) {
        throw new LocalJournalNotesError("LOCAL_NOTES_IMPORT_CONFLICT");
      }
      continue;
    }
    additions.push(note);
  }
  return validateLocalJournalNotes({
    ...currentStore,
    notes: [...additions, ...currentStore.notes],
  });
}

/** @param {{ getItem?: (key: string) => string | null }} storage @returns {{ status: "ready", store: ReturnType<typeof createEmptyLocalJournalNotes> } | { status: "error", reason: string }} */
export function readLocalJournalNotes(storage) {
  try {
    if (typeof storage?.getItem !== "function") throw new LocalJournalNotesError("LOCAL_NOTE_STORAGE_UNAVAILABLE");
    const raw = storage.getItem(NOTES_STORAGE_KEY);
    if (raw === null) return { status: "ready", store: createEmptyLocalJournalNotes() };
    if (raw.length > MAX_STORE_BYTES) throw new LocalJournalNotesError("LOCAL_NOTES_TOO_LARGE");
    if (new TextEncoder().encode(raw).length > MAX_STORE_BYTES) throw new LocalJournalNotesError("LOCAL_NOTES_TOO_LARGE");
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new LocalJournalNotesError("LOCAL_NOTES_INVALID");
    }
    return { status: "ready", store: validateLocalJournalNotes(parsed) };
  } catch (error) {
    return {
      status: "error",
      reason: error instanceof LocalJournalNotesError ? error.code : "LOCAL_NOTE_STORAGE_UNAVAILABLE",
    };
  }
}

/** @param {{ getItem?: (key: string) => string | null, setItem?: (key: string, value: string) => void }} storage @param {unknown} value @param {unknown} [expectedCurrent] @returns {{ status: "ready", store: ReturnType<typeof createEmptyLocalJournalNotes> } | { status: "error", reason: string, write_attempted: boolean }} */
export function saveLocalJournalNotes(storage, value, expectedCurrent = undefined) {
  let store;
  let writeAttempted = false;
  try {
    store = validateLocalJournalNotes(value);
    if (typeof storage?.setItem !== "function" || typeof storage?.getItem !== "function") {
      throw new LocalJournalNotesError("LOCAL_NOTE_STORAGE_UNAVAILABLE");
    }
    const current = readLocalJournalNotes(storage);
    if (current.status === "error") throw new LocalJournalNotesError(current.reason ?? "LOCAL_NOTES_INVALID");
    if (expectedCurrent !== undefined) {
      const expected = validateLocalJournalNotes(expectedCurrent);
      /** @param {ReturnType<typeof createEmptyLocalJournalNotes>} candidate */
      const normalize = (candidate) => ({
        schema_version: candidate.schema_version,
        note_state: candidate.note_state,
        notes: candidate.notes.map(({ id, title, body }) => ({ id, title, body })),
      });
      if (JSON.stringify(normalize(current.store)) !== JSON.stringify(normalize(expected))) {
        throw new LocalJournalNotesError("LOCAL_NOTES_CONFLICT");
      }
    }
    const serialized = JSON.stringify(store);
    writeAttempted = true;
    storage.setItem(NOTES_STORAGE_KEY, serialized);
    let readBack;
    try {
      readBack = storage.getItem(NOTES_STORAGE_KEY);
    } catch {
      throw new LocalJournalNotesError("LOCAL_NOTE_WRITE_UNVERIFIED");
    }
    if (readBack !== serialized) throw new LocalJournalNotesError("LOCAL_NOTE_WRITE_UNVERIFIED");
    return { status: "ready", store };
  } catch (error) {
    return {
      status: "error",
      reason: writeAttempted
        ? "LOCAL_NOTE_WRITE_UNVERIFIED"
        : error instanceof LocalJournalNotesError ? error.code : "LOCAL_NOTE_STORAGE_UNAVAILABLE",
      write_attempted: writeAttempted,
    };
  }
}

/** @param {unknown} value */
export function serializeLocalJournalNotesExport(value) {
  const store = validateLocalJournalNotes(value);
  return `${JSON.stringify(store, null, 2)}\n`;
}

export const LOCAL_JOURNAL_NOTES = Object.freeze({
  schemaVersion: NOTES_SCHEMA,
  storageKey: NOTES_STORAGE_KEY,
  maxNotes: MAX_NOTES,
  maxTitleChars: MAX_TITLE_CHARS,
  maxBodyChars: MAX_BODY_CHARS,
  maxStoreBytes: MAX_STORE_BYTES,
});
