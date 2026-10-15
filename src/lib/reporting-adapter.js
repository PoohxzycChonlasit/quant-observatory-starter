import { createHash } from "node:crypto";
import { lstat, open, realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  REPORT_DOCUMENTS,
  REPORTING_CONTRACT,
  ReportingContractError,
  getReportDocument,
  validateReportIndex,
} from "./reporting-contract.js";

const FIXED_REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const CHUNK_BYTES = 16 * 1024;

/** @typedef {{ id: string, category: "mission" | "project", title: string, path: string, requireDeclaredStatus: boolean }} AllowedReportDocument */

export class ReportingAdapterError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "ReportingAdapterError";
    this.code = code;
  }
}

/** @param {unknown} error */
function errorCode(error) {
  return error !== null && typeof error === "object" && "code" in error ? error.code : null;
}

/** @param {string} left @param {string} right */
function samePath(left, right) {
  /** @param {string} value */
  const normalize = (value) => value.replace(/\\/g, "/").replace(/\/+$/, "").toLocaleLowerCase("en-US");
  return normalize(left) === normalize(right);
}

/** @param {import("node:fs").Stats} before @param {import("node:fs").Stats} after */
function sameFileVersion(before, after) {
  return before.isFile() && after.isFile()
    && before.size === after.size
    && before.mtimeMs === after.mtimeMs
    && before.ctimeMs === after.ctimeMs
    && before.ino === after.ino;
}

/** @param {import("node:fs/promises").FileHandle} handle */
async function readBounded(handle) {
  const chunks = [];
  let position = 0;
  while (position <= REPORTING_CONTRACT.maxBytes) {
    const buffer = Buffer.alloc(Math.min(CHUNK_BYTES, REPORTING_CONTRACT.maxBytes + 1 - position));
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, position);
    if (bytesRead === 0) break;
    chunks.push(buffer.subarray(0, bytesRead));
    position += bytesRead;
  }
  if (position > REPORTING_CONTRACT.maxBytes) throw new ReportingAdapterError("REPORT_TOO_LARGE");
  return Buffer.concat(chunks, position);
}

/** @param {Buffer} bytes */
function decodeUtf8(bytes) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new ReportingAdapterError("REPORT_INVALID_UTF8");
  }
}

/** @param {string} text @param {AllowedReportDocument} document */
function extractDeclaredStatus(text, document) {
  if (!document.requireDeclaredStatus) return null;
  const status = text.match(/^Status:\s+\*\*(PASS|PARTIAL|BLOCKED|FAIL|NOT_RUN)\b/m)?.[1] ?? null;
  if (status === null) throw new ReportingAdapterError("REPORT_STATUS_INVALID");
  return status;
}

/** @param {string} code */
function statusForError(code) {
  if (code === "REPORT_NOT_FOUND") return { availability: "UNKNOWN", sourceValidation: "UNKNOWN" };
  if (["REPORT_UNSAFE_PATH", "REPORT_EMPTY", "REPORT_TOO_LARGE", "REPORT_INVALID_UTF8", "REPORT_STATUS_INVALID", "REPORT_CHANGED"].includes(code)) {
    return { availability: "BLOCKED", sourceValidation: "BLOCKED" };
  }
  return { availability: "ERROR", sourceValidation: "ERROR" };
}

/** @param {AllowedReportDocument} document @param {string} code */
function unavailableRecord(document, code) {
  const { availability, sourceValidation } = statusForError(code);
  return {
    id: document.id,
    category: document.category,
    title: document.title,
    path: document.path,
    availability,
    source_validation_status: sourceValidation,
    declared_status: null,
    source_sha256: null,
    byte_length: null,
    source_timestamp_utc: null,
    downloadable: false,
    reason_code: code,
  };
}

/** @param {string} repoRoot @param {AllowedReportDocument} document */
async function readReportAtRoot(repoRoot, document) {
  let handle;
  try {
    const rootInfo = await lstat(repoRoot);
    const canonicalRoot = await realpath(repoRoot);
    if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink() || !samePath(canonicalRoot, resolve(repoRoot))) {
      throw new ReportingAdapterError("REPORT_UNSAFE_PATH");
    }

    if (isAbsolute(document.path) || document.path.includes("\\")
      || document.path.split("/").some((part) => part === ".." || part === "." || part === "")) {
      throw new ReportingAdapterError("REPORT_UNSAFE_PATH");
    }
    const filePath = resolve(canonicalRoot, ...document.path.split("/"));
    const pathFromRoot = relative(canonicalRoot, filePath);
    if (pathFromRoot === "" || pathFromRoot === ".." || pathFromRoot.startsWith(`..${sep}`) || isAbsolute(pathFromRoot)) {
      throw new ReportingAdapterError("REPORT_UNSAFE_PATH");
    }

    const beforePath = await lstat(filePath);
    const canonicalFile = await realpath(filePath);
    if (!beforePath.isFile() || beforePath.isSymbolicLink() || !samePath(canonicalFile, filePath)) {
      throw new ReportingAdapterError("REPORT_UNSAFE_PATH");
    }
    if (beforePath.size === 0) throw new ReportingAdapterError("REPORT_EMPTY");
    if (beforePath.size > REPORTING_CONTRACT.maxBytes) {
      throw new ReportingAdapterError("REPORT_TOO_LARGE");
    }

    handle = await open(filePath, "r");
    const beforeRead = await handle.stat();
    if (!sameFileVersion(beforePath, beforeRead)) throw new ReportingAdapterError("REPORT_CHANGED");
    const bytes = await readBounded(handle);
    const afterRead = await handle.stat();
    if (!sameFileVersion(beforeRead, afterRead) || bytes.length !== afterRead.size) {
      throw new ReportingAdapterError("REPORT_CHANGED");
    }
    const afterPath = await lstat(filePath);
    const canonicalAfter = await realpath(filePath);
    if (!afterPath.isFile() || afterPath.isSymbolicLink() || !samePath(canonicalAfter, filePath)
      || !sameFileVersion(afterRead, afterPath)) {
      throw new ReportingAdapterError("REPORT_CHANGED");
    }

    const text = decodeUtf8(bytes);
    const declaredStatus = extractDeclaredStatus(text, document);
    return {
      metadata: {
        id: document.id,
        category: document.category,
        title: document.title,
        path: document.path,
        availability: "AVAILABLE",
        source_validation_status: "VERIFIED",
        declared_status: declaredStatus,
        source_sha256: createHash("sha256").update(bytes).digest("hex"),
        byte_length: bytes.length,
        source_timestamp_utc: null,
        downloadable: true,
        reason_code: null,
      },
      bytes,
    };
  } catch (error) {
    if (error instanceof ReportingAdapterError) throw error;
    const code = errorCode(error);
    if (code === "ENOENT") throw new ReportingAdapterError("REPORT_NOT_FOUND");
    throw new ReportingAdapterError("REPORT_READ_FAILED");
  } finally {
    await handle?.close().catch(() => {});
  }
}

/** @param {string} repoRoot @param {string} [checkedAt] */
export async function readReportingIndexAtRoot(repoRoot, checkedAt = new Date().toISOString()) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(checkedAt)
    || new Date(checkedAt).toISOString() !== checkedAt) {
    throw new ReportingContractError("REPORT_INDEX_INVALID");
  }
  const reports = await Promise.all(REPORT_DOCUMENTS.map(async (document) => {
    try {
      return (await readReportAtRoot(repoRoot, document)).metadata;
    } catch (error) {
      const code = error instanceof ReportingAdapterError ? error.code : "REPORT_READ_FAILED";
      return unavailableRecord(document, code);
    }
  }));
  return validateReportIndex({ schema_version: "qo.report-index.v1", checked_at_utc: checkedAt, reports });
}

/** Read only the fixed Observatory-local report allowlist. */
export async function readReportingIndex() {
  return readReportingIndexAtRoot(FIXED_REPOSITORY_ROOT);
}

/** @param {string} id */
export async function readAllowlistedReportDownload(id) {
  const document = getReportDocument(id);
  if (!document) throw new ReportingAdapterError("REPORT_ID_NOT_ALLOWED");
  return readReportAtRoot(FIXED_REPOSITORY_ROOT, document);
}

/** @param {string} repoRoot @param {string} id */
export async function readAllowlistedReportDownloadAtRoot(repoRoot, id) {
  const document = getReportDocument(id);
  if (!document) throw new ReportingAdapterError("REPORT_ID_NOT_ALLOWED");
  return readReportAtRoot(repoRoot, document);
}
