import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ensureFixedDirectory,
  LocalRunnerContractError,
  matchesDevelopmentRunnerIdentity,
  matchesProductionRunnerIdentity,
  reserveLoopbackPort,
  validateLocalBuildManifest,
  validateLocalRunnerLock,
} from "../scripts/qo-local-contract.mjs";

test("fixed launcher directories are created only as canonical direct children of the root", async (t) => {
  const fixture = await mkdtemp(join(tmpdir(), "qo-fixed-directory-"));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  const root = join(fixture, "observatory");
  const runtime = join(root, ".qo-runtime");
  await mkdir(root);
  assert.equal(await ensureFixedDirectory(root, runtime), false);
  assert.equal(await ensureFixedDirectory(root, runtime, { create: true }), true);
  assert.equal(await ensureFixedDirectory(root, runtime), true);
  await assert.rejects(ensureFixedDirectory(root, join(root, "nested", "runtime"), { create: true }), (error) => error.code === "LOCAL_FIXED_DIRECTORY_UNSAFE");
  await assert.rejects(ensureFixedDirectory(join(fixture, "missing-root"), join(fixture, "missing-root", ".qo-runtime"), { create: true }), (error) => error.code === "LOCAL_FIXED_DIRECTORY_UNSAFE");
});

test("fixed launcher directory validation rejects a junction or symlink redirect", async (t) => {
  const fixture = await mkdtemp(join(tmpdir(), "qo-fixed-directory-link-"));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  const root = join(fixture, "observatory");
  const outside = join(fixture, "outside");
  const runtime = join(root, ".qo-runtime");
  await mkdir(root);
  await mkdir(outside);
  try {
    await symlink(outside, runtime, process.platform === "win32" ? "junction" : "dir");
  } catch (error) {
    if (process.platform === "win32" && ["EPERM", "EACCES"].includes(error?.code)) return t.skip("This Windows account cannot create a junction for the path-boundary fixture.");
    throw error;
  }
  await assert.rejects(ensureFixedDirectory(root, runtime, { create: true }), (error) => error.code === "LOCAL_FIXED_DIRECTORY_UNSAFE");
});

const buildId = "adde6cf0-938e-4736-a0e9-f117fc0468d8";
const manifest = {
  schema_version: "qo.local-build.v1",
  build_id: buildId,
  version: "0.1.0",
  source_head: "a".repeat(40),
  dirty_at_build: false,
  built_at_utc: "2026-10-17T12:34:56.000Z",
  port: 3003,
};

test("local build identity requires exact manifest, package version, compiled ID, and bounded port", () => {
  assert.deepEqual(validateLocalBuildManifest(manifest, { packageVersion: "0.1.0", nextBuildId: buildId }), manifest);
  assert.deepEqual(validateLocalBuildManifest({ ...manifest, port: 0 }, { packageVersion: "0.1.0", nextBuildId: buildId }).port, 0);
  assert.throws(() => validateLocalBuildManifest({ ...manifest, unexpected: true }, { packageVersion: "0.1.0", nextBuildId: buildId }), (error) => error.code === "LOCAL_BUILD_MANIFEST_INVALID");
  assert.throws(() => validateLocalBuildManifest(manifest, { packageVersion: "0.2.0", nextBuildId: buildId }), (error) => error.code === "LOCAL_BUILD_IDENTITY_MISMATCH");
  assert.throws(() => validateLocalBuildManifest(manifest, { packageVersion: "0.1.0", nextBuildId: "b".repeat(36) }), (error) => error instanceof LocalRunnerContractError);
  assert.throws(() => validateLocalBuildManifest({ ...manifest, port: 4000 }, { packageVersion: "0.1.0", nextBuildId: buildId }), (error) => error.code === "LOCAL_BUILD_IDENTITY_MISMATCH");
  assert.throws(() => validateLocalBuildManifest({ ...manifest, built_at_utc: "2026-10-17T12:34:56Z" }, { packageVersion: "0.1.0", nextBuildId: buildId }), (error) => error.code === "LOCAL_BUILD_IDENTITY_MISMATCH");
});

test("new runner locks require a fixed command, bounded port, PID, UUID, and exact schema", () => {
  const lock = {
    schema_version: "qo.local-runner-lock.v1",
    identity: "76c8f9b7-1cfb-49c9-a07c-c6bdc0d8e849",
    pid: 32948,
    command: "serve",
    started_at_utc: "2026-10-17T12:34:56.000Z",
    port: 3003,
  };
  assert.deepEqual(validateLocalRunnerLock(lock), lock);
  assert.equal(validateLocalRunnerLock({ ...lock, command: "build", port: 0 }).command, "build");
  assert.throws(() => validateLocalRunnerLock({ ...lock, extra: "not allowed" }), (error) => error.code === "LOCAL_RUNNER_LOCK_INVALID");
  assert.throws(() => validateLocalRunnerLock({ ...lock, command: "serve", port: 0 }), (error) => error.code === "LOCAL_RUNNER_LOCK_INVALID");
  assert.throws(() => validateLocalRunnerLock({ ...lock, pid: 0 }), (error) => error.code === "LOCAL_RUNNER_LOCK_INVALID");
});

test("readiness accepts only an identity response from the spawned process", () => {
  const development = {
    status: "UNKNOWN",
    version: "0.1.0",
    reason_code: "RUNNER_BUILD_ID_MISSING",
    process_id: 17300,
  };
  assert.equal(matchesDevelopmentRunnerIdentity(development, { processId: 17300, packageVersion: "0.1.0" }), true);
  assert.equal(matchesDevelopmentRunnerIdentity({ ...development, process_id: 99999 }, { processId: 17300, packageVersion: "0.1.0" }), false);
  assert.equal(matchesDevelopmentRunnerIdentity({ ...development, unexpected: true }, { processId: 17300, packageVersion: "0.1.0" }), false);
  assert.equal(matchesDevelopmentRunnerIdentity({ ...development, reason_code: "BUILD_MANIFEST_UNAVAILABLE" }, { processId: 17300, packageVersion: "0.1.0" }), false);

  const production = { ...development, status: "VERIFIED", build_id: buildId, port: 3003 };
  assert.equal(matchesProductionRunnerIdentity(production, { processId: 17300, packageVersion: "0.1.0", buildId, port: 3003 }), true);
  assert.equal(matchesProductionRunnerIdentity({ ...production, process_id: 99999 }, { processId: 17300, packageVersion: "0.1.0", buildId, port: 3003 }), false);
  assert.equal(matchesProductionRunnerIdentity({ ...production, build_id: "wrong" }, { processId: 17300, packageVersion: "0.1.0", buildId, port: 3003 }), false);
});

test("loopback port reservation detects conflicts without taking over the listener", async (t) => {
  let reservation;
  let selectedPort;
  for (let port = 3900; port <= 3999; port += 1) {
    try {
      reservation = await reserveLoopbackPort(port);
      selectedPort = port;
      break;
    } catch (error) {
      if (error.code !== "LOCAL_PORT_OCCUPIED") throw error;
    }
  }
  if (!reservation || selectedPort === undefined) return t.skip("No free loopback port was available in the supported test range.");
  t.after(async () => reservation?.close());
  await assert.rejects(reserveLoopbackPort(selectedPort), (error) => error.code === "LOCAL_PORT_OCCUPIED");
  await reservation.close();
  reservation = null;
  const reused = await reserveLoopbackPort(selectedPort);
  await reused.close();
  await assert.rejects(reserveLoopbackPort(4000), (error) => error.code === "LOCAL_PORT_INVALID");
});
