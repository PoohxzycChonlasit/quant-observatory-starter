import { randomUUID } from "node:crypto";
import { open, readFile, lstat, realpath, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import {
  LocalRunnerContractError,
  ensureFixedDirectory,
  matchesDevelopmentRunnerIdentity,
  matchesProductionRunnerIdentity,
  reserveLoopbackPort,
  validateLocalBuildManifest,
  validateLocalRunnerLock,
} from "./qo-local-contract.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const RUNTIME_DIR = join(ROOT, ".qo-runtime");
const LOCK_PATH = join(RUNTIME_DIR, "active-runner.json");
const EVENT_LOG_PATH = join(RUNTIME_DIR, "runner-events.jsonl");
const MAX_EVENT_LOG_BYTES = 256 * 1024;
const DIST_DIR = join(ROOT, ".next-qo-full-web");
const DEV_DIST_DIR = join(ROOT, ".next-qo-dev");
const MANIFEST_PATH = join(DIST_DIR, "qo-build-manifest.json");
const NEXT_BUILD_ID_PATH = join(DIST_DIR, "BUILD_ID");
const NEXT_CLI = join(ROOT, "node_modules", "next", "dist", "bin", "next");
const PACKAGE = JSON.parse(await readFile(join(ROOT, "package.json"), "utf8"));
let preserveLock = false;

function parsePort(args) {
  const matches = args.flatMap((value, index) => value === "--port" ? [index] : []);
  if (matches.length > 1) throw new Error("Provide --port at most once.");
  if (matches.length === 0) return 3003;
  const port = Number(args[matches[0] + 1]);
  if (!Number.isInteger(port) || port < 3000 || port > 3999) throw new Error("Choose a port from 3000 through 3999.");
  return port;
}

async function captureSourceState() {
  const head = await runCapture("git", ["rev-parse", "HEAD"]);
  const status = await runCapture("git", ["status", "--porcelain"]);
  if (!/^[0-9a-f]{40,64}$/i.test(head.trim())) throw new Error("Could not verify the local source HEAD.");
  return { source_head: head.trim(), dirty_at_build: status.trim().length > 0 };
}

function runCapture(command, args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => { stdout += chunk; });
    child.stderr.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });
    child.once("error", reject);
    child.once("close", (code) => code === 0 ? resolvePromise(stdout) : reject(new Error(stderr.trim() || `${command} exited ${code}`)));
  });
}

async function reservePort(port) {
  try {
    return await reserveLoopbackPort(port);
  } catch (error) {
    if (error instanceof LocalRunnerContractError && error.code === "LOCAL_PORT_OCCUPIED") {
      throw new Error(`127.0.0.1:${port} is already occupied. The existing process was left untouched.`);
    }
    throw error;
  }
}

async function portState(port) {
  try {
    const reservation = await reservePort(port);
    await reservation.close();
    return "FREE";
  } catch (error) {
    return error instanceof Error && error.message.includes("already occupied") ? "OCCUPIED" : "UNKNOWN";
  }
}

function errorCode(error) {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string" && /^[A-Z0-9_]+$/.test(error.code)) return error.code;
  return error instanceof LocalRunnerContractError ? error.code : "LOCAL_RUNNER_FAILED";
}

async function appendOperationEvent(event, command, port, resultCode) {
  let temporary = null;
  let handle;
  try {
    await ensureFixedDirectory(ROOT, RUNTIME_DIR, { create: true });
    let prior = Buffer.alloc(0);
    try {
      const info = await lstat(EVENT_LOG_PATH);
      if (info.isSymbolicLink() || !info.isFile() || !samePath(await realpath(EVENT_LOG_PATH), EVENT_LOG_PATH) || info.size > MAX_EVENT_LOG_BYTES) {
        throw new Error("LOCAL_RUNNER_LOG_UNSAFE");
      }
      prior = await readFile(EVENT_LOG_PATH);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    const record = Buffer.from(`${JSON.stringify({ timestamp_utc: new Date().toISOString(), event, command, port, result_code: resultCode })}\n`, "utf8");
    if (record.length > MAX_EVENT_LOG_BYTES) throw new Error("LOCAL_RUNNER_LOG_RECORD_TOO_LARGE");
    let combined = Buffer.concat([prior, record]);
    if (combined.length > MAX_EVENT_LOG_BYTES) {
      const text = combined.toString("utf8");
      const lines = text.split("\n");
      let kept = "";
      for (let index = lines.length - 1; index >= 0; index -= 1) {
        const next = `${lines[index]}\n`;
        if (Buffer.byteLength(kept, "utf8") + Buffer.byteLength(next, "utf8") > MAX_EVENT_LOG_BYTES) break;
        kept = next + kept;
      }
      combined = Buffer.from(kept, "utf8");
    }
    temporary = join(RUNTIME_DIR, `.runner-events.${randomUUID()}.tmp`);
    handle = await open(temporary, "wx", 0o600);
    await handle.writeFile(combined);
    await handle.sync();
    await handle.close();
    handle = undefined;
    await rename(temporary, EVENT_LOG_PATH);
    temporary = null;
  } catch {
    process.stderr.write("Warning: local runner event log could not be updated.\n");
  } finally {
    await handle?.close().catch(() => {});
    if (temporary) await unlink(temporary).catch(() => {});
  }
}

async function acquireLock(command, port) {
  await ensureFixedDirectory(ROOT, RUNTIME_DIR, { create: true });
  const identity = randomUUID();
  const lock = {
    schema_version: "qo.local-runner-lock.v1",
    identity,
    pid: process.pid,
    command,
    started_at_utc: new Date().toISOString(),
    port,
  };
  validateLocalRunnerLock(lock);
  let handle;
  let created = false;
  try {
    handle = await open(LOCK_PATH, "wx", 0o600);
    created = true;
    await handle.writeFile(JSON.stringify(lock, null, 2), "utf8");
    await handle.sync();
  } catch (error) {
    await handle?.close().catch(() => {});
    if (created) {
      try {
        const current = JSON.parse(await readFile(LOCK_PATH, "utf8"));
        if (current.identity === identity) await unlink(LOCK_PATH);
      } catch {}
    }
    if (error?.code === "EEXIST") throw new Error("A local runner lock already exists. Inspect `npm run qo:status` and recover only after the recorded process is absent and its port is free.");
    throw error;
  }
  await handle.close();
  return async () => {
    try {
      await ensureFixedDirectory(ROOT, RUNTIME_DIR);
      const currentBytes = await readStableFile(LOCK_PATH, 8192, "LOCAL_RUNNER_LOCK_INVALID");
      const current = validateLocalRunnerLock(JSON.parse(currentBytes.toString("utf8")));
      if (current.identity !== identity) return false;
      const latestBytes = await readStableFile(LOCK_PATH, 8192, "LOCAL_RUNNER_LOCK_INVALID");
      if (!latestBytes.equals(currentBytes)) return false;
      await ensureFixedDirectory(ROOT, RUNTIME_DIR);
      await unlink(LOCK_PATH);
      return true;
    } catch {}
    return false;
  };
}

function startNext(args, environment) {
  const child = spawn(process.execPath, [NEXT_CLI, ...args], {
    cwd: ROOT,
    env: { ...process.env, ...environment, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: "inherit",
    windowsHide: false,
  });
  let resolveClosed;
  const closed = new Promise((resolvePromise) => { resolveClosed = resolvePromise; });
  const started = new Promise((resolvePromise, reject) => {
    child.once("spawn", resolvePromise);
    child.once("error", reject);
  });
  const forwardInterrupt = () => { if (child.exitCode === null) child.kill("SIGINT"); };
  process.once("SIGINT", forwardInterrupt);
  process.once("SIGTERM", forwardInterrupt);
  child.once("close", (code, signal) => {
    process.removeListener("SIGINT", forwardInterrupt);
    process.removeListener("SIGTERM", forwardInterrupt);
    resolveClosed(code ?? (signal === "SIGINT" ? 130 : 1));
  });
  return { child, started, closed };
}

async function waitForReadiness(session, port, expectedBuildId = null) {
  const deadline = Date.now() + 30_000;
  const url = `http://127.0.0.1:${port}/api/build-identity`;
  while (Date.now() < deadline) {
    if (session.child.exitCode !== null || session.child.signalCode !== null) {
      const code = await session.closed;
      throw new Error(`Local server exited with code ${code} before readiness.`);
    }
    try {
      const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(1500) });
      if (response.ok) {
        const body = await response.json();
        if (expectedBuildId === null
          ? matchesDevelopmentRunnerIdentity(body, { processId: session.child.pid, packageVersion: PACKAGE.version })
          : matchesProductionRunnerIdentity(body, { processId: session.child.pid, packageVersion: PACKAGE.version, buildId: expectedBuildId, port })) return;
      }
    } catch {}
    await delay(250);
  }
  const timeout = new Error(expectedBuildId === null
    ? "Local server readiness timed out after 30 seconds."
    : "Local server did not return a verified matching build identity within 30 seconds.");
  timeout.code = "LOCAL_READINESS_TIMEOUT";
  throw timeout;
}

async function stopOwnedChild(session) {
  if (session.child.exitCode !== null || session.child.signalCode !== null) return true;
  try {
    session.child.kill("SIGINT");
  } catch {
    if (session.child.exitCode !== null || session.child.signalCode !== null) return true;
    return false;
  }
  const result = await Promise.race([session.closed.then(() => true), delay(10_000).then(() => false)]);
  return result;
}

async function runForegroundNext(args, environment, { port, expectedBuildId = null, readyText }) {
  const session = startNext(args, environment);
  try {
    await session.started;
    await waitForReadiness(session, port, expectedBuildId);
    process.stdout.write(`${readyText}\n`);
    return await session.closed;
  } catch (error) {
    let stopped = false;
    try {
      stopped = await stopOwnedChild(session);
    } catch {}
    if (!stopped) {
      preserveLock = true;
      throw new Error(`${error instanceof Error ? error.message : "LOCAL_SERVER_START_FAILED"} The owned child could not be confirmed stopped; its lock was retained. Inspect the exact PID and port before recovery.`);
    }
    throw error;
  }
}

async function runBuild(args, environment) {
  const session = startNext(args, environment);
  await session.started;
  return session.closed;
}

async function readStableFile(path, maximumBytes, failureCode) {
  const before = await lstat(path);
  if (before.isSymbolicLink() || !before.isFile() || before.size > maximumBytes
    || !samePath(await realpath(path), path)) throw new LocalRunnerContractError(failureCode);
  const bytes = await readFile(path);
  const after = await lstat(path);
  if (before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ctimeMs !== after.ctimeMs
    || before.ino !== after.ino || bytes.length !== after.size) throw new LocalRunnerContractError(failureCode);
  return bytes;
}

async function writeBuildManifest(buildId, source, port) {
  if (!await ensureFixedDirectory(ROOT, DIST_DIR)) throw new LocalRunnerContractError("LOCAL_BUILD_MANIFEST_INVALID");
  const manifest = {
    schema_version: "qo.local-build.v1",
    build_id: buildId,
    version: PACKAGE.version,
    source_head: source.source_head,
    dirty_at_build: source.dirty_at_build,
    built_at_utc: new Date().toISOString(),
    port,
  };
  await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2), { encoding: "utf8", flag: "wx" });
  return manifest;
}

async function readBuildManifest() {
  if (!await ensureFixedDirectory(ROOT, DIST_DIR)) throw new LocalRunnerContractError("LOCAL_BUILD_MANIFEST_INVALID");
  let manifest;
  try {
    manifest = JSON.parse((await readStableFile(MANIFEST_PATH, 8192, "LOCAL_BUILD_MANIFEST_INVALID")).toString("utf8"));
  } catch (error) {
    if (error instanceof LocalRunnerContractError) throw error;
    throw new LocalRunnerContractError("LOCAL_BUILD_MANIFEST_INVALID");
  }
  const buildIdBytes = await readStableFile(NEXT_BUILD_ID_PATH, 128, "LOCAL_NEXT_BUILD_ID_INVALID");
  const nextBuildId = buildIdBytes.toString("utf8").trim();
  try {
    return validateLocalBuildManifest(manifest, { packageVersion: PACKAGE.version, nextBuildId });
  } catch (error) {
    if (error instanceof LocalRunnerContractError) throw error;
    throw new LocalRunnerContractError("LOCAL_BUILD_IDENTITY_MISMATCH");
  }
}

function observePid(pid) {
  try {
    process.kill(pid, 0);
    return "PRESENT_UNVERIFIED";
  } catch (error) {
    if (error?.code === "ESRCH") return "ABSENT";
    return "UNKNOWN";
  }
}

async function findProcessesUsingLocalNext() {
  if (process.platform !== "win32") throw new Error("Automatic stale-lock recovery is supported only on Windows; no lock was removed.");
  const escapedNextCli = NEXT_CLI.replace(/'/g, "''");
  const script = `$ErrorActionPreference = 'Stop'; $nextCli = '${escapedNextCli}'; $items = @(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.Name -ieq 'node.exe' -and $_.CommandLine -and $_.CommandLine.IndexOf($nextCli, [StringComparison]::OrdinalIgnoreCase) -ge 0 } | Select-Object ProcessId, ParentProcessId); ConvertTo-Json -InputObject $items -Compress`;
  const output = await runCapture("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script]);
  let processes;
  try {
    processes = JSON.parse(output || "[]");
  } catch {
    throw new Error("Could not verify local Next.js process ownership; no lock was removed.");
  }
  if (processes === null) return [];
  return Array.isArray(processes) ? processes : [processes];
}

async function assertBuildOutputUnused() {
  await ensureFixedDirectory(ROOT, DIST_DIR);
  const processes = await findProcessesUsingLocalNext();
  if (processes.length > 0) {
    throw new Error("A Node process still references this repository's fixed Next.js CLI; the production output was left untouched.");
  }
}

function parseLegacyLock(value) {
  const keys = ["identity", "pid", "command", "started_at_utc"];
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) return null;
  if (typeof value.identity !== "string" || !/^[0-9a-f-]{36}$/i.test(value.identity)
    || !Number.isInteger(value.pid) || value.pid <= 0
    || !["dev", "build", "start", "serve"].includes(value.command)
    || typeof value.started_at_utc !== "string") return null;
  return value;
}

async function readRunnerStatus(requestedPort) {
  let lock = null;
  let lockStatus = "ABSENT";
  try {
    const runtimeExists = await ensureFixedDirectory(ROOT, RUNTIME_DIR);
    if (!runtimeExists) throw Object.assign(new Error("No runtime directory"), { code: "ENOENT" });
    const raw = (await readStableFile(LOCK_PATH, 8192, "LOCAL_RUNNER_LOCK_INVALID")).toString("utf8");
    try {
      lock = validateLocalRunnerLock(JSON.parse(raw));
      lockStatus = "VALID";
    } catch {
      lock = parseLegacyLock(JSON.parse(raw));
      lockStatus = lock ? "LEGACY_PRESENT" : "INVALID";
    }
  } catch (error) {
    if (error?.code !== "ENOENT") lockStatus = "UNREADABLE";
  }
  const pidStatus = lock ? observePid(lock.pid) : null;
  const output = {
    runner_lock: lockStatus,
    identity: lock?.identity ?? null,
    pid: lock?.pid ?? null,
    process_status: pidStatus,
    command: lock?.command ?? null,
    lock_port: Number.isInteger(lock?.port) ? lock.port : null,
    lock_port_status: Number.isInteger(lock?.port) && lock.port > 0 ? await portState(lock.port) : null,
    requested_port: requestedPort,
    requested_port_status: await portState(requestedPort),
    output: ".next-qo-full-web",
  };
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
  process.stdout.write("PID presence does not verify process identity. Inspect with Get-CimInstance Win32_Process and netstat before taking owner recovery action.\n");
}

async function recoverStaleLock() {
  let raw;
  let lock;
  try {
    await ensureFixedDirectory(ROOT, RUNTIME_DIR);
    raw = (await readStableFile(LOCK_PATH, 8192, "LOCAL_RUNNER_LOCK_INVALID")).toString("utf8");
    lock = validateLocalRunnerLock(JSON.parse(raw));
  } catch (error) {
    if (error?.code === "ENOENT") throw new Error("No new-schema runner lock exists to recover. Legacy or malformed locks require manual process and listener inspection.");
    if (error instanceof LocalRunnerContractError) throw new Error("The lock is legacy or invalid and cannot be recovered automatically. Inspect its PID and listener, then act only on the exact fixed lock path.");
    throw new Error("The runner lock could not be read safely.");
  }
  if (observePid(lock.pid) !== "ABSENT") throw new Error(`PID ${lock.pid} is present or unverifiable; no lock was removed.`);
  const nextProcesses = await findProcessesUsingLocalNext();
  if (nextProcesses.length > 0) throw new Error("A process still references this repository's fixed Next.js CLI; no lock was removed.");
  if (lock.port > 0 && await portState(lock.port) !== "FREE") throw new Error(`Port ${lock.port} is occupied or unverifiable; no lock was removed.`);

  await ensureFixedDirectory(ROOT, RUNTIME_DIR);
  const before = await lstat(LOCK_PATH);
  if (before.isSymbolicLink() || !before.isFile() || !samePath(await realpath(LOCK_PATH), LOCK_PATH)) {
    throw new Error("The fixed runner lock path is unsafe; no lock was removed.");
  }
  const current = (await readStableFile(LOCK_PATH, 8192, "LOCAL_RUNNER_LOCK_INVALID")).toString("utf8");
  const after = await lstat(LOCK_PATH);
  if (current !== raw || before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ino !== after.ino) {
    throw new Error("The runner lock changed during recovery; no lock was removed.");
  }
  const latest = validateLocalRunnerLock(JSON.parse(current));
  if (latest.identity !== lock.identity || observePid(latest.pid) !== "ABSENT"
    || (latest.port > 0 && await portState(latest.port) !== "FREE")) {
    throw new Error("Runner identity or port state changed during recovery; no lock was removed.");
  }
  if ((await findProcessesUsingLocalNext()).length > 0) throw new Error("A Next.js process appeared during recovery; no lock was removed.");
  await ensureFixedDirectory(ROOT, RUNTIME_DIR);
  await unlink(LOCK_PATH);
  await appendOperationEvent("stale_lock_recovered", lock.command, lock.port, "RECOVERED");
  process.stdout.write(`Removed stale runner lock ${lock.identity}; PID ${lock.pid} is absent and recorded port ${lock.port || "none"} is free. No process was terminated.\n`);
}

const [mode, ...args] = process.argv.slice(2);
if (!["dev", "build", "start", "serve", "status", "recover-lock"].includes(mode)) {
  process.stderr.write("Usage: npm run dev | build | start | qo:serve [-- --port 3000-3999]\n       npm run qo:status [-- --port 3000-3999]\n       npm run qo:recover-lock\n");
  process.exitCode = 2;
} else if (mode === "status") {
  try {
    await readRunnerStatus(parsePort(args));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : "LOCAL_RUNNER_STATUS_FAILED"}\n`);
    process.exitCode = 1;
  }
} else if (mode === "recover-lock") {
  try {
    await recoverStaleLock();
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : "LOCAL_RUNNER_RECOVERY_FAILED"}\n`);
    process.exitCode = 1;
  }
} else {
  let releaseLock;
  let acquiredLock = false;
  let commandPort = 0;
  let outcome = "UNKNOWN";
  try {
    commandPort = mode === "build" ? 0 : parsePort(args);
    releaseLock = await acquireLock(mode, commandPort);
    acquiredLock = true;
    await appendOperationEvent("runner_start", mode, commandPort, "STARTED");
    if (mode === "dev") {
      await ensureFixedDirectory(ROOT, DEV_DIST_DIR);
      const reservation = await reservePort(commandPort);
      await reservation.close();
      process.exitCode = await runForegroundNext(["dev", "--hostname", "127.0.0.1", "--port", String(commandPort)], {}, {
        port: commandPort,
        readyText: `READY: development server at http://127.0.0.1:${commandPort}. Build identity may be UNKNOWN in development. Press Ctrl+C here to stop.`,
      });
    } else if (mode === "start") {
      await assertBuildOutputUnused();
      const manifest = await readBuildManifest();
      const reservation = await reservePort(commandPort);
      await reservation.close();
      process.exitCode = await runForegroundNext(["start", "--hostname", "127.0.0.1", "--port", String(commandPort)], {
        QO_BUILD_ID: manifest.build_id,
        QO_LAUNCH_PORT: String(commandPort),
      }, {
        port: commandPort,
        expectedBuildId: manifest.build_id,
        readyText: `READY: verified build ${manifest.build_id} at http://127.0.0.1:${commandPort}. Press Ctrl+C here to stop.`,
      });
    } else {
      const buildId = randomUUID();
      const source = await captureSourceState();
      await assertBuildOutputUnused();
      let reservation = mode === "serve" ? await reservePort(commandPort) : null;
      process.stdout.write(`Building isolated local output from ${source.source_head}${source.dirty_at_build ? " (worktree dirty)" : ""}.\n`);
      let buildCode;
      try {
        buildCode = await runBuild(["build"], { QO_BUILD_ID: buildId });
        if (buildCode === 0) {
          const manifest = await writeBuildManifest(buildId, source, mode === "serve" ? commandPort : 0);
          process.stdout.write(`BUILD_VERIFIED: ${manifest.build_id} · source ${manifest.source_head} · dirty=${manifest.dirty_at_build}.\n`);
          await reservation?.close();
          reservation = null;
          if (mode === "serve") {
            process.exitCode = await runForegroundNext(["start", "--hostname", "127.0.0.1", "--port", String(commandPort)], {
              QO_BUILD_ID: manifest.build_id,
              QO_LAUNCH_PORT: String(commandPort),
            }, {
              port: commandPort,
              expectedBuildId: manifest.build_id,
              readyText: `READY: verified build ${manifest.build_id} at http://127.0.0.1:${commandPort}. Press Ctrl+C here to stop.`,
            });
          }
        }
      } finally {
        await reservation?.close();
      }
      if (buildCode !== 0) {
        process.exitCode = buildCode;
      }
    }
    outcome = process.exitCode === 0 || process.exitCode === undefined ? "SUCCESS" : `EXIT_${process.exitCode}`;
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : "Local runner failed."}\n`);
    outcome = errorCode(error);
    process.exitCode = 1;
  } finally {
    if (acquiredLock) {
      await appendOperationEvent(preserveLock ? "runner_lock_retained" : "runner_exit", mode, commandPort, outcome);
      if (!preserveLock) {
        const released = await releaseLock?.();
        if (!released) process.stderr.write("Warning: runner exited without verifying ownership of the lock file; inspect it before recovery.\n");
      }
    }
  }
}

/** @param {string} left @param {string} right */
function samePath(left, right) {
  return left.replace(/\\/g, "/").replace(/\/+$/, "").toLocaleLowerCase("en-US")
    === right.replace(/\\/g, "/").replace(/\/+$/, "").toLocaleLowerCase("en-US");
}
