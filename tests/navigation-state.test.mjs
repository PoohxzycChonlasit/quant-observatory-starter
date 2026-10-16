import test from "node:test";
import assert from "node:assert/strict";
import { getNavigationDefaults, parseNavigationState, serializeNavigationState } from "../src/lib/navigation-state.js";

test("navigation state parses supported workspace, project, and search values", () => {
  assert.deepEqual(
    parseNavigationState("https://observatory.local/?workspace=market-data&project=futures&q=three%20days"),
    { section: "market-data", projectFilter: "futures", searchQuery: "three days" },
  );
});

test("navigation state falls back safely for unsupported values", () => {
  assert.deepEqual(
    parseNavigationState("https://observatory.local/?workspace=orders&project=unknown&q=keep"),
    { section: "overview", projectFilter: "all", searchQuery: "keep" },
  );
});

test("serialized state omits defaults and preserves unrelated query values and fragments", () => {
  const href = serializeNavigationState(
    "https://observatory.local/?workspace=reports&project=futures&campaign=local#main-content",
    getNavigationDefaults(),
  );
  assert.equal(href, "/?campaign=local#main-content");
});

test("serialized state round trips a non-default workspace and project filter", () => {
  const href = serializeNavigationState("https://observatory.local/", {
    section: "reports",
    projectFilter: "ov1",
    searchQuery: "status:unknown",
  });
  assert.deepEqual(parseNavigationState(`https://observatory.local${href}`), {
    section: "reports",
    projectFilter: "ov1",
    searchQuery: "status:unknown",
  });
});

test("invalid state values are not written into the application URL", () => {
  const href = serializeNavigationState("https://observatory.local/", {
    section: "../../api/global-status",
    projectFilter: "C:\\secrets",
    searchQuery: "",
  });
  assert.equal(href, "/");
});
