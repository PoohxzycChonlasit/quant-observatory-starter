import assert from "node:assert/strict";
import test from "node:test";
import {
  createPreferenceStore,
  DEFAULT_DISPLAY_PREFERENCES,
  parseDisplayPreferences,
  LOCKED_PALETTES,
  normalizePalette,
  parsePaletteMapPreference,
  parsePalettePreference,
  resolveTheme,
} from "../src/lib/preferences.js";
import { formatDisplayTimestamp } from "../src/lib/time-display.js";

test("display preferences validate density and timezone and recover malformed values", () => {
  assert.deepEqual(parseDisplayPreferences(null), DEFAULT_DISPLAY_PREFERENCES);
  assert.deepEqual(parseDisplayPreferences("{bad json"), DEFAULT_DISPLAY_PREFERENCES);
  assert.deepEqual(parseDisplayPreferences(JSON.stringify({ density: "compact", timeZone: "Asia/Bangkok", extra: true })), {
    density: "compact",
    timeZone: "Asia/Bangkok",
  });
  assert.deepEqual(parseDisplayPreferences(JSON.stringify({ density: "wide", timeZone: "../../local" })), DEFAULT_DISPLAY_PREFERENCES);
});

test("timestamp display converts observation labels while source values remain UTC strings", () => {
  const sourceTime = "2026-10-16T04:00:00.000Z";
  assert.equal(formatDisplayTimestamp(sourceTime, "UTC"), "2026-10-16 04:00:00 · UTC");
  assert.equal(formatDisplayTimestamp(sourceTime, "Asia/Bangkok"), "2026-10-16 11:00:00 · Asia/Bangkok");
  assert.equal(formatDisplayTimestamp(null, "UTC"), "UNKNOWN");
  assert.equal(formatDisplayTimestamp(sourceTime, "Not/AZone"), "2026-10-16 04:00:00 · UTC");
  assert.equal(sourceTime, "2026-10-16T04:00:00.000Z");
});

test("theme preference defaults safely to warm light and accepts dark", () => {
  assert.equal(resolveTheme(null), "light");
  assert.equal(resolveTheme("system"), "light");
  assert.equal(resolveTheme("dark"), "dark");
});

test("locked palettes use cyan for rises and neutral gray for declines", () => {
  assert.equal(LOCKED_PALETTES.light.up, "#159DAD");
  assert.equal(LOCKED_PALETTES.light.down, "#7B8087");
  assert.equal(LOCKED_PALETTES.dark.up, "#5BC7D1");
  assert.equal(LOCKED_PALETTES.dark.down, "#D1D3D5");
});

test("custom palette accepts valid hex values and falls back per invalid field", () => {
  assert.deepEqual(
    normalizePalette({ up: "#abcdef", down: "invalid", polymarket: "#010203" }, "dark"),
    { up: "#ABCDEF", down: "#D1D3D5", polymarket: "#010203", options: "#E0BC6F" },
  );
});

test("malformed stored palette recovers to theme defaults", () => {
  assert.deepEqual(parsePalettePreference("{bad json", "light"), LOCKED_PALETTES.light);
  assert.deepEqual(parsePalettePreference(null, "dark"), LOCKED_PALETTES.dark);
});

test("palette map accepts each theme and normalizes invalid fields", () => {
  assert.deepEqual(
    parsePaletteMapPreference(JSON.stringify({ light: { up: "#123456" }, dark: { down: "#abcdef" } })),
    {
      light: { ...LOCKED_PALETTES.light, up: "#123456" },
      dark: { ...LOCKED_PALETTES.dark, down: "#ABCDEF" },
    },
  );
});

test("null, arrays, primitives, and malformed palette maps recover safely", () => {
  for (const serialized of ["null", "[]", "true", "42", "\"text\"", "{bad json", null]) {
    assert.deepEqual(parsePaletteMapPreference(serialized), {
      light: LOCKED_PALETTES.light,
      dark: LOCKED_PALETTES.dark,
    });
  }
});

test("theme and palette preferences remain usable when browser storage blocks writes", () => {
  const values = new Map([["qo-theme", "light"]]);
  let notifications = 0;
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: () => { throw new Error("storage blocked"); },
  };
  const store = createPreferenceStore(() => storage, () => { notifications += 1; });
  const customPalettes = JSON.stringify({ light: { up: "#123456" } });

  assert.equal(store.read("qo-theme"), "light");
  store.write("qo-theme", "dark");
  store.write("qo-chart-palettes", customPalettes);
  assert.equal(store.read("qo-theme"), "dark");
  assert.equal(store.read("qo-chart-palettes"), customPalettes);

  store.write("qo-chart-palettes", JSON.stringify(LOCKED_PALETTES));
  assert.deepEqual(JSON.parse(store.read("qo-chart-palettes")), LOCKED_PALETTES);
  assert.equal(notifications, 3);
});

test("storage access failures fall back to volatile preferences", () => {
  const store = createPreferenceStore(() => {
    throw new Error("storage unavailable");
  }, () => {});
  store.write("qo-theme", "dark");
  assert.equal(store.read("qo-theme"), "dark");
  store.reconcileExternalChange("qo-theme");
  assert.equal(store.read("qo-theme"), null);
});

test("successful writes persist and external changes replace volatile values", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const store = createPreferenceStore(() => storage, () => {});

  store.write("qo-theme", "dark");
  assert.equal(values.get("qo-theme"), "dark");
  values.set("qo-theme", "light");
  store.reconcileExternalChange("qo-theme");
  assert.equal(store.read("qo-theme"), "light");

  store.write("qo-chart-palettes", "custom");
  values.clear();
  store.reconcileExternalChange(null);
  assert.equal(store.read("qo-chart-palettes"), null);
});

test("a read failure does not hide a successful write in the current tab", () => {
  const values = new Map();
  const storage = {
    getItem: () => { throw new Error("storage reads blocked"); },
    setItem: (key, value) => values.set(key, value),
  };
  const store = createPreferenceStore(() => storage, () => {});

  store.write("qo-theme", "dark");
  assert.equal(values.get("qo-theme"), "dark");
  assert.equal(store.read("qo-theme"), "dark");
});
