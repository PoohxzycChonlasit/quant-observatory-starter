import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  readOnlyGitStatus,
  verifyCapturedArtifactBlob,
  verifyFinalArtifactBlob,
} from "../src/lib/futures-workflow-adapter.js";
import {
  createWorkflowFailureResponse,
  parseCurrentLoopWorkflow,
  validateWorkflowObservation,
  validateWorkflowResponse,
  WorkflowContractError,
} from "../src/lib/futures-workflow-contract.js";
import { buildSourceInventoryExport } from "../src/lib/source-inventory-export.js";
import { createGlobalMonitorResponse } from "../src/lib/global-monitor-contract.js";

const validText = [
  "# Current Loop",
  "## Identity",
  "- `TASK_ID`: `CANDIDATE_A_V3_SOURCE_BINDING_SUCCESSOR_IMPLEMENTATION_001`",
  "- `STATE`: `CLOSED`",
  "- `TASK_STATUS`: `CLOSED`",
].join("\n");

const observedAt = "2026-10-16T04:00:00.000Z";

function validObservation(overrides = {}) {
  return validateWorkflowObservation({
    schema_version: "qo.workflow-status.v1",
    source_project: "adaptive-futures",
    source_branch: "main",
    source_repo_sha: "594f0486e52a74676a0e1b8b7f8a6475697c999b",
    source_artifact_path: "docs/ai_os/CURRENT_LOOP.md",
    source_artifact_sha256: "ce7a6b7235a2867b303f11398a13b3f8a691a9445421c65123de4a157fe0a2b7",
    task_id: "CANDIDATE_A_V3_SOURCE_BINDING_SUCCESSOR_IMPLEMENTATION_001",
    workflow_state: "CLOSED",
    source_timestamp_utc: null,
    observed_at_utc: observedAt,
    ingested_at_utc: observedAt,
    truth_status: "VERIFIED",
    freshness_status: "UNKNOWN",
    runtime_status: "UNKNOWN",
    ...overrides,
  });
}

function contractErrorCode(action) {
  assert.throws(action, (error) => error instanceof WorkflowContractError);
}

function globalEvidenceForWorkflow(workflowEvidence) {
  const observation = workflowEvidence.observation;
  const futures = {
    project_id: "futures",
    status: workflowEvidence.status,
    source_validation_status: observation ? "VERIFIED" : workflowEvidence.status,
    documented_project_state: "UNKNOWN",
    workflow_state: observation?.workflow_state ?? "UNKNOWN",
    workflow_task_id: observation?.task_id ?? null,
    research_status: "UNKNOWN",
    freshness_status: observation?.freshness_status ?? "UNKNOWN",
    runtime_status: observation?.runtime_status ?? "UNKNOWN",
    source_timestamp_utc: observation?.source_timestamp_utc ?? null,
    observed_at_utc: observation?.observed_at_utc ?? null,
    repository: observation ? {
      source_id: observation.source_project,
      branch: observation.source_branch,
      head: observation.source_repo_sha,
    } : null,
    evidence_refs: observation ? [{
      role: "workflow_status",
      path: observation.source_artifact_path,
      sha256: observation.source_artifact_sha256,
    }] : [],
    reason_code: workflowEvidence.reason_code,
  };
  const unknownProject = (project_id) => ({
    project_id,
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
  });
  return createGlobalMonitorResponse([futures, unknownProject("polymarket"), unknownProject("ov1")], observedAt);
}

test("valid CURRENT_LOOP identity and state fields parse without copying other content", () => {
  assert.deepEqual(parseCurrentLoopWorkflow(validText), {
    taskId: "CANDIDATE_A_V3_SOURCE_BINDING_SUCCESSOR_IMPLEMENTATION_001",
    workflowState: "CLOSED",
  });
});

test("captured artifact bytes must match committed and working blobs through the final check", () => {
  const capturedBytes = Buffer.from("captured governance content\n", "utf8");
  const blobId = (bytes) => createHash("sha1")
    .update(Buffer.from(`blob ${bytes.length}\0`, "utf8"))
    .update(bytes)
    .digest("hex");
  const capturedBlob = blobId(capturedBytes);
  const changedBlob = blobId(Buffer.from("changed governance content\n", "utf8"));

  assert.equal(verifyCapturedArtifactBlob(capturedBytes, "sha1", capturedBlob, capturedBlob), capturedBlob);
  assert.throws(
    () => verifyCapturedArtifactBlob(capturedBytes, "sha1", capturedBlob, changedBlob),
    (error) => error.code === "SOURCE_CHANGED",
  );
  assert.throws(
    () => verifyFinalArtifactBlob(capturedBlob, capturedBlob, changedBlob),
    (error) => error.code === "SOURCE_CHANGED",
  );
});

test("missing artifact input remains UNKNOWN instead of fabricating a record", () => {
  assert.throws(() => parseCurrentLoopWorkflow(null), (error) => error.code === "SOURCE_NOT_FOUND");
  const response = createWorkflowFailureResponse("UNKNOWN", "SOURCE_NOT_FOUND");
  assert.equal(validateWorkflowResponse(response).observation, null);
});

test("malformed, duplicate, conflicting, and invalid identity fields are rejected", () => {
  contractErrorCode(() => parseCurrentLoopWorkflow(""));
  contractErrorCode(() => parseCurrentLoopWorkflow(validText.replace("TASK_STATUS", "OTHER_FIELD")));
  contractErrorCode(() => parseCurrentLoopWorkflow(`${validText}\n- \`STATE\`: \`OPEN\``));
  contractErrorCode(() => parseCurrentLoopWorkflow(validText.replace("TASK_STATUS\`: \`CLOSED", "TASK_STATUS\`: \`IN_PROGRESS")));
  contractErrorCode(() => parseCurrentLoopWorkflow(validText.replace("CANDIDATE_A_V3_SOURCE_BINDING_SUCCESSOR_IMPLEMENTATION_001", "task with spaces")));
  contractErrorCode(() => parseCurrentLoopWorkflow(`${validText}\n${"x".repeat(64 * 1024)}`));
});

test("validated source record keeps source time and freshness UNKNOWN while provenance is explicit", () => {
  const result = validObservation();
  assert.equal(result.source_timestamp_utc, null);
  assert.equal(result.freshness_status, "UNKNOWN");
  assert.equal(result.truth_status, "VERIFIED");
  assert.equal(result.runtime_status, "UNKNOWN");
  assert.equal(result.source_repo_sha, "594f0486e52a74676a0e1b8b7f8a6475697c999b");
  assert.equal(result.source_artifact_sha256.length, 64);
});

test("contract rejects mismatched provenance, invalid timestamps, and extra source fields", () => {
  contractErrorCode(() => validObservation({ source_artifact_path: "../../other.md" }));
  contractErrorCode(() => validObservation({ source_artifact_sha256: "bad" }));
  contractErrorCode(() => validObservation({ observed_at_utc: "2026-99-16T04:00:00.000Z" }));
  contractErrorCode(() => validObservation({ source_timestamp_utc: null, freshness_status: "FRESH" }));
  contractErrorCode(() => validateWorkflowObservation({ ...validObservation(), raw_source: validText }));
});

test("stale, unknown, and blocked states remain distinct in the response contract", () => {
  const stale = validateWorkflowObservation({
    ...validObservation(),
    source_timestamp_utc: "2026-10-15T04:00:00.000Z",
    truth_status: "STALE",
    freshness_status: "STALE",
  });
  assert.equal(validateWorkflowResponse({
    schema_version: "qo.workflow-status-response.v1",
    status: "STALE",
    observation: stale,
    reason_code: null,
  }).status, "STALE");
  assert.equal(createWorkflowFailureResponse("UNKNOWN", "SOURCE_UNAVAILABLE").status, "UNKNOWN");
  assert.equal(createWorkflowFailureResponse("BLOCKED", "ARTIFACT_INVALID").status, "BLOCKED");
  assert.equal(createWorkflowFailureResponse("BLOCKED", "SOURCE_SUBMODULES_PRESENT").reason_code, "SOURCE_SUBMODULES_PRESENT");
});

test("global export round-trips the verified Futures workflow and explicit UNKNOWN freshness", () => {
  const workflowEvidence = validateWorkflowResponse({
    schema_version: "qo.workflow-status-response.v1",
    status: "VERIFIED",
    observation: validObservation(),
    reason_code: null,
  });
  const payload = buildSourceInventoryExport({
    exportedAt: observedAt,
    selectedProject: "futures",
    monitorEvidence: globalEvidenceForWorkflow(workflowEvidence),
  });
  const roundTrip = JSON.parse(JSON.stringify(payload));
  assert.equal(roundTrip.format, "quant-observatory-source-inventory-v3");
  assert.equal(roundTrip.evidenceCheckedAt, observedAt);
  assert.equal(roundTrip.monitorEvidence.projects[0].workflow_state, "CLOSED");
  assert.equal(roundTrip.monitorEvidence.projects[0].freshness_status, "UNKNOWN");
  assert.equal(roundTrip.monitorEvidence.projects[0].runtime_status, "UNKNOWN");
  assert.match(roundTrip.note, /No runtime, market, order, fill, or performance data/);
});

test("global export preserves an unavailable Futures source as UNKNOWN with no fabricated observation time", () => {
  const payload = buildSourceInventoryExport({
    exportedAt: observedAt,
    selectedProject: "all",
    monitorEvidence: globalEvidenceForWorkflow(createWorkflowFailureResponse("UNKNOWN", "SOURCE_NOT_FOUND")),
  });
  assert.equal(payload.evidenceCheckedAt, observedAt);
  assert.equal(payload.monitorEvidence.projects[0].observed_at_utc, null);
  assert.equal(payload.monitorEvidence.projects[0].status, "UNKNOWN");
  assert.throws(() => buildSourceInventoryExport({
    exportedAt: "2026-99-16T04:00:00.000Z",
    selectedProject: "all",
    monitorEvidence: globalEvidenceForWorkflow(createWorkflowFailureResponse("UNKNOWN", "SOURCE_NOT_FOUND")),
  }), /canonical UTC/);
});

test("read-only Git status suppresses filters and fsmonitor, preserves the index, and rejects submodules", async (t) => {
  const repositoryRoot = await mkdtemp(join(tmpdir(), "qo-read-only-git-"));
  const foreignRoot = await mkdtemp(join(tmpdir(), "qo-foreign-git-"));
  const filterScript = join(repositoryRoot, "filter.mjs");
  const globalConfigPath = join(repositoryRoot, "global.gitconfig");
  const markerPath = join(repositoryRoot, "unexpected-command.txt");
  t.after(async () => {
    await rm(repositoryRoot, { recursive: true, force: true });
    await rm(foreignRoot, { recursive: true, force: true });
  });

  const git = (cwd, args, quiet = false) => {
    const env = { ...process.env };
    for (const name of Object.keys(env)) if (/^GIT_/i.test(name)) delete env[name];
    env.GIT_CONFIG_NOSYSTEM = "1";
    env.GIT_CONFIG_GLOBAL = "NUL";
    const options = { cwd, encoding: "utf8", windowsHide: true, env };
    if (quiet) options.stdio = ["ignore", "ignore", "ignore"];
    const output = execFileSync("git", args, options);
    return typeof output === "string" ? output.trim() : "";
  };
  git(repositoryRoot, ["init", "--quiet"]);
  git(foreignRoot, ["init", "--quiet"]);
  await writeFile(join(repositoryRoot, "state.txt"), "before\n");
  git(repositoryRoot, ["add", "--", "state.txt"]);
  git(repositoryRoot, ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--quiet", "-m", "baseline"]);
  await writeFile(join(repositoryRoot, ".gitattributes"), "*.txt filter=probe\n");
  git(repositoryRoot, ["add", "--", ".gitattributes"]);
  git(repositoryRoot, ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--quiet", "-m", "attributes"]);

  await writeFile(filterScript, [
    'import { appendFileSync, readFileSync } from "node:fs";',
    'appendFileSync(process.env.QO_TEST_FILTER_MARKER, "ran");',
    'process.stdout.write(readFileSync(0));',
  ].join("\n"));
  const filterCommand = `"${process.execPath}" "${filterScript}"`;
  git(repositoryRoot, ["config", "filter.probe.clean", filterCommand]);
  git(repositoryRoot, ["config", "core.fsmonitor", filterCommand]);
  await writeFile(join(repositoryRoot, "state.txt"), "after\n");
  const indexPath = join(repositoryRoot, ".git", "index");
  const indexBefore = await readFile(indexPath);
  const indexMetadataBefore = await stat(indexPath);
  const submoduleCommit = git(repositoryRoot, ["rev-parse", "HEAD"]);

  const originalGitDir = process.env.GIT_DIR;
  const originalGlobalConfig = process.env.GIT_CONFIG_GLOBAL;
  const originalMarker = process.env.QO_TEST_FILTER_MARKER;
  process.env.GIT_DIR = join(foreignRoot, ".git");
  process.env.QO_TEST_FILTER_MARKER = markerPath;
  try {
    const status = await readOnlyGitStatus(repositoryRoot);
    assert.match(status, /state\.txt/);
    await assert.rejects(readFile(markerPath), { code: "ENOENT" });
    assert.deepEqual(await readFile(indexPath), indexBefore);
    assert.equal((await stat(indexPath)).mtimeMs, indexMetadataBefore.mtimeMs);

    git(repositoryRoot, ["config", "--unset", "filter.probe.clean"]);
    git(repositoryRoot, ["config", "filter.probe.process", filterCommand]);
    assert.match(await readOnlyGitStatus(repositoryRoot), /state\.txt/);
    await assert.rejects(readFile(markerPath), { code: "ENOENT" });
    assert.deepEqual(await readFile(indexPath), indexBefore);
    assert.equal((await stat(indexPath)).mtimeMs, indexMetadataBefore.mtimeMs);

    git(repositoryRoot, ["config", "--unset", "filter.probe.process"]);
    git(repositoryRoot, ["config", "--file", globalConfigPath, "filter.probe.clean", filterCommand]);
    process.env.GIT_CONFIG_GLOBAL = globalConfigPath;
    assert.match(await readOnlyGitStatus(repositoryRoot), /state\.txt/);
    await assert.rejects(readFile(markerPath), { code: "ENOENT" });
    assert.deepEqual(await readFile(indexPath), indexBefore);
    assert.equal((await stat(indexPath)).mtimeMs, indexMetadataBefore.mtimeMs);

    git(repositoryRoot, ["update-index", "--add", "--cacheinfo", `160000,${submoduleCommit},submodule-placeholder`], true);
    await assert.rejects(
      readOnlyGitStatus(repositoryRoot),
      (error) => error.code === "SOURCE_SUBMODULES_PRESENT",
    );
  } finally {
    if (originalGitDir === undefined) delete process.env.GIT_DIR;
    else process.env.GIT_DIR = originalGitDir;
    if (originalGlobalConfig === undefined) delete process.env.GIT_CONFIG_GLOBAL;
    else process.env.GIT_CONFIG_GLOBAL = originalGlobalConfig;
    if (originalMarker === undefined) delete process.env.QO_TEST_FILTER_MARKER;
    else process.env.QO_TEST_FILTER_MARKER = originalMarker;
  }
});
