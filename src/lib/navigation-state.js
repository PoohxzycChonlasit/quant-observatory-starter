const WORKSPACES = new Set([
  "overview",
  "terminal",
  "replay",
  "analytics",
  "journal",
  "incidents",
  "missions",
  "reports",
  "market-data",
  "settings",
]);

const PROJECT_FILTERS = new Set(["all", "futures", "polymarket", "ov1"]);
const DEFAULT_STATE = Object.freeze({ section: "overview", projectFilter: "all", searchQuery: "" });

/** @param {string | URL} input */
export function parseNavigationState(input) {
  const url = input instanceof URL ? input : new URL(input, "http://localhost");
  const requestedWorkspace = url.searchParams.get("workspace");
  const requestedProject = url.searchParams.get("project");
  const section = typeof requestedWorkspace === "string" && WORKSPACES.has(requestedWorkspace) ? requestedWorkspace : DEFAULT_STATE.section;
  const projectFilter = typeof requestedProject === "string" && PROJECT_FILTERS.has(requestedProject) ? requestedProject : DEFAULT_STATE.projectFilter;
  return {
    section,
    projectFilter,
    searchQuery: url.searchParams.get("q") ?? DEFAULT_STATE.searchQuery,
  };
}

/**
 * Keep workspace, project, and search state in safe, fixed query parameters.
 * Other query parameters and the fragment are preserved for host integrations.
 * @param {string | URL} input
 * @param {{ section: string, projectFilter: string, searchQuery: string }} state
 */
export function serializeNavigationState(input, state) {
  const url = input instanceof URL ? new URL(input.href) : new URL(input, "http://localhost");
  url.searchParams.delete("workspace");
  url.searchParams.delete("project");
  url.searchParams.delete("q");

  if (WORKSPACES.has(state.section) && state.section !== DEFAULT_STATE.section) {
    url.searchParams.set("workspace", state.section);
  }
  if (PROJECT_FILTERS.has(state.projectFilter) && state.projectFilter !== DEFAULT_STATE.projectFilter) {
    url.searchParams.set("project", state.projectFilter);
  }
  if (typeof state.searchQuery === "string" && state.searchQuery.trim()) {
    url.searchParams.set("q", state.searchQuery);
  }

  return `${url.pathname}${url.search}${url.hash}`;
}

export function getNavigationDefaults() {
  return { ...DEFAULT_STATE };
}
