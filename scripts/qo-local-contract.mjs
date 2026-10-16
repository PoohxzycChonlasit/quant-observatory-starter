import { createServer } from "node:net";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SOURCE_HEAD_PATTERN = /^[0-9a-f]{40,64}$/i;
const BUILD_MANIFEST_KEYS = ["schema_version", "build_id", "version", "source_head", "dirty_at_build", "built_at_utc", "port"];
const LOCK_KEYS = ["schema_version", "identity", "pid", "command", "started_at_utc", "port"];
const LOCK_COMMANDS = new Set(["dev", "build", "start", "serve"]);

export class LocalRunnerContractError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "LocalRunnerContractError";
    this.code = code;
  }
}

/** @param {unknown} value @param {string[]} expectedKeys */
function hasExactKeys(value, expectedKeys) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const actual = Object.keys(value).sort();
  const expected = [...expectedKeys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

/** @param {unknown} value */
function isCanonicalUtc(value) {
  return typeof value === "string"
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
    && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString() === value;
}

/** Validate the app manifest against package metadata and the compiled Next.js BUILD_ID. */
/** @param {unknown} value @param {{ packageVersion: string, nextBuildId: string }} context */
export function validateLocalBuildManifest(value, context) {
  if (!hasExactKeys(value, BUILD_MANIFEST_KEYS)) throw new LocalRunnerContractError("LOCAL_BUILD_MANIFEST_INVALID");
  if (value.schema_version !== "qo.local-build.v1"
    || typeof value.build_id !== "string" || !UUID_PATTERN.test(value.build_id)
    || value.version !== context.packageVersion
    || value.build_id !== context.nextBuildId
    || typeof value.source_head !== "string" || !SOURCE_HEAD_PATTERN.test(value.source_head)
    || typeof value.dirty_at_build !== "boolean"
    || !isCanonicalUtc(value.built_at_utc)
    || typeof value.port !== "number" || !Number.isInteger(value.port)
    || !(value.port === 0 || (value.port >= 3000 && value.port <= 3999))) {
    throw new LocalRunnerContractError("LOCAL_BUILD_IDENTITY_MISMATCH");
  }
  return value;
}

/** New launcher locks carry a fixed schema, process, command, timestamp, and serving port. */
/** @param {unknown} value */
export function validateLocalRunnerLock(value) {
  if (!hasExactKeys(value, LOCK_KEYS)) throw new LocalRunnerContractError("LOCAL_RUNNER_LOCK_INVALID");
  if (value.schema_version !== "qo.local-runner-lock.v1"
    || typeof value.identity !== "string" || !UUID_PATTERN.test(value.identity)
    || !Number.isInteger(value.pid) || value.pid <= 0
    || !LOCK_COMMANDS.has(value.command)
    || !isCanonicalUtc(value.started_at_utc)
    || typeof value.port !== "number" || !Number.isInteger(value.port)
    || !(value.command === "build" ? value.port === 0 : value.port >= 3000 && value.port <= 3999)) {
    throw new LocalRunnerContractError("LOCAL_RUNNER_LOCK_INVALID");
  }
  return value;
}

/** Development readiness is an explicit UNKNOWN response from this exact child, never any HTTP 2xx. */
/** @param {unknown} value @param {{ processId: number, packageVersion: string }} expected */
export function matchesDevelopmentRunnerIdentity(value, expected) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const actual = Object.keys(value).sort();
  const keys = ["process_id", "reason_code", "status", "version"].sort();
  return actual.length === keys.length && actual.every((key, index) => key === keys[index])
    && value.status === "UNKNOWN"
    && value.reason_code === "RUNNER_BUILD_ID_MISSING"
    && value.version === expected.packageVersion
    && value.process_id === expected.processId;
}

/** Production readiness binds the served build and port to the spawned Next.js child. */
/** @param {unknown} value @param {{ processId: number, packageVersion: string, buildId: string, port: number }} expected */
export function matchesProductionRunnerIdentity(value, expected) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value)
    && value.status === "VERIFIED"
    && value.build_id === expected.buildId
    && value.port === expected.port
    && value.version === expected.packageVersion
    && value.process_id === expected.processId);
}

export const LOCAL_RUNNER_CONTRACT = Object.freeze({
  buildManifestSchema: "qo.local-build.v1",
  lockSchema: "qo.local-runner-lock.v1",
});
/** Temporarily reserve the supported loopback port; the caller must close after handoff. */
/** @param {number} port */
export async function reserveLoopbackPort(port) {
  if (!Number.isInteger(port) || port < 3000 || port > 3999) throw new LocalRunnerContractError("LOCAL_PORT_INVALID");
  const server = createServer();
  await new Promise((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen({ host: "127.0.0.1", port, exclusive: true }, resolvePromise);
  }).catch((error) => {
    if (error?.code === "EADDRINUSE") throw new LocalRunnerContractError("LOCAL_PORT_OCCUPIED");
    throw error;
  });
  return {
    close: () => new Promise((resolvePromise, reject) => server.close((error) => error ? reject(error) : resolvePromise())),
  };
}
