import { execFile as execFileCallback } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, realpath } from "node:fs/promises";
import { devNull } from "node:os";
import { resolve, sep } from "node:path";
import { promisify } from "node:util";

const execFile = promisify(execFileCallback);
const ALLOWED_SOURCE_ROOT = ["C:", "quant", "Polymarket-EV-Inventory-Engine"].join(sep);
const APPROVED_ARTIFACTS = [
  "README.md",
  "schemas/run_manifest.schema.json",
  "schemas/event.schema.json",
];
const MAX_ARTIFACT_BYTES = 128 * 1024;
const GIT_TIMEOUT_MS = 5000;

/**
 * @typedef {Object} PolymarketSnapshot
 * @property {{ source_id: "polymarket-v2", branch: "main", head: string }} repository
 * @property {"BOOTSTRAP_ONLY"} documentedState
 * @property {Array<{ role: "project_status" | "schema_contract", path: string, sha256: string }>} evidenceRefs
 */

class PolymarketAdapterError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "PolymarketAdapterError";
    this.code = code;
  }
}

/** @param {string} left @param {string} right */
function samePath(left, right) {
  /** @param {string} value */
  const normalize = (value) => value.replace(/\\/g, "/").replace(/\/+$/, "").toLocaleLowerCase("en-US");
  return normalize(left) === normalize(right);
}

/** @param {unknown} error */
function errorCode(error) {
  return error !== null && typeof error === "object" && "code" in error ? error.code : null;
}

/** @param {string} repositoryRoot @param {string[]} args @param {number} maxBuffer */
async function runGit(repositoryRoot, args, maxBuffer = MAX_ARTIFACT_BYTES + 1) {
  const gitEnvironment = { ...process.env };
  for (const name of Object.keys(gitEnvironment)) {
    if (/^GIT_/i.test(name)) delete gitEnvironment[name];
  }
  gitEnvironment.GIT_OPTIONAL_LOCKS = "0";
  gitEnvironment.GIT_CONFIG_NOSYSTEM = "1";
  gitEnvironment.GIT_CONFIG_GLOBAL = process.platform === "win32" ? "NUL" : devNull;
  gitEnvironment.GIT_ATTR_NOSYSTEM = "1";
  gitEnvironment.GIT_TERMINAL_PROMPT = "0";

  try {
    return await execFile("git", [
      "--no-optional-locks",
      "--no-replace-objects",
      "-c", "core.fsmonitor=false",
      "-c", "core.untrackedCache=false",
      "-c", "core.splitIndex=false",
      "-c", "core.attributesFile=",
      ...args,
    ], {
      cwd: repositoryRoot,
      env: gitEnvironment,
      windowsHide: true,
      timeout: GIT_TIMEOUT_MS,
      maxBuffer,
      encoding: "buffer",
    });
  } catch (error) {
    if (errorCode(error) === "ENOENT") throw new PolymarketAdapterError("GIT_UNAVAILABLE");
    if (errorCode(error) === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") throw new PolymarketAdapterError("SOURCE_TOO_LARGE");
    throw new PolymarketAdapterError("SOURCE_UNAVAILABLE");
  }
}

/** @param {string} repositoryRoot @param {string[]} args */
async function gitText(repositoryRoot, args) {
  const { stdout } = await runGit(repositoryRoot, args, 16 * 1024);
  return Buffer.isBuffer(stdout) ? stdout.toString("utf8").trim() : String(stdout).trim();
}

/** @param {Buffer} bytes @param {string} objectFormat */
export function computeGitBlobObjectId(bytes, objectFormat) {
  if (!(bytes instanceof Uint8Array) || (objectFormat !== "sha1" && objectFormat !== "sha256")) {
    throw new PolymarketAdapterError("SOURCE_IDENTITY_INVALID");
  }
  return createHash(objectFormat)
    .update(Buffer.from(`blob ${bytes.length}\0`, "utf8"))
    .update(bytes)
    .digest("hex");
}

/** @param {Buffer} bytes */
function decodeUtf8(bytes) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new PolymarketAdapterError("ARTIFACT_INVALID");
  }
}

/** @param {string} text @returns {Record<string, unknown>} */
function parseJsonRecord(text) {
  try {
    const value = JSON.parse(text);
    if (!isPlainRecord(value)) {
      throw new PolymarketAdapterError("ARTIFACT_INVALID");
    }
    return value;
  } catch {
    throw new PolymarketAdapterError("ARTIFACT_INVALID");
  }
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** @param {unknown} value */
function validateManifestSchema(value) {
  if (!isPlainRecord(value)
    || value.title !== "PM Quant Run Manifest"
    || value.type !== "object"
    || !Array.isArray(value.required)) {
    throw new PolymarketAdapterError("ARTIFACT_INVALID");
  }
  const required = value.required;
  if (!["run_id", "mode", "started_at_utc", "config_path", "live_trading_enabled"].every((key) => required.includes(key))) {
    throw new PolymarketAdapterError("ARTIFACT_INVALID");
  }
  const properties = value.properties;
  if (!isPlainRecord(properties)) throw new PolymarketAdapterError("ARTIFACT_INVALID");
  const liveTradingEnabled = properties.live_trading_enabled;
  const runId = properties.run_id;
  const mode = properties.mode;
  if (!isPlainRecord(liveTradingEnabled)
    || liveTradingEnabled.const !== false
    || !isPlainRecord(runId)
    || runId.type !== "string"
    || !isPlainRecord(mode)
    || !Array.isArray(mode.enum)) {
    throw new PolymarketAdapterError("ARTIFACT_INVALID");
  }
}

/** @param {unknown} value */
function validateEventSchema(value) {
  if (!isPlainRecord(value)
    || value.title !== "PM Quant Event"
    || value.type !== "object"
    || !Array.isArray(value.required)) {
    throw new PolymarketAdapterError("ARTIFACT_INVALID");
  }
  const required = value.required;
  if (!["schema_version", "timestamp_utc", "event_type", "payload"].every((key) => required.includes(key))) {
    throw new PolymarketAdapterError("ARTIFACT_INVALID");
  }
  const properties = value.properties;
  if (!isPlainRecord(properties)) throw new PolymarketAdapterError("ARTIFACT_INVALID");
  const schemaVersion = properties.schema_version;
  const timestamp = properties.timestamp_utc;
  const payload = properties.payload;
  if (!isPlainRecord(schemaVersion)
    || schemaVersion.const !== 1
    || !isPlainRecord(timestamp)
    || timestamp.format !== "date-time"
    || !isPlainRecord(payload)
    || payload.type !== "object") {
    throw new PolymarketAdapterError("ARTIFACT_INVALID");
  }
}

/** @param {string} text @returns {"BOOTSTRAP_ONLY"} */
export function validatePolymarketReadme(text) {
  const lines = text.split(/\r?\n/);
  const heading = "## Current Status";
  const starts = lines.flatMap((line, index) => line === heading ? [index] : []);
  if (starts.length !== 1) throw new PolymarketAdapterError("ARTIFACT_INVALID");
  const start = starts[0] + 1;
  let end = lines.length;
  for (let index = start; index < lines.length; index += 1) {
    if (/^##\s/.test(lines[index])) {
      end = index;
      break;
    }
  }
  const paragraph = lines.slice(start, end).filter((line) => line.trim() !== "").join(" ").trim();
  if (paragraph !== "V2 is a bootstrap foundation only. It has no trading runtime, no API clients, no strategy implementation, and live trading is disabled by default.") {
    throw new PolymarketAdapterError("ARTIFACT_INVALID");
  }
  return "BOOTSTRAP_ONLY";
}

/** @param {string} repositoryRoot @param {string} path @param {string} objectFormat @param {string} head @returns {Promise<{ text: string, sha256: string }>} */
async function readCommittedArtifact(repositoryRoot, path, objectFormat, head) {
  if (!APPROVED_ARTIFACTS.includes(path)) throw new PolymarketAdapterError("SOURCE_UNSAFE");
  let objectId;
  try {
    objectId = await gitText(repositoryRoot, ["rev-parse", `${head}:${path}`]);
  } catch {
    throw new PolymarketAdapterError("SOURCE_UNTRACKED");
  }
  const expectedLength = objectFormat === "sha1" ? 40 : 64;
  if (objectId.length !== expectedLength || !/^[0-9a-f]+$/i.test(objectId)) {
    throw new PolymarketAdapterError("SOURCE_IDENTITY_INVALID");
  }
  const { stdout } = await runGit(repositoryRoot, ["cat-file", "blob", objectId]);
  const bytes = Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout);
  if (bytes.length > MAX_ARTIFACT_BYTES) throw new PolymarketAdapterError("SOURCE_TOO_LARGE");
  if (computeGitBlobObjectId(bytes, objectFormat) !== objectId) {
    throw new PolymarketAdapterError("SOURCE_CHANGED");
  }
  return {
    text: decodeUtf8(bytes),
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

/**
 * Read only the fixed README and schema paths from committed HEAD objects. The parameter exists
 * for disposable Git-fixture tests; production callers use the fixed root wrapper below.
 * @param {string} repositoryRoot
 * @returns {Promise<PolymarketSnapshot>}
 */
export async function readCommittedPolymarketSnapshotAtRoot(repositoryRoot) {
  let rootInfo;
  let actualRoot;
  try {
    rootInfo = await lstat(repositoryRoot);
    actualRoot = await realpath(repositoryRoot);
  } catch {
    throw new PolymarketAdapterError("SOURCE_NOT_FOUND");
  }
  if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink() || !samePath(actualRoot, resolve(repositoryRoot))) {
    throw new PolymarketAdapterError("SOURCE_UNSAFE");
  }

  const gitRoot = await gitText(repositoryRoot, ["rev-parse", "--show-toplevel"]);
  const branch = await gitText(repositoryRoot, ["branch", "--show-current"]);
  const head = await gitText(repositoryRoot, ["rev-parse", "HEAD"]);
  const objectFormat = await gitText(repositoryRoot, ["rev-parse", "--show-object-format"]);
  if (!samePath(gitRoot, actualRoot) || branch !== "main" || !/^[0-9a-f]{40,64}$/i.test(head)) {
    throw new PolymarketAdapterError("SOURCE_IDENTITY_INVALID");
  }

  const artifacts = /** @type {Record<string, { text: string, sha256: string }>} */ ({});
  for (const path of APPROVED_ARTIFACTS) {
    artifacts[path] = await readCommittedArtifact(repositoryRoot, path, objectFormat, head);
  }
  const finalHead = await gitText(repositoryRoot, ["rev-parse", "HEAD"]);
  const finalBranch = await gitText(repositoryRoot, ["branch", "--show-current"]);
  if (head !== finalHead || branch !== finalBranch) throw new PolymarketAdapterError("SOURCE_CHANGED");

  const manifest = parseJsonRecord(artifacts["schemas/run_manifest.schema.json"].text);
  const event = parseJsonRecord(artifacts["schemas/event.schema.json"].text);
  validateManifestSchema(manifest);
  validateEventSchema(event);
  const documentedState = validatePolymarketReadme(artifacts["README.md"].text);
  return {
    repository: { source_id: "polymarket-v2", branch: /** @type {"main"} */ (branch), head: head.toLowerCase() },
    documentedState,
    evidenceRefs: APPROVED_ARTIFACTS.map((path) => ({
      role: path === "README.md" ? "project_status" : "schema_contract",
      path,
      sha256: artifacts[path].sha256,
    })),
  };
}

/** @param {string} code @returns {"UNKNOWN" | "BLOCKED" | "ERROR"} */
function mapFailureStatus(code) {
  if (code === "SOURCE_NOT_FOUND" || code === "SOURCE_UNAVAILABLE") return "UNKNOWN";
  if (code === "GIT_UNAVAILABLE") return "ERROR";
  return "BLOCKED";
}

/** @param {string} code @param {"UNKNOWN" | "BLOCKED" | "ERROR"} status @returns {import("./global-monitor-contract.js").GlobalEngineMonitorStatus} */
function failureStatus(code, status) {
  return {
    project_id: "polymarket",
    status,
    source_validation_status: status,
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
    reason_code: code,
  };
}

/** @returns {Promise<import("./global-monitor-contract.js").GlobalEngineMonitorStatus>} */
export async function readPolymarketProjectStatus() {
  try {
    const sourceRoot = await realpath(ALLOWED_SOURCE_ROOT);
    if (!samePath(sourceRoot, resolve(ALLOWED_SOURCE_ROOT))) {
      throw new PolymarketAdapterError("SOURCE_UNSAFE");
    }
    const snapshot = await readCommittedPolymarketSnapshotAtRoot(sourceRoot);
    return {
      project_id: "polymarket",
      status: "UNKNOWN",
      source_validation_status: "VERIFIED",
      documented_project_state: snapshot.documentedState,
      workflow_state: "UNKNOWN",
      workflow_task_id: null,
      research_status: "UNKNOWN",
      freshness_status: "UNKNOWN",
      runtime_status: "UNKNOWN",
      source_timestamp_utc: null,
      observed_at_utc: new Date().toISOString(),
      repository: snapshot.repository,
      evidence_refs: snapshot.evidenceRefs,
      reason_code: "NO_APPROVED_STATUS_ARTIFACT",
    };
  } catch (error) {
    const code = error instanceof PolymarketAdapterError ? error.code : "SOURCE_UNAVAILABLE";
    const status = mapFailureStatus(code);
    return failureStatus(code, status);
  }
}

export const POLYMARKET_SOURCE = Object.freeze({
  sourceId: "polymarket-v2",
  approvedArtifactPaths: Object.freeze([...APPROVED_ARTIFACTS]),
});
