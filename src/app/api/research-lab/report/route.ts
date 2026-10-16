import { serializeResearchRunReportMarkdown } from "@/lib/research-lab-model.js";
import { readResearchRun, ResearchLabStoreError } from "@/lib/research-lab-store.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};
const MAX_REPORT_BYTES = 8 * 1024 * 1024;

function jsonError(code: string, status: number) {
  return Response.json({ error: { code } }, { status, headers: responseHeaders });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const runIds = url.searchParams.getAll("run_id");
  if (runIds.length !== 1 || [...url.searchParams.keys()].some((key) => key !== "run_id")) {
    return jsonError("RESEARCH_LAB_REPORT_QUERY_INVALID", 400);
  }
  const [runId] = runIds;
  if (!/^[0-9a-f]{64}$/.test(runId)) return jsonError("RESEARCH_LAB_RUN_ID_INVALID", 400);

  try {
    const run = await readResearchRun(runId);
    const markdown = serializeResearchRunReportMarkdown(run);
    if (Buffer.byteLength(markdown, "utf8") > MAX_REPORT_BYTES) return jsonError("RESEARCH_LAB_REPORT_TOO_LARGE", 413);
    return new Response(markdown, {
      headers: {
        ...responseHeaders,
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="qo-research-run-${run.run_id}.md"`,
      },
    });
  } catch (error) {
    const code = error instanceof ResearchLabStoreError
      ? error.code
      : error !== null && typeof error === "object" && "code" in error && typeof error.code === "string"
        ? error.code
        : "RESEARCH_LAB_REPORT_RENDER_FAILED";
    if (code === "RESEARCH_LAB_RUN_MISSING") return jsonError(code, 404);
    return jsonError(code, 503);
  }
}
