import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import {
  createGlobalMonitorErrorResponse,
  createGlobalMonitorResponse,
  validateGlobalMonitorResponse,
} from "../src/lib/global-monitor-contract.js";
import { mapFuturesWorkflowStatus } from "../src/lib/global-monitor-adapter.js";
import { createWorkflowFailureResponse } from "../src/lib/futures-workflow-contract.js";
import {
  buildSourceInventoryExport,
} from "../src/lib/source-inventory-export.js";
import {
  computeGitBlobObjectId,
  readCommittedPolymarketSnapshotAtRoot,
  validatePolymarketReadme,
} from "../src/lib/polymarket-contract-adapter.js";

const checkedAt = "2026-10-16T04:00:00.000Z";
const futuresHead = "594f0486e52a74676a0e1b8b7f8a6475697c999b";
const polymarketHead = "d8e3d7bb17ec776b3e0ecccca35604d2c4a66d3e";

function sampleProject(projectId, overrides = {}) {
  const shared = {
    project_id: projectId,
    status: "UNKNOWN",
    source_validation_status: "UNKNOWN",
    documented_project_state: "UNKNOWN",
    workflow_state: "UNKNOWN",
    workflow_task_id: null,
    research_status: "UNKNOWN",
    freshness_status: "UNKNOWN",
    runtime_status: "UNKNOWN",
    source_timestamp_utc: null,
    observed_at_utc: null,
    repository: null,
    evidence_refs: [],
    reason_code: "SOURCE_IDENTITY_UNKNOWN",
  };
  if (projectId === "futures") {
    return {
      ...shared,
      status: "VERIFIED",
      source_validation_status: "VERIFIED",
      workflow_state: "CLOSED",
      workflow_task_id: "CANDIDATE_A_V3_SOURCE_BINDING_SUCCESSOR_IMPLEMENTATION_001",
      observed_at_utc: checkedAt,
      repository: { source_id: "adaptive-futures", branch: "main", head: futuresHead },
      evidence_refs: [{
        role: "workflow_status",
        path: "docs/ai_os/CURRENT_LOOP.md",
        sha256: "ce7a6b7235a2867b303f11398a13b3f8a691a9445421c65123de4a157fe0a2b7",
      }],
      reason_code: null,
      ...overrides,
    };
  }
  if (projectId === "polymarket") {
    return {
      ...shared,
      source_validation_status: "VERIFIED",
      documented_project_state: "BOOTSTRAP_ONLY",
      observed_at_utc: checkedAt,
      repository: { source_id: "polymarket-v2", branch: "main", head: polymarketHead },
      evidence_refs: [
        { role: "project_status", path: "README.md", sha256: "a".repeat(64) },
        { role: "schema_contract", path: "schemas/run_manifest.schema.json", sha256: "b".repeat(64) },
        { role: "schema_contract", path: "schemas/event.schema.json", sha256: "c".repeat(64) },
      ],
      reason_code: "NO_APPROVED_STATUS_ARTIFACT",
      ...overrides,
    };
  }
  return { ...shared, ...overrides };
}

function sampleResponse(projectOverrides = {}) {
  return createGlobalMonitorResponse([
    sampleProject("futures", projectOverrides.futures),
    sampleProject("polymarket", projectOverrides.polymarket),
    sampleProject("ov1", projectOverrides.ov1),
  ], checkedAt);
}

const readme = [
  "# Polymarket EV Inventory Engine",
  "## Current Status",
  "",
  "V2 is a bootstrap foundation only. It has no trading runtime, no API clients, no strategy implementation, and live trading is disabled by default.",
  "",
  "## Repo Layout",
  "- schemas/",
].join("\n");

const manifestSchema = JSON.stringify({
  title: "PM Quant Run Manifest",
  type: "object",
  required: ["run_id", "mode", "started_at_utc", "config_path", "live_trading_enabled"],
  properties: {
    run_id: { type: "string", minLength: 1 },
    mode: { type: "string", enum: ["smoke", "paper", "replay", "live_micro"] },
    started_at_utc: { type: "string", format: "date-time" },
    config_path: { type: "string" },
    live_trading_enabled: { type: "boolean", const: false },
  },
});

const eventSchema = JSON.stringify({
  title: "PM Quant Event",
  type: "object",
  required: ["schema_version", "timestamp_utc", "event_type", "payload"],
  properties: {
    schema_version: { type: "integer", const: 1 },
    timestamp_utc: { type: "string", format: "date-time" },
    event_type: { type: "string", minLength: 1 },
    payload: { type: "object" },
  },
});

function fixtureGit(root, args) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (/^GIT_/i.test(key)) delete env[key];
  env.GIT_CONFIG_NOSYSTEM = "1";
  env.GIT_CONFIG_GLOBAL = "NUL";
  env.GIT_OPTIONAL_LOCKS = "0";
  return execFileSync("git", ["-c", "core.fsmonitor=false", ...args], { cwd: root, env, encoding: "utf8", windowsHide: true }).trim();
}

async function writeTracked(root, path, value) {
  const absolutePath = join(root, path);
  await mkdir(dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, value, "utf8");
  fixtureGit(root, ["add", "--", path]);
}

function commitFixture(root, title) {
  fixtureGit(root, ["-c", "user.name=QO fixture", "-c", "user.email=fixture@example.invalid", "commit", "--quiet", "-m", title]);
}

async function createPolymarketFixture({ includeSchemas = true } = {}) {
  const root = await mkdtemp(join(tmpdir(), "qo-polymarket-contract-"));
  fixtureGit(root, ["init", "--quiet", "-b", "main"]);
  await writeTracked(root, "README.md", readme);
  if (includeSchemas) {
    await writeTracked(root, "schemas/run_manifest.schema.json", manifestSchema);
    await writeTracked(root, "schemas/event.schema.json", eventSchema);
  }
  commitFixture(root, "approved schema fixture");
  return root;
}

test("global contract carries all projects and distinguishes evidence from status, freshness, and runtime", () => {
  const response = sampleResponse();
  assert.deepEqual(response.projects.map((project) => project.project_id), ["futures", "polymarket", "ov1"]);
  const futures = response.projects[0];
  const polymarket = response.projects[1];
  const ov1 = response.projects[2];
  assert.equal(futures.workflow_state, "CLOSED");
  assert.equal(futures.research_status, "UNKNOWN");
  assert.equal(futures.freshness_status, "UNKNOWN");
  assert.equal(futures.runtime_status, "UNKNOWN");
  assert.equal(polymarket.status, "UNKNOWN");
  assert.equal(polymarket.source_validation_status, "VERIFIED");
  assert.equal(polymarket.documented_project_state, "BOOTSTRAP_ONLY");
  assert.equal(polymarket.runtime_status, "UNKNOWN");
  assert.equal(ov1.repository, null);
  assert.deepEqual(ov1.evidence_refs, []);
  assert.equal(ov1.observed_at_utc, null);
  assert.equal(validateGlobalMonitorResponse(response).projects.length, 3);
});

test("global contract rejects incomplete project sets, invalid provenance paths, and impossible times", () => {
  const response = sampleResponse();
  assert.throws(() => validateGlobalMonitorResponse({ ...response, projects: response.projects.slice(0, 2) }));
  const badEvidence = sampleProject("futures", {
    evidence_refs: [{ role: "workflow_status", path: "../../outside.md", sha256: "d".repeat(64) }],
  });
  assert.throws(() => sampleResponse({ futures: badEvidence }));
  const badRole = sampleProject("polymarket", {
    evidence_refs: [{ role: "unapproved", path: "README.md", sha256: "e".repeat(64) }],
  });
  assert.throws(() => sampleResponse({ polymarket: badRole }));
  const badTime = sampleProject("polymarket", { observed_at_utc: "2026-99-16T04:00:00.000Z" });
  assert.throws(() => sampleResponse({ polymarket: badTime }));
  const inventedFreshness = sampleProject("polymarket", { freshness_status: "STALE" });
  assert.throws(() => sampleResponse({ polymarket: inventedFreshness }));
});

test("stale, blocked, error, and unknown responses remain distinct", () => {
  const stale = sampleProject("futures", {
    status: "STALE",
    source_timestamp_utc: "2026-10-15T04:00:00.000Z",
    freshness_status: "STALE",
  });
  const blocked = sampleProject("polymarket", {
    status: "BLOCKED",
    source_validation_status: "BLOCKED",
    documented_project_state: "UNKNOWN",
    observed_at_utc: null,
    repository: null,
    evidence_refs: [],
    reason_code: "ARTIFACT_INVALID",
  });
  const unknown = sampleProject("ov1");
  assert.equal(stale.status, "STALE");
  assert.equal(blocked.status, "BLOCKED");
  assert.equal(unknown.status, "UNKNOWN");
  const routeFailure = createGlobalMonitorErrorResponse();
  assert.equal(routeFailure.checked_at_utc, null);
  assert.deepEqual(routeFailure.projects.map((project) => project.status), ["ERROR", "ERROR", "UNKNOWN"]);
  assert.equal(routeFailure.projects[2].reason_code, "SOURCE_IDENTITY_UNKNOWN");
});

test("global mapping treats a missing Git executable as ERROR without changing M020 status semantics", () => {
  const futuresResponse = createWorkflowFailureResponse("BLOCKED", "GIT_UNAVAILABLE");
  assert.equal(futuresResponse.status, "BLOCKED");
  const globalStatus = mapFuturesWorkflowStatus(futuresResponse);
  assert.equal(globalStatus.status, "ERROR");
  assert.equal(globalStatus.source_validation_status, "ERROR");
  assert.equal(globalStatus.reason_code, "GIT_UNAVAILABLE");
});

test("Polymarket README status parser rejects missing, malformed, or changed status text", () => {
  assert.equal(validatePolymarketReadme(readme), "BOOTSTRAP_ONLY");
  assert.throws(() => validatePolymarketReadme(readme.replace("## Current Status", "## Status")));
  assert.throws(() => validatePolymarketReadme(readme.replace("bootstrap foundation only", "active and healthy")));
  assert.throws(() => validatePolymarketReadme(`${readme}\n## Current Status\nDuplicate.`));
});

test("committed Polymarket evidence binds hashes to HEAD and ignores uncommitted working-file edits", async (t) => {
  const root = await createPolymarketFixture();
  t.after(async () => rm(root, { recursive: true, force: true }));
  const first = await readCommittedPolymarketSnapshotAtRoot(root);
  assert.equal(first.repository.branch, "main");
  assert.equal(first.evidenceRefs.length, 3);
  const expectedReadmeHash = createHash("sha256").update(readme, "utf8").digest("hex");
  assert.equal(first.evidenceRefs[0].sha256, expectedReadmeHash);

  await writeFile(join(root, "README.md"), "uncommitted changed source", "utf8");
  const stillCommitted = await readCommittedPolymarketSnapshotAtRoot(root);
  assert.equal(stillCommitted.repository.head, first.repository.head);
  assert.equal(stillCommitted.evidenceRefs[0].sha256, first.evidenceRefs[0].sha256);

  await writeTracked(root, "schemas/event.schema.json", `${eventSchema}\n`);
  await commitFixture(root, "committed schema change");
  const changed = await readCommittedPolymarketSnapshotAtRoot(root);
  assert.notEqual(changed.repository.head, first.repository.head);
  assert.notEqual(changed.evidenceRefs[2].sha256, first.evidenceRefs[2].sha256);
});

test("Polymarket adapter blocks missing and malformed committed artifacts", async (t) => {
  const missingRoot = await createPolymarketFixture({ includeSchemas: false });
  const malformedRoot = await createPolymarketFixture();
  const oversizedRoot = await createPolymarketFixture();
  t.after(async () => {
    await rm(missingRoot, { recursive: true, force: true });
    await rm(malformedRoot, { recursive: true, force: true });
    await rm(oversizedRoot, { recursive: true, force: true });
  });
  await assert.rejects(readCommittedPolymarketSnapshotAtRoot(missingRoot), (error) => error.code === "SOURCE_UNTRACKED");
  await writeTracked(malformedRoot, "schemas/event.schema.json", "{invalid json");
  commitFixture(malformedRoot, "malformed committed event schema");
  await assert.rejects(readCommittedPolymarketSnapshotAtRoot(malformedRoot), (error) => error.code === "ARTIFACT_INVALID");

  await writeTracked(oversizedRoot, "README.md", `${readme}\n${"x".repeat(132 * 1024)}`);
  commitFixture(oversizedRoot, "oversized committed README");
  await assert.rejects(readCommittedPolymarketSnapshotAtRoot(oversizedRoot), (error) => error.code === "SOURCE_TOO_LARGE");
});

test("Git blob binding and global export preserve evidence without runtime or outcomes", () => {
  const bytes = Buffer.from("schema evidence\n", "utf8");
  const blobId = createGitBlobId(bytes);
  assert.equal(computeGitBlobObjectId(bytes, "sha1"), blobId);
  assert.notEqual(computeGitBlobObjectId(Buffer.from("changed"), "sha1"), blobId);

  const monitorEvidence = sampleResponse();
  const payload = buildSourceInventoryExport({
    exportedAt: checkedAt,
    selectedProject: "all",
    monitorEvidence,
  });
  const roundTrip = JSON.parse(JSON.stringify(payload));
  assert.equal(roundTrip.format, "quant-observatory-source-inventory-v3");
  assert.equal(roundTrip.evidenceCheckedAt, checkedAt);
  assert.equal(validateGlobalMonitorResponse(roundTrip.monitorEvidence).projects.length, 3);
  assert.match(roundTrip.note, /No runtime, market, order, fill, or performance data/);
  assert.throws(() => buildSourceInventoryExport({
    exportedAt: "2026-99-16T04:00:00.000Z",
    selectedProject: "all",
    monitorEvidence,
  }));
});

function createGitBlobId(bytes) {
  return createHash("sha1").update(Buffer.from(`blob ${bytes.length}\0`, "utf8")).update(bytes).digest("hex");
}
