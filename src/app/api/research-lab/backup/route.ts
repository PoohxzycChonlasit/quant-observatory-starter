import {
  createResearchLabBackup,
  RESEARCH_LAB_STORE_LIMITS,
  ResearchLabStoreError,
  restoreResearchLabBackup,
} from "@/lib/research-lab-store.js";
import {
  isAuthorizedResearchLabOrigin,
  readBoundedResearchLabJson,
  ResearchLabHttpError,
} from "@/lib/research-lab-http.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

function jsonError(code: string, status: number, details: Record<string, unknown> = {}) {
  return Response.json({ error: { code, ...details } }, { status, headers });
}

export async function GET() {
  try {
    const backup = await createResearchLabBackup();
    return new Response(JSON.stringify(backup), {
      headers: {
        ...headers,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": "attachment; filename=quant-observatory-research-lab-backup.json",
      },
    });
  } catch (error) {
    const code = error instanceof ResearchLabStoreError ? error.code : "RESEARCH_LAB_BACKUP_EXPORT_FAILED";
    return jsonError(code, 503);
  }
}

export async function POST(request: Request) {
  if (!isAuthorizedResearchLabOrigin(request)) return jsonError("RESEARCH_LAB_ORIGIN_BLOCKED", 403);
  let backup: unknown;
  try {
    backup = await readBoundedResearchLabJson(request, RESEARCH_LAB_STORE_LIMITS.maxBackupRequestBytes);
  } catch (error) {
    if (error instanceof ResearchLabHttpError) return jsonError(error.code, error.status);
    return jsonError("RESEARCH_LAB_BACKUP_REQUEST_INVALID", 400);
  }

  try {
    const restored = await restoreResearchLabBackup(backup);
    return Response.json({ status: "available", restore: restored }, { headers });
  } catch (error) {
    if (!(error instanceof ResearchLabStoreError)) return jsonError("RESEARCH_LAB_BACKUP_RESTORE_FAILED", 503);
    if (error.code === "RESEARCH_LAB_BACKUP_ID_CONFLICT" || error.code === "RESEARCH_LAB_STORE_FULL") {
      return jsonError(error.code, 409);
    }
    if (error.code === "RESEARCH_LAB_BACKUP_INVALID") return jsonError(error.code, 400);
    if (error.code === "RESEARCH_LAB_BACKUP_RESTORE_PARTIAL") {
      return jsonError(error.code, 503, error.details);
    }
    return jsonError(error.code, 503);
  }
}
