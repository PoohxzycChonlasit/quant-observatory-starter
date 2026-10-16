import { randomUUID } from "node:crypto";
import { open, lstat, mkdir, readdir, realpath, rename, unlink } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalResearchJson, summarizeResearchRun, validateResearchRun } from "./research-lab-model.js";

const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const RUNTIME_DIRECTORY = ".qo-runtime";
const LAB_DIRECTORY = "research-lab";
const RUNS_DIRECTORY = "runs";
const MAX_RUNS = 20;
const MAX_RUN_BYTES = 2 * 1024 * 1024;
const MAX_STORE_BYTES = 20 * 1024 * 1024;
const CHUNK_BYTES = 16 * 1024;
let saveQueue = Promise.resolve();

export class ResearchLabStoreError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "ResearchLabStoreError";
    this.code = code;
  }
}

/** @param {unknown} error */
function codeOf(error) {
  return error !== null && typeof error === "object" && "code" in error ? error.code : null;
}

/** @param {string} value */
function normalizePath(value) {
  return value.replace(/\\/g, "/").replace(/\/+$/, "").toLocaleLowerCase("en-US");
}

/** @param {string} left @param {string} right */
function samePath(left, right) {
  return normalizePath(left) === normalizePath(right);
}

/** @param {import("node:fs").Stats} left @param {import("node:fs").Stats} right */
function sameFileVersion(left, right) {
  return left.isFile() && right.isFile()
    && left.size === right.size && left.mtimeMs === right.mtimeMs
    && left.ctimeMs === right.ctimeMs && left.ino === right.ino;
}

/** @param {string} path @param {"directory"|"file"} kind */
async function assertSafePath(path, kind) {
  const info = await lstat(path);
  if (info.isSymbolicLink() || (kind === "directory" ? !info.isDirectory() : !info.isFile())) {
    throw new ResearchLabStoreError("RESEARCH_LAB_STORE_UNSAFE_PATH");
  }
  if (!samePath(await realpath(path), resolve(path))) throw new ResearchLabStoreError("RESEARCH_LAB_STORE_UNSAFE_PATH");
  return info;
}

/** @param {string} parent @param {string} name */
async function ensureChildDirectory(parent, name) {
  const child = join(parent, name);
  try {
    await mkdir(child);
  } catch (error) {
    if (codeOf(error) !== "EEXIST") throw error;
  }
  await assertSafePath(child, "directory");
  return child;
}

/** @param {string} repoRoot @param {boolean} create */
async function locateStoreDirectory(repoRoot, create) {
  const root = resolve(repoRoot);
  await assertSafePath(root, "directory");
  let runtime = join(root, RUNTIME_DIRECTORY);
  try {
    await assertSafePath(runtime, "directory");
  } catch (error) {
    if (codeOf(error) !== "ENOENT" || !create) {
      if (codeOf(error) === "ENOENT") return null;
      throw error;
    }
    runtime = await ensureChildDirectory(root, RUNTIME_DIRECTORY);
  }
  let lab = join(runtime, LAB_DIRECTORY);
  try {
    await assertSafePath(lab, "directory");
  } catch (error) {
    if (codeOf(error) !== "ENOENT" || !create) {
      if (codeOf(error) === "ENOENT") return null;
      throw error;
    }
    lab = await ensureChildDirectory(runtime, LAB_DIRECTORY);
  }
  let runs = join(lab, RUNS_DIRECTORY);
  try {
    await assertSafePath(runs, "directory");
  } catch (error) {
    if (codeOf(error) !== "ENOENT" || !create) {
      if (codeOf(error) === "ENOENT") return null;
      throw error;
    }
    runs = await ensureChildDirectory(lab, RUNS_DIRECTORY);
  }
  return runs;
}

/** @param {import("node:fs/promises").FileHandle} handle @param {number} limit */
async function readBounded(handle, limit) {
  const chunks = [];
  let total = 0;
  while (total <= limit) {
    const buffer = Buffer.alloc(Math.min(CHUNK_BYTES, limit + 1 - total));
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, total);
    if (bytesRead === 0) break;
    chunks.push(buffer.subarray(0, bytesRead));
    total += bytesRead;
  }
  if (total > limit) throw new ResearchLabStoreError("RESEARCH_LAB_RUN_TOO_LARGE");
  return Buffer.concat(chunks, total);
}

/** @param {string} directory @param {string} filename */
async function readRunFile(directory, filename) {
  const path = join(directory, filename);
  let handle;
  try {
    const beforePath = await assertSafePath(path, "file");
    if (beforePath.size <= 0 || beforePath.size > MAX_RUN_BYTES) throw new ResearchLabStoreError("RESEARCH_LAB_RUN_SIZE_INVALID");
    handle = await open(path, "r");
    const beforeRead = await handle.stat();
    if (!sameFileVersion(beforePath, beforeRead)) throw new ResearchLabStoreError("RESEARCH_LAB_RUN_CHANGED");
    const bytes = await readBounded(handle, MAX_RUN_BYTES);
    const afterRead = await handle.stat();
    const afterPath = await assertSafePath(path, "file");
    if (!sameFileVersion(beforeRead, afterRead) || !sameFileVersion(afterRead, afterPath) || bytes.length !== afterRead.size) {
      throw new ResearchLabStoreError("RESEARCH_LAB_RUN_CHANGED");
    }
    let text;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new ResearchLabStoreError("RESEARCH_LAB_RUN_INVALID_UTF8");
    }
    let run;
    try {
      run = JSON.parse(text);
    } catch {
      throw new ResearchLabStoreError("RESEARCH_LAB_RUN_JSON_INVALID");
    }
    const runId = filename.slice(0, -5);
    if (!validateResearchRun(run) || run.run_id !== runId) throw new ResearchLabStoreError("RESEARCH_LAB_RUN_INTEGRITY_INVALID");
    return { run, bytes };
  } catch (error) {
    if (error instanceof ResearchLabStoreError) throw error;
    if (codeOf(error) === "ENOENT") throw new ResearchLabStoreError("RESEARCH_LAB_RUN_MISSING");
    throw new ResearchLabStoreError("RESEARCH_LAB_STORE_READ_FAILED");
  } finally {
    await handle?.close().catch(() => {});
  }
}

/** @param {string} repoRoot */
export async function readResearchRunsAtRoot(repoRoot) {
  try {
    const directory = await locateStoreDirectory(repoRoot, false);
    if (!directory) return { status: "empty", runs: [], total_bytes: 0 };
    const entries = await readdir(directory, { withFileTypes: true });
    const filenames = entries.filter((entry) => /^[0-9a-f]{64}\.json$/.test(entry.name)).map((entry) => entry.name).sort();
    const unexpected = entries.filter((entry) => !/^[0-9a-f]{64}\.json$/.test(entry.name)
      && !/^\.[0-9a-f]{64}\.[0-9a-f-]{36}\.tmp$/.test(entry.name));
    if (unexpected.length > 0 || filenames.length > MAX_RUNS) throw new ResearchLabStoreError("RESEARCH_LAB_STORE_CONTENT_INVALID");
    /** @type {Array<Record<string, any>>} */
    const runs = [];
    let totalBytes = 0;
    for (const filename of filenames) {
      const result = await readRunFile(directory, filename);
      totalBytes += result.bytes.length;
      if (totalBytes > MAX_STORE_BYTES) throw new ResearchLabStoreError("RESEARCH_LAB_STORE_SIZE_INVALID");
      runs.push(result.run);
    }
    runs.sort((left, right) => left.run_id.localeCompare(right.run_id));
    return {
      status: runs.length > 0 ? "available" : "empty",
      runs: runs.map((run) => summarizeResearchRun(run)),
      total_bytes: totalBytes,
    };
  } catch (error) {
    if (error instanceof ResearchLabStoreError) throw error;
    throw new ResearchLabStoreError("RESEARCH_LAB_STORE_READ_FAILED");
  }
}

/** @param {string} repoRoot @param {string} runId */
export async function readResearchRunAtRoot(repoRoot, runId) {
  if (!/^[0-9a-f]{64}$/.test(runId)) throw new ResearchLabStoreError("RESEARCH_LAB_RUN_ID_INVALID");
  const directory = await locateStoreDirectory(repoRoot, false);
  if (!directory) throw new ResearchLabStoreError("RESEARCH_LAB_RUN_MISSING");
  return (await readRunFile(directory, `${runId}.json`)).run;
}

/** @param {string} repoRoot @param {Record<string, any>} run */
async function saveResearchRunInternal(repoRoot, run) {
  if (!validateResearchRun(run)) throw new ResearchLabStoreError("RESEARCH_LAB_RUN_INTEGRITY_INVALID");
  const serialized = canonicalResearchJson(run);
  const bytes = Buffer.from(serialized, "utf8");
  if (bytes.length > MAX_RUN_BYTES) throw new ResearchLabStoreError("RESEARCH_LAB_RUN_TOO_LARGE");
  const directory = await locateStoreDirectory(repoRoot, true);
  if (!directory) throw new ResearchLabStoreError("RESEARCH_LAB_STORE_UNAVAILABLE");
  const index = await readResearchRunsAtRoot(repoRoot);
  const existing = index.runs.find((item) => item.run_id === run.run_id);
  if (existing) {
    const current = await readRunFile(directory, `${run.run_id}.json`);
    if (!current.bytes.equals(bytes)) throw new ResearchLabStoreError("RESEARCH_LAB_RUN_ID_CONFLICT");
    return { status: "available", run_id: run.run_id, output_sha256: run.output_sha256, created: false, bytes: current.bytes.length };
  }
  if (index.runs.length >= MAX_RUNS || index.total_bytes + bytes.length > MAX_STORE_BYTES) {
    throw new ResearchLabStoreError("RESEARCH_LAB_STORE_FULL");
  }
  const target = join(directory, `${run.run_id}.json`);
  const temporary = join(directory, `.${run.run_id}.${randomUUID()}.tmp`);
  let handle;
  let createdTemporary = false;
  try {
    handle = await open(temporary, "wx", 0o600);
    createdTemporary = true;
    await handle.writeFile(bytes);
    await handle.sync();
    await handle.close();
    handle = undefined;
    await rename(temporary, target);
  } catch (error) {
    if (codeOf(error) === "EEXIST" || codeOf(error) === "EPERM") {
      try {
        const current = await readRunFile(directory, `${run.run_id}.json`);
        if (current.bytes.equals(bytes)) return { status: "available", run_id: run.run_id, output_sha256: run.output_sha256, created: false, bytes: current.bytes.length };
      } catch {}
    }
    if (error instanceof ResearchLabStoreError) throw error;
    throw new ResearchLabStoreError("RESEARCH_LAB_STORE_WRITE_FAILED");
  } finally {
    await handle?.close().catch(() => {});
    if (createdTemporary) await unlink(temporary).catch(() => {});
  }
  return { status: "available", run_id: run.run_id, output_sha256: run.output_sha256, created: true, bytes: bytes.length };
}

/** Save only under the fixed Observatory-owned runtime path. */
/** @param {Record<string, any>} run */
export async function saveResearchRun(run) {
  const operation = saveQueue.then(() => saveResearchRunInternal(REPOSITORY_ROOT, run));
  saveQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

/** @param {string} repoRoot @param {Record<string, any>} run */
export async function saveResearchRunAtRoot(repoRoot, run) {
  const operation = saveQueue.then(() => saveResearchRunInternal(resolve(repoRoot), run));
  saveQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

/** @param {string} runId */
export async function readResearchRun(runId) {
  return readResearchRunAtRoot(REPOSITORY_ROOT, runId);
}

export async function readResearchRuns() {
  return readResearchRunsAtRoot(REPOSITORY_ROOT);
}

export const RESEARCH_LAB_STORE_LIMITS = Object.freeze({ maxRuns: MAX_RUNS, maxRunBytes: MAX_RUN_BYTES, maxStoreBytes: MAX_STORE_BYTES });
