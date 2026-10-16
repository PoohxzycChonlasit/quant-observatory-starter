import { createHash } from "node:crypto";
import { lstat, open, realpath } from "node:fs/promises";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PublicMarketCatalogContractError,
  PUBLIC_MARKET_CATALOG_LIMITS,
  validatePublicMarketCatalog,
} from "./public-market-catalog-contract.js";

const FIXED_REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const MAX_CATALOG_BYTES = 512 * 1024;
const MAX_RESPONSE_BYTES = 6 * 1024 * 1024;
const CHUNK_BYTES = 16 * 1024;
const WORKSPACE_SCHEMA = "qo.public-market-catalog-workspace.v1";

export class PublicMarketCatalogAdapterError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "PublicMarketCatalogAdapterError";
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

/** @param {import("node:fs").Stats} before @param {import("node:fs").Stats} after */
function sameFileVersion(before, after) {
  return before.isFile() && after.isFile()
    && before.size === after.size && before.mtimeMs === after.mtimeMs
    && before.ctimeMs === after.ctimeMs && before.ino === after.ino;
}

/** @param {import("node:fs/promises").FileHandle} handle @param {number} maxBytes */
async function readBounded(handle, maxBytes) {
  const chunks = [];
  let position = 0;
  while (position <= maxBytes) {
    const buffer = Buffer.alloc(Math.min(CHUNK_BYTES, maxBytes + 1 - position));
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, position);
    if (bytesRead === 0) break;
    chunks.push(buffer.subarray(0, bytesRead));
    position += bytesRead;
  }
  if (position > maxBytes) throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_FILE_TOO_LARGE");
  return Buffer.concat(chunks, position);
}

/** Read one fixed relative file while rejecting symlinks and mid-read replacement. */
/** @param {string} repoRoot @param {string} relativePath @param {number} maxBytes @param {string} missingCode */
async function readFixedFileAtRoot(repoRoot, relativePath, maxBytes, missingCode = "PUBLIC_MARKET_CATALOG_MISSING") {
  let handle;
  try {
    const rootInfo = await lstat(repoRoot);
    const canonicalRoot = await realpath(repoRoot);
    if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink() || !samePath(canonicalRoot, resolve(repoRoot))) {
      throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_UNSAFE_ROOT");
    }
    if (isAbsolute(relativePath) || relativePath.includes("\\")
      || relativePath.split("/").some((part) => part === "" || part === "." || part === "..")) {
      throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_UNSAFE_PATH");
    }
    const parts = relativePath.split("/");
    let current = canonicalRoot;
    for (let index = 0; index < parts.length; index += 1) {
      current = resolve(current, parts[index]);
      const info = await lstat(current);
      const isFile = index === parts.length - 1;
      if (info.isSymbolicLink() || (isFile ? !info.isFile() : !info.isDirectory())) {
        throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_UNSAFE_PATH");
      }
      if (!samePath(await realpath(current), current)) {
        throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_UNSAFE_PATH");
      }
      if (isFile && (info.size <= 0 || info.size > maxBytes)) {
        throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_FILE_SIZE_INVALID");
      }
    }
    const beforePath = await lstat(current);
    handle = await open(current, "r");
    const beforeRead = await handle.stat();
    if (!sameFileVersion(beforePath, beforeRead)) throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_FILE_CHANGED");
    const bytes = await readBounded(handle, maxBytes);
    const afterRead = await handle.stat();
    const afterPath = await lstat(current);
    if (!sameFileVersion(beforeRead, afterRead) || bytes.length !== afterRead.size
      || !afterPath.isFile() || afterPath.isSymbolicLink()
      || !samePath(await realpath(current), current) || !sameFileVersion(afterRead, afterPath)) {
      throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_FILE_CHANGED");
    }
    return bytes;
  } catch (error) {
    if (error instanceof PublicMarketCatalogAdapterError) throw error;
    if (error instanceof PublicMarketCatalogContractError) throw new PublicMarketCatalogAdapterError(error.code);
    if (codeOf(error) === "ENOENT") throw new PublicMarketCatalogAdapterError(missingCode);
    throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_READ_FAILED");
  } finally {
    await handle?.close().catch(() => {});
  }
}

/** @param {Buffer} bytes */
function decodeUtf8(bytes) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_INVALID_UTF8");
  }
}

/** @param {Buffer} bytes */
function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

/** @param {unknown} value @returns {value is Record<string, any>} */
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Read only the campaign-pinned local catalog and its 30 allowlisted normalized partitions. */
/** @param {string} repoRoot */
export async function readPublicMarketCatalogAtRoot(repoRoot) {
  const catalogBytes = await readFixedFileAtRoot(repoRoot, "missions/QO-AC001/data/catalog.json", MAX_CATALOG_BYTES);
  const catalogSha256 = sha256(catalogBytes);
  if (catalogSha256 !== PUBLIC_MARKET_CATALOG_LIMITS.expectedCatalogSha256) {
    throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_DIGEST_INVALID");
  }
  let catalog;
  try {
    catalog = JSON.parse(decodeUtf8(catalogBytes));
  } catch (error) {
    if (error instanceof PublicMarketCatalogAdapterError) throw error;
    throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_JSON_INVALID");
  }
  try {
    validatePublicMarketCatalog(catalog);
  } catch (error) {
    if (error instanceof PublicMarketCatalogContractError) throw new PublicMarketCatalogAdapterError(error.code);
    throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_VALIDATION_FAILED");
  }

  const candles = [];
  for (const day of catalog.days) {
    if (day.completeness.observed_interval_count === 0) continue;
    const expectedPath = `missions/QO-AC001/data/normalized/${day.date_utc}.json`;
    if (day.ingestion.day_data_path !== expectedPath) {
      throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_UNSAFE_PATH");
    }
    const dayBytes = await readFixedFileAtRoot(
      repoRoot,
      expectedPath,
      PUBLIC_MARKET_CATALOG_LIMITS.maxNormalizedDayBytes,
      "PUBLIC_MARKET_CATALOG_PARTITION_MISSING",
    );
    if (sha256(dayBytes) !== day.ingestion.day_data_sha256) {
      throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_DAY_FILE_DIGEST_INVALID");
    }
    let dayDocument;
    try {
      dayDocument = JSON.parse(decodeUtf8(dayBytes));
    } catch (error) {
      if (error instanceof PublicMarketCatalogAdapterError) throw error;
      throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_DAY_JSON_INVALID");
    }
    if (!isRecord(dayDocument) || dayDocument.schema_version !== "qo.public-market-catalog-day.v1"
      || dayDocument.dataset_id !== catalog.dataset_id || dayDocument.date_utc !== day.date_utc
      || dayDocument.source_archive_sha256 !== day.source.archive_sha256
      || dayDocument.source_checksum_sha256 !== day.source.checksum_file_sha256
      || dayDocument.normalized_candles_sha256 !== day.ingestion.normalized_candles_sha256
      || !Array.isArray(dayDocument.candles)
      || dayDocument.candles.length !== day.completeness.observed_interval_count) {
      throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_DAY_DOCUMENT_INVALID");
    }
    candles.push(...dayDocument.candles);
  }
  if (candles.length !== catalog.completeness.observed_interval_count) {
    throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_OBSERVED_ROW_COUNT_INVALID");
  }

  const response = {
    schema_version: WORKSPACE_SCHEMA,
    catalog_sha256: catalogSha256,
    catalog_json: decodeUtf8(catalogBytes),
    candles,
  };
  if (Buffer.byteLength(JSON.stringify(response), "utf8") > MAX_RESPONSE_BYTES) {
    throw new PublicMarketCatalogAdapterError("PUBLIC_MARKET_CATALOG_RESPONSE_TOO_LARGE");
  }
  return response;
}

/** Read the fixed local catalog; request input cannot alter any source path. */
export async function readPublicMarketCatalog() {
  return readPublicMarketCatalogAtRoot(FIXED_REPOSITORY_ROOT);
}

export const PUBLIC_MARKET_CATALOG_ADAPTER_LIMITS = Object.freeze({
  maxCatalogBytes: MAX_CATALOG_BYTES,
  maxNormalizedDayBytes: PUBLIC_MARKET_CATALOG_LIMITS.maxNormalizedDayBytes,
  maxResponseBytes: MAX_RESPONSE_BYTES,
});
