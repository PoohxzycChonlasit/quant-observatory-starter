# Codex local setup (project-specific, do not overwrite user settings)

The project includes `.codex/config.toml` and `.codex/agents/*.toml`, using fields from the Codex local subagent documentation as of 2026-10-16. These are *project defaults/proposals*, not proof that your installed CLI loaded them.

## Owner workstation check (before agent use)
1. Inspect `codex --version` and existing `~/.codex/config.toml`; record real version/settings in the mission report. Do not replace/delete machine settings, model providers, authentication or MCP registrations.
2. Check project trust and whether this CLI reads `.codex/config.toml`. Inspect effective config using supported CLI config inspection if available; otherwise do a harmless exploration delegation test.
3. Inspect real model names available to the logged-in account. The main model is **owner-selected** (preferred Luna 6), not overwritten by this starter. Delegated roles target `gpt-6.1-sol` with `low` reasoning; fallback must be explicit and supported.
4. Before running agent workflows, verify inherited sandbox/approval mode and external repo access restrictions. Role text declaring read-only does **not** enforce read-only filesystem permissions.
5. Avoid `--yolo`, full-access modes, and changing `approval_policy=never` without considering actual authority. Tool policy is never a replacement for owner authorization.
6. Test `codex` delegation on README-only read task and record success, token usage and whether Sol was selected. If unavailable, coordinator runs single-threaded without breaking the mission.

Official docs: https://learn.chatgpt.com/docs/agent-configuration/subagents ; see `docs/research/SOURCES_2026-10-16.md`.

## Notes on roles
`.codex/agents/*.toml` are compatible *configuration candidates*, not agent executables. They do not autonomously launch, schedule or grant more permissions. The project root `AGENTS.md` provides rules; skills may be introduced if a repeated workflow is proven, rather than preloading many.
