const STORAGE_KEY = "qo-incident-acknowledgements.v1";
const STORAGE_CHANGE_EVENT = "qo-incident-acknowledgements-changed";
export const ACK_STORAGE_UNAVAILABLE = "\u0000storage-unavailable";
const MAX_ACKNOWLEDGEMENTS = 100;
const INCIDENT_ID_PATTERN = /^inc-[a-f0-9]{16}$/;
const UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

/** @param {unknown} value @returns {value is string} */
function isCanonicalUtc(value) {
  if (typeof value !== "string" || !UTC_PATTERN.test(value)) return false;
  try {
    return new Date(value).toISOString() === value;
  } catch {
    return false;
  }
}

/** Local storage is user-controlled display metadata, never source or resolution state. */
/** @param {unknown} raw @returns {Record<string, string>} */
export function parseAcknowledgements(raw) {
  if (typeof raw !== "string" || raw.length > 32 * 1024) return {};
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    return {};
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)
    || value.schema_version !== "qo.incident-acknowledgements.v1"
    || value.records === null || typeof value.records !== "object" || Array.isArray(value.records)) return {};
  const records = Object.entries(value.records)
    .filter(([id, timestamp]) => INCIDENT_ID_PATTERN.test(id) && isCanonicalUtc(timestamp))
    .sort((left, right) => left[1].localeCompare(right[1]))
    .slice(-MAX_ACKNOWLEDGEMENTS);
  return Object.fromEntries(records);
}

/** @param {Record<string, string>} acknowledgements */
export function serializeAcknowledgements(acknowledgements) {
  const safe = Object.entries(acknowledgements)
    .filter(([id, timestamp]) => INCIDENT_ID_PATTERN.test(id) && isCanonicalUtc(timestamp))
    .sort((left, right) => left[1].localeCompare(right[1]))
    .slice(-MAX_ACKNOWLEDGEMENTS);
  return JSON.stringify({
    schema_version: "qo.incident-acknowledgements.v1",
    records: Object.fromEntries(safe),
  });
}

/** @param {Storage | null | undefined} storage */
export function readAcknowledgements(storage) {
  try {
    return parseAcknowledgements(storage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    return {};
  }
}

/** @param {() => void} onChange */
export function subscribeAcknowledgementChanges(onChange) {
  window.addEventListener("storage", onChange);
  window.addEventListener(STORAGE_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(STORAGE_CHANGE_EVENT, onChange);
  };
}

/** @returns {string} */
export function getAcknowledgementSnapshot() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return ACK_STORAGE_UNAVAILABLE;
  }
}

/** @returns {string} */
export function getAcknowledgementServerSnapshot() {
  return "";
}

export function notifyAcknowledgementChanges() {
  window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
}

/** @param {Storage | null | undefined} storage @param {Record<string, string>} acknowledgements */
export function writeAcknowledgements(storage, acknowledgements) {
  try {
    if (!storage) return false;
    storage.setItem(STORAGE_KEY, serializeAcknowledgements(acknowledgements));
    return true;
  } catch {
    return false;
  }
}

/** @param {unknown} incidentId @param {unknown} acknowledgedAtUtc @returns {Record<string, string> | null} */
export function createAcknowledgement(incidentId, acknowledgedAtUtc) {
  if (typeof incidentId !== "string" || !INCIDENT_ID_PATTERN.test(incidentId) || !isCanonicalUtc(acknowledgedAtUtc)) return null;
  return { [incidentId]: acknowledgedAtUtc };
}

export const INCIDENT_ACK_STORAGE_KEY = STORAGE_KEY;
export const INCIDENT_ACK_MAX_ENTRIES = MAX_ACKNOWLEDGEMENTS;
