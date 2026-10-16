/** @typedef {"light" | "dark"} ThemeMode */

/** @typedef {{ up: string, down: string, polymarket: string, options: string }} ChartPalette */

/** @type {Record<ThemeMode, ChartPalette>} */
export const LOCKED_PALETTES = Object.freeze({
  light: Object.freeze({
    up: "#159DAD",
    down: "#7B8087",
    polymarket: "#A078D5",
    options: "#C7963C",
  }),
  dark: Object.freeze({
    up: "#5BC7D1",
    down: "#D1D3D5",
    polymarket: "#C19AEF",
    options: "#E0BC6F",
  }),
});

const COLOR_PATTERN = /^#[\da-f]{6}$/i;
export const DISPLAY_DENSITIES = Object.freeze(["comfortable", "compact"]);
export const DISPLAY_TIME_ZONES = Object.freeze(["UTC", "Asia/Bangkok", "Europe/London", "America/New_York"]);
export const DEFAULT_DISPLAY_PREFERENCES = Object.freeze({ density: "comfortable", timeZone: "UTC" });

/** @param {string | null | undefined} serialized @returns {{ density: "comfortable" | "compact", timeZone: "UTC" | "Asia/Bangkok" | "Europe/London" | "America/New_York" }} */
export function parseDisplayPreferences(serialized) {
  try {
    const saved = typeof serialized === "string" ? JSON.parse(serialized) : null;
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return { ...DEFAULT_DISPLAY_PREFERENCES };
    return {
      density: DISPLAY_DENSITIES.includes(saved.density) ? saved.density : DEFAULT_DISPLAY_PREFERENCES.density,
      timeZone: DISPLAY_TIME_ZONES.includes(saved.timeZone) ? saved.timeZone : DEFAULT_DISPLAY_PREFERENCES.timeZone,
    };
  } catch {
    return { ...DEFAULT_DISPLAY_PREFERENCES };
  }
}

/** @param {unknown} value @returns {ThemeMode} */
export function resolveTheme(value) {
  return value === "dark" ? "dark" : "light";
}

/** @param {unknown} value @param {ThemeMode} theme @returns {ChartPalette} */
export function normalizePalette(value, theme = "light") {
  const defaults = LOCKED_PALETTES[resolveTheme(theme)];
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...defaults };
  }

  const candidate = /** @type {Record<string, unknown>} */ (value);
  return {
    up: typeof candidate.up === "string" && COLOR_PATTERN.test(candidate.up) ? candidate.up.toUpperCase() : defaults.up,
    down: typeof candidate.down === "string" && COLOR_PATTERN.test(candidate.down) ? candidate.down.toUpperCase() : defaults.down,
    polymarket: typeof candidate.polymarket === "string" && COLOR_PATTERN.test(candidate.polymarket) ? candidate.polymarket.toUpperCase() : defaults.polymarket,
    options: typeof candidate.options === "string" && COLOR_PATTERN.test(candidate.options) ? candidate.options.toUpperCase() : defaults.options,
  };
}

/** @param {string | null | undefined} serialized @param {ThemeMode} theme @returns {ChartPalette} */
export function parsePalettePreference(serialized, theme = "light") {
  if (typeof serialized !== "string") return normalizePalette(null, theme);
  try {
    return normalizePalette(JSON.parse(serialized), theme);
  } catch {
    return normalizePalette(null, theme);
  }
}

/** @param {string | null | undefined} serialized @returns {Record<ThemeMode, ChartPalette>} */
export function parsePaletteMapPreference(serialized) {
  /** @type {Record<string, unknown>} */
  let saved = {};
  try {
    const parsed = typeof serialized === "string" ? JSON.parse(serialized) : null;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) saved = parsed;
  } catch {
    saved = {};
  }

  return {
    light: normalizePalette(saved.light, "light"),
    dark: normalizePalette(saved.dark, "dark"),
  };
}

/**
 * @param {() => Pick<Storage, "getItem" | "setItem">} getStorage
 * @param {() => void} onChange
 */
export function createPreferenceStore(getStorage, onChange) {
  const volatile = new Map();
  return {
    /** @param {string} key */
    read(key) {
      if (volatile.has(key)) return volatile.get(key);
      try {
        return getStorage().getItem(key);
      } catch {
        return null;
      }
    },
    /** @param {string} key @param {string} value */
    write(key, value) {
      volatile.set(key, value);
      try {
        getStorage().setItem(key, value);
      } catch {
        // Keep this tab responsive even when browser storage is unavailable.
      }
      onChange();
    },
    /** @param {string | null} key */
    reconcileExternalChange(key) {
      if (key === null) volatile.clear();
      else volatile.delete(key);
    },
  };
}
