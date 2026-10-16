import { randomUUID } from "node:crypto";
import { mkdir, open, readFile, realpath, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { dirname, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const RUNTIME_DIR = join(ROOT, ".qo-runtime");
const LOCK_PATH = join(RUNTIME_DIR, "active-runner.json");
const DIST_DIR = join(ROOT, ".next-qo-full-web");
const MANIFEST_PATH = join(DIST_DIR, "qo-build-manifest.json");
const NEXT_CLI = join(ROOT, "node_modules", "next", "dist", "bin", "next");
const PACKAGE = JSON.parse(await readFile(join(ROOT, "package.json"), "utf8"));

function parsePort(args) {
  const index = args.indexOf("--port");
  if (index === -1) return 3003;
  const port = Number(args[index + 1]);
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

async function assertPortFree(port) {
  const server = createServer();
  await new Promise((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen({ host: "127.0.0.1", port, exclusive: true }, resolvePromise);
  }).catch((error) => {
    if (error?.code === "EADDRINUSE") throw new Error(`127.0.0.1:${port} is already occupied. The existing process was left untouched.`);
    throw error;
  });
  await new Promise((resolvePromise, reject) => server.close((error) => error ? reject(error) : resolvePromise()));
}

async function acquireLock(command) {
  await mkdir(RUNTIME_DIR, { recursive: true });
  const identity = randomUUID();
  let handle;
  try {
    handle = await open(LOCK_PATH, "wx");
    await handle.writeFile(JSON.stringify({ identity, pid: process.pid, command, started_at_utc: new Date().toISOString() }, null, 2), "utf8");
  } catch (error) {
    await handle?.close().catch(() => {});
    if (error?.code === "EEXIST") {
      let current = "owner details unavailable";
      try { current = await readFile(LOCK_PATH, "utf8"); } catch {}
      throw new Error(`Another local run owns the isolated Next.js workspace; refusing to continue. Lock: ${current}`);
    }
    throw error;
  }
  await handle.close();
  return async () => {
    try {
      const current = JSON.parse(await readFile(LOCK_PATH, "utf8"));
      if (current.identity === identity) await (await import("node:fs/promises")).unlink(LOCK_PATH);
    } catch {}
  };
}

function runNext(args, environment) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [NEXT_CLI, ...args], {
      cwd: ROOT,
      env: { ...process.env, ...environment, NEXT_TELEMETRY_DISABLED: "1" },
      stdio: "inherit",
      windowsHide: false,
    });
    child.once("error", reject);
    child.once("close", (code, signal) => resolvePromise(code ?? (signal === "SIGINT" ? 130 : 1)));
    const forwardInterrupt = () => { if (child.exitCode === null) child.kill("SIGINT"); };
    process.once("SIGINT", forwardInterrupt);
    process.once("SIGTERM", forwardInterrupt);
    child.once("close", () => {
      process.removeListener("SIGINT", forwardInterrupt);
      process.removeListener("SIGTERM", forwardInterrupt);
    });
  });
}

async function writeBuildManifest(buildId, source, port) {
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
  const manifestPath = await realpath(MANIFEST_PATH);
  if (manifestPath !== MANIFEST_PATH) throw new Error("The local build manifest path is not canonical.");
  const fileInfo = await stat(manifestPath);
  if (!fileInfo.isFile() || fileInfo.size > 8192) throw new Error("The local build manifest is invalid.");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  if (manifest.schema_version !== "qo.local-build.v1" || typeof manifest.build_id !== "string" || typeof manifest.source_head !== "string") {
    throw new Error("The local build manifest is invalid.");
  }
  return manifest;
}

const [mode, ...args] = process.argv.slice(2);
if (!["dev", "build", "start", "serve"].includes(mode)) {
  process.stderr.write("Usage: npm run dev | build | start | qo:serve [-- --port 3000-3999]\n");
  process.exitCode = 2;
} else {
  let releaseLock;
  try {
    const port = parsePort(args);
    releaseLock = await acquireLock(mode);
    if (mode === "dev") {
      await assertPortFree(port);
      process.exitCode = await runNext(["dev", "--hostname", "127.0.0.1", "--port", String(port)], {});
    } else if (mode === "start") {
      const manifest = await readBuildManifest();
      await assertPortFree(port);
      process.stdout.write(`Serving local build ${manifest.build_id} at http://127.0.0.1:${port}. Press Ctrl+C to stop.\n`);
      process.exitCode = await runNext(["start", "--hostname", "127.0.0.1", "--port", String(port)], { QO_BUILD_ID: manifest.build_id, QO_LAUNCH_PORT: String(port) });
    } else {
      const buildId = randomUUID();
      const source = await captureSourceState();
      process.stdout.write(`Building isolated local output from ${source.source_head}${source.dirty_at_build ? " (worktree dirty)" : ""}.\n`);
      const buildCode = await runNext(["build"], { QO_BUILD_ID: buildId });
      if (buildCode !== 0) {
        process.exitCode = buildCode;
      } else {
        await writeBuildManifest(buildId, source, mode === "serve" ? port : 0);
        if (mode === "serve") {
          await assertPortFree(port);
          process.stdout.write(`Serving build ${buildId} at http://127.0.0.1:${port}. Press Ctrl+C to stop.\n`);
          process.exitCode = await runNext(["start", "--hostname", "127.0.0.1", "--port", String(port)], { QO_BUILD_ID: buildId, QO_LAUNCH_PORT: String(port) });
        }
      }
    }
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : "Local runner failed."}\n`);
    process.exitCode = 1;
  } finally {
    await releaseLock?.();
  }
}
