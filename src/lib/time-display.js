import { DISPLAY_TIME_ZONES } from "./preferences.js";

/** @param {string | null | undefined} value @param {string} timeZone */
export function formatDisplayTimestamp(value, timeZone = "UTC") {
  if (!value) return "UNKNOWN";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "UNKNOWN";
  const safeZone = DISPLAY_TIME_ZONES.includes(timeZone) ? timeZone : "UTC";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: safeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}:${values.second} · ${safeZone}`;
}
