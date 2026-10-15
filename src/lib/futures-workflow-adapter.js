import { execFile as execFileCallback } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, open, realpath } from "node:fs/promises";
import { devNull } from "node:os";
import { resolve, sep } from "node:path";
import { promisify } from "node:util";
import {
  createWorkflowFailureResponse,
  parseCurrentLoopWorkflow,
  validateWorkflowObservation,
  validateWorkflowResponse,
  WORKFLOW_SOURCE,
  WorkflowContractError,
} from "./futures-workflow-contract.js";

const execFile = promisify(execFileCallback);
// Keep the fixed approved root as runtime path components so Turbopack does not treat the
// external worktree as a build-time asset dependency.
const ALLOWED_REPOSITORY_ROOT = ["C:", "w", "mainlean"].join(sep);
const MAX_ARTIFACT_BYTES = 64 * 1024;
const GIT_TIMEOUT_MS = 5000;
const SOURCE_RELATIVE_PATH = WORKFLOW_SOURCE.artifactPath;

class WorkflowAdapterError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "WorkflowAdapterError";
    this.code = code;
  }
}

/** @param {string} left @param {string} right */
function samePath(left, right) {
  /** @param {string} value */
  const normalizePath = (value) => value.replace(/\\/g, "/").replace(/\/+$/, "").toLocaleLowerCase("en-US");
  return normalizePath(left) === normalizePath(right);
}

/** @param {unknown} error */
function isMissingPath(error) {
  return error !== null && typeof error === "object" && "code" in error && error.code === "ENOENT";
}

/** @param {string} repositoryRoot @param {string[]} args @param {string[]} configOverrides @param {number} maxBuffer */
async function runGit(repositoryRoot, args, configOverrides = [], maxBuffer = 16 * 1024) {
  try {
    const gitEnvironment = { ...process.env };
    for (const name of Object.keys(gitEnvironment)) {
      if (/^GIT_/i.test(name)) delete gitEnvironment[name];
    }
    gitEnvironment.GIT_OPTIONAL_LOCKS = "0";
    gitEnvironment.GIT_CONFIG_NOSYSTEM = "1";
    gitEnvironment.GIT_CONFIG_GLOBAL = process.platform === "win32" ? "NUL" : devNull;
    gitEnvironment.GIT_ATTR_NOSYSTEM = "1";
    gitEnvironment.GIT_TERMINAL_PROMPT = "0";

    const { stdout } = await execFile("git", [
      "--no-optional-locks",
      "-c", "core.fsmonitor=false",
      "-c", "core.untrackedCache=false",
      "-c", "core.splitIndex=false",
      "-c", "core.attributesFile=",
      ...configOverrides,
      ...args,
    ], {
      cwd: repositoryRoot,
      env: gitEnvironment,
      windowsHide: true,
      timeout: GIT_TIMEOUT_MS,
      maxBuffer,
      encoding: "utf8",
    });
    return stdout.trimEnd();
  } catch {
    throw new WorkflowAdapterError("GIT_UNAVAILABLE");
  }
}

/** @param {string} repositoryRoot @returns {Promise<string[]>} */
async function disabledFilterConfig(repositoryRoot) {
  // status may clean tracked worktree files while comparing them with the index. Find every
  // repository filter command and shadow it with an empty command before running status.
  const keys = await runGit(repositoryRoot, ["config", "--name-only", "--list"], [], 128 * 1024);
  const drivers = new Set();
  for (const key of keys.split(/\r?\n/)) {
    const match = /^filter\.(.+)\.(?:clean|process)$/i.exec(key);
    if (!match) continue;
    if (!/^[a-z0-9._-]+$/i.test(match[1])) throw new WorkflowAdapterError("SOURCE_IDENTITY_INVALID");
    drivers.add(match[1]);
  }
  return [...drivers].flatMap((driver) => [
    "-c", `filter.${driver}.clean=`,
    "-c", `filter.${driver}.process=`,
  ]);
}

/** @param {string} repositoryRoot */
export async function readOnlyGitStatus(repositoryRoot) {
  const indexEntries = await runGit(repositoryRoot, ["ls-files", "--stage", "-z"], [], 16 * 1024 * 1024);
  if (indexEntries.split("\0").some((entry) => entry.startsWith("160000 "))) {
    throw new WorkflowAdapterError("SOURCE_SUBMODULES_PRESENT");
  }
  const safeFilterOverrides = await disabledFilterConfig(repositoryRoot);
  return runGit(repositoryRoot, [
    "status",
    "--porcelain",
    "--untracked-files=all",
  ], safeFilterOverrides);
}

/** @param {string} artifactPath */
async function readBoundedArtifact(artifactPath) {
  let handle;
  try {
    const pathInfo = await lstat(artifactPath);
    if (pathInfo.isSymbolicLink() || !pathInfo.isFile()) {
      throw new WorkflowAdapterError("SOURCE_UNSAFE");
    }
    if (pathInfo.size > MAX_ARTIFACT_BYTES) {
      throw new WorkflowAdapterError("SOURCE_TOO_LARGE");
    }
    const resolvedPath = await realpath(artifactPath);
    if (!samePath(resolvedPath, artifactPath)) {
      throw new WorkflowAdapterError("SOURCE_UNSAFE");
    }

    handle = await open(artifactPath, "r");
    const openedInfo = await handle.stat();
    const pathChanged = openedInfo.dev !== pathInfo.dev || openedInfo.ino !== pathInfo.ino;
    if (pathChanged || !openedInfo.isFile() || openedInfo.size > MAX_ARTIFACT_BYTES || openedInfo.size !== pathInfo.size) {
      throw new WorkflowAdapterError(openedInfo.size > MAX_ARTIFACT_BYTES ? "SOURCE_TOO_LARGE" : "SOURCE_CHANGED");
    }
    const buffer = Buffer.alloc(MAX_ARTIFACT_BYTES + 1);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    if (bytesRead > MAX_ARTIFACT_BYTES) throw new WorkflowAdapterError("SOURCE_TOO_LARGE");
    if (bytesRead !== openedInfo.size) throw new WorkflowAdapterError("SOURCE_CHANGED");
    try {
      const bytes = Buffer.from(buffer.subarray(0, bytesRead));
      return { bytes, text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
    } catch {
      throw new WorkflowAdapterError("ARTIFACT_INVALID");
    }
  } catch (error) {
    if (error instanceof WorkflowAdapterError) throw error;
    if (isMissingPath(error)) throw new WorkflowAdapterError("SOURCE_NOT_FOUND");
    throw new WorkflowAdapterError("SOURCE_UNAVAILABLE");
  } finally {
    await handle?.close().catch(() => {});
  }
}

/** @param {Buffer} bytes @param {string} objectFormat */
function gitBlobObjectId(bytes, objectFormat) {
  if (objectFormat !== "sha1" && objectFormat !== "sha256") {
    throw new WorkflowAdapterError("SOURCE_IDENTITY_INVALID");
  }
  const header = Buffer.from(`blob ${bytes.length}\0`, "utf8");
  return createHash(objectFormat).update(header).update(bytes).digest("hex");
}

/** @param {Buffer} capturedBytes @param {string} objectFormat @param {string} committedBlob @param {string} workingBlob */
export function verifyCapturedArtifactBlob(capturedBytes, objectFormat, committedBlob, workingBlob) {
  const capturedBlob = gitBlobObjectId(capturedBytes, objectFormat);
  if (!/^[0-9a-f]{40,64}$/i.test(committedBlob)
    || committedBlob !== capturedBlob
    || capturedBlob !== workingBlob) {
    throw new WorkflowAdapterError("SOURCE_CHANGED");
  }
  return capturedBlob;
}

/** @param {string} capturedBlob @param {string} workingBlob @param {string} finalBlob */
export function verifyFinalArtifactBlob(capturedBlob, workingBlob, finalBlob) {
  if (finalBlob !== workingBlob || finalBlob !== capturedBlob) {
    throw new WorkflowAdapterError("SOURCE_CHANGED");
  }
}

/**
 * Read and validate the one M000-approved governance artifact. The root and relative path are
 * constants; neither request parameters nor browser input can select a filesystem target.
 * @returns {Promise<ReturnType<typeof validateWorkflowObservation>>}
 */
async function readApprovedWorkflowObservation() {
  let repositoryRoot;
  try {
    repositoryRoot = await realpath(ALLOWED_REPOSITORY_ROOT);
  } catch (error) {
    if (isMissingPath(error)) throw new WorkflowAdapterError("SOURCE_NOT_FOUND");
    throw new WorkflowAdapterError("SOURCE_UNAVAILABLE");
  }
  if (!samePath(repositoryRoot, resolve(ALLOWED_REPOSITORY_ROOT))) {
    throw new WorkflowAdapterError("SOURCE_UNSAFE");
  }

  const artifactPath = resolve(repositoryRoot, ...SOURCE_RELATIVE_PATH.split("/"));
  if (!artifactPath.toLocaleLowerCase("en-US").startsWith(`${repositoryRoot.toLocaleLowerCase("en-US")}${sep}`)) {
    throw new WorkflowAdapterError("SOURCE_UNSAFE");
  }
  const artifact = await readBoundedArtifact(artifactPath);
  const sourceText = artifact.text;
  const parsed = parseCurrentLoopWorkflow(sourceText);
  const sourceArtifactSha256 = createHash("sha256").update(artifact.bytes).digest("hex");
  const safeFilterOverrides = await disabledFilterConfig(repositoryRoot);

  const [gitRoot, branch, head, status, trackedPath, committedBlob, workingBlob, objectFormat] = await Promise.all([
    runGit(repositoryRoot, ["rev-parse", "--show-toplevel"], safeFilterOverrides),
    runGit(repositoryRoot, ["branch", "--show-current"], safeFilterOverrides),
    runGit(repositoryRoot, ["rev-parse", "HEAD"], safeFilterOverrides),
    readOnlyGitStatus(repositoryRoot),
    runGit(repositoryRoot, ["ls-files", "--error-unmatch", "--", SOURCE_RELATIVE_PATH], safeFilterOverrides),
    runGit(repositoryRoot, ["rev-parse", `HEAD:${SOURCE_RELATIVE_PATH}`], safeFilterOverrides),
    runGit(repositoryRoot, ["hash-object", "--no-filters", "--", SOURCE_RELATIVE_PATH], safeFilterOverrides),
    runGit(repositoryRoot, ["rev-parse", "--show-object-format"], safeFilterOverrides),
  ]);
  const capturedBlob = verifyCapturedArtifactBlob(artifact.bytes, objectFormat, committedBlob, workingBlob);

  if (!samePath(gitRoot, repositoryRoot) || branch !== "main" || !/^[0-9a-f]{40,64}$/i.test(head)) {
    throw new WorkflowAdapterError("SOURCE_IDENTITY_INVALID");
  }
  if (status.trim() !== "") throw new WorkflowAdapterError("SOURCE_NOT_CLEAN");
  if (trackedPath !== SOURCE_RELATIVE_PATH) throw new WorkflowAdapterError("SOURCE_UNTRACKED");
  const [finalHead, finalBranch, finalStatus, finalBlob] = await Promise.all([
    runGit(repositoryRoot, ["rev-parse", "HEAD"], safeFilterOverrides),
    runGit(repositoryRoot, ["branch", "--show-current"], safeFilterOverrides),
    readOnlyGitStatus(repositoryRoot),
    runGit(repositoryRoot, ["hash-object", "--no-filters", "--", SOURCE_RELATIVE_PATH], safeFilterOverrides),
  ]);
  verifyFinalArtifactBlob(capturedBlob, workingBlob, finalBlob);
  if (finalHead !== head
    || finalBranch !== branch
    || finalStatus.trim() !== "") {
    throw new WorkflowAdapterError("SOURCE_CHANGED");
  }

  const observedAt = new Date().toISOString();
  const ingestedAt = new Date().toISOString();
  return validateWorkflowObservation({
    schema_version: WORKFLOW_SOURCE.observationSchemaVersion,
    source_project: WORKFLOW_SOURCE.project,
    source_branch: branch,
    source_repo_sha: head.toLowerCase(),
    source_artifact_path: SOURCE_RELATIVE_PATH,
    source_artifact_sha256: sourceArtifactSha256,
    task_id: parsed.taskId,
    workflow_state: parsed.workflowState,
    source_timestamp_utc: null,
    observed_at_utc: observedAt,
    ingested_at_utc: ingestedAt,
    truth_status: "VERIFIED",
    freshness_status: "UNKNOWN",
    runtime_status: "UNKNOWN",
  });
}

/**
 * @returns {Promise<ReturnType<typeof validateWorkflowResponse>>}
 */
export async function readFuturesWorkflowStatus() {
  try {
    return validateWorkflowResponse({
      schema_version: WORKFLOW_SOURCE.responseSchemaVersion,
      status: "VERIFIED",
      observation: await readApprovedWorkflowObservation(),
      reason_code: null,
    });
  } catch (error) {
    const code = error instanceof WorkflowAdapterError || error instanceof WorkflowContractError
      ? error.code
      : "SOURCE_UNAVAILABLE";
    const status = code === "SOURCE_NOT_FOUND" || code === "SOURCE_UNAVAILABLE" ? "UNKNOWN" : "BLOCKED";
    return createWorkflowFailureResponse(status, code);
  }
}
