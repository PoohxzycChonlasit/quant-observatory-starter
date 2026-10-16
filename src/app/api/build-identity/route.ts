import { lstat, readFile, realpath } from "node:fs/promises";
import { resolve } from "node:path";
import packageMetadata from "../../../../package.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};
const manifestPath = resolve(process.cwd(), ".next-qo-full-web", "qo-build-manifest.json");
const nextBuildIdPath = resolve(process.cwd(), ".next-qo-full-web", "BUILD_ID");
const manifestKeys = ["schema_version", "build_id", "version", "source_head", "dirty_at_build", "built_at_utc", "port"];
const buildIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function unknown(reasonCode: string) {
  return Response.json({ status: "UNKNOWN", version: packageMetadata.version, reason_code: reasonCode, process_id: process.pid }, { headers });
}

function exactKeys(value: Record<string, unknown>) {
  const actual = Object.keys(value).sort();
  const expected = [...manifestKeys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

export async function GET() {
  const runtimeBuildId = process.env.QO_BUILD_ID;
  if (!runtimeBuildId || !buildIdPattern.test(runtimeBuildId)) return unknown("RUNNER_BUILD_ID_MISSING");
  const runtimePort = Number(process.env.QO_LAUNCH_PORT);
  if (!Number.isInteger(runtimePort) || runtimePort < 3000 || runtimePort > 3999) return unknown("RUNNER_PORT_MISSING");

  try {
    const beforePath = await lstat(manifestPath);
    const canonicalPath = await realpath(manifestPath);
    if (!beforePath.isFile() || beforePath.isSymbolicLink() || canonicalPath.toLocaleLowerCase("en-US") !== manifestPath.toLocaleLowerCase("en-US") || beforePath.size > 8192) {
      return unknown("BUILD_MANIFEST_UNSAFE");
    }
    const raw = await readFile(manifestPath);
    const afterPath = await lstat(manifestPath);
    if (!afterPath.isFile() || afterPath.isSymbolicLink() || beforePath.size !== afterPath.size
      || beforePath.mtimeMs !== afterPath.mtimeMs || raw.length !== afterPath.size) {
      return unknown("BUILD_MANIFEST_CHANGED");
    }
    const manifest: unknown = JSON.parse(raw.toString("utf8"));
    if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) return unknown("BUILD_MANIFEST_INVALID");
    const manifestRecord = manifest as Record<string, unknown>;
    if (!exactKeys(manifestRecord)) return unknown("BUILD_MANIFEST_INVALID");
    if (manifestRecord.schema_version !== "qo.local-build.v1"
      || manifestRecord.build_id !== runtimeBuildId
      || typeof manifestRecord.build_id !== "string" || !buildIdPattern.test(manifestRecord.build_id)
      || manifestRecord.version !== packageMetadata.version
      || typeof manifestRecord.source_head !== "string" || !/^[0-9a-f]{40,64}$/i.test(manifestRecord.source_head)
      || typeof manifestRecord.dirty_at_build !== "boolean"
      || typeof manifestRecord.built_at_utc !== "string"
      || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(manifestRecord.built_at_utc)
      || new Date(manifestRecord.built_at_utc).toISOString() !== manifestRecord.built_at_utc
      || typeof manifestRecord.port !== "number" || !Number.isInteger(manifestRecord.port)
      || !(manifestRecord.port === 0 || (manifestRecord.port >= 3000 && manifestRecord.port <= 3999))) {
      return unknown("BUILD_IDENTITY_MISMATCH");
    }
    const nextBuildIdInfo = await lstat(nextBuildIdPath);
    const nextBuildIdCanonical = await realpath(nextBuildIdPath);
    if (!nextBuildIdInfo.isFile() || nextBuildIdInfo.isSymbolicLink()
      || nextBuildIdCanonical.toLocaleLowerCase("en-US") !== nextBuildIdPath.toLocaleLowerCase("en-US")
      || nextBuildIdInfo.size > 128) {
      return unknown("NEXT_BUILD_ID_UNSAFE");
    }
    const nextBuildId = (await readFile(nextBuildIdPath, "utf8")).trim();
    if (nextBuildId !== runtimeBuildId || nextBuildId !== manifestRecord.build_id) return unknown("NEXT_BUILD_ID_MISMATCH");
    return Response.json({
      status: "VERIFIED",
      version: manifestRecord.version,
      build_id: manifestRecord.build_id,
      source_head: manifestRecord.source_head,
      dirty_at_build: manifestRecord.dirty_at_build,
      built_at_utc: manifestRecord.built_at_utc,
      port: runtimePort,
      process_id: process.pid,
    }, { headers });
  } catch {
    return unknown("BUILD_MANIFEST_UNAVAILABLE");
  }
}
