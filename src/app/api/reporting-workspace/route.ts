import {
  readAllowlistedReportDownload,
  readReportingIndex,
  ReportingAdapterError,
} from "@/lib/reporting-adapter.js";
import { getReportDocument } from "@/lib/reporting-contract.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

function jsonError(code: string, status: number) {
  return Response.json({ error: { code } }, { status, headers: responseHeaders });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const downloads = url.searchParams.getAll("download");
  const previews = url.searchParams.getAll("preview");
  const expectedDigests = url.searchParams.getAll("sha256");
  if (downloads.length > 1 || previews.length > 1 || (downloads.length > 0 && previews.length > 0)) return jsonError("REPORT_ID_NOT_ALLOWED", 404);
  if (downloads.length + previews.length === 0 && expectedDigests.length > 0) return jsonError("REPORT_HASH_INVALID", 400);

  if (downloads.length + previews.length === 1) {
    if (expectedDigests.length !== 1 || !/^[0-9a-f]{64}$/.test(expectedDigests[0])) {
      return jsonError("REPORT_HASH_INVALID", 400);
    }
    const document = getReportDocument(downloads[0] ?? previews[0]);
    if (!document) return jsonError("REPORT_ID_NOT_ALLOWED", 404);
    try {
      const result = await readAllowlistedReportDownload(document.id);
      if (result.metadata.source_sha256 !== expectedDigests[0]) return jsonError("REPORT_CHANGED", 409);
      return new Response(result.bytes, {
        status: 200,
        headers: {
          ...responseHeaders,
          "Content-Type": previews.length === 1 ? "text/plain; charset=utf-8" : "text/markdown; charset=utf-8",
          ...(previews.length === 1 ? {} : { "Content-Disposition": `attachment; filename="${document.id.toLocaleLowerCase("en-US")}-report.md"` }),
          "Content-Length": String(result.bytes.length),
          ETag: `"sha256-${result.metadata.source_sha256}"`,
        },
      });
    } catch (error) {
      if (error instanceof ReportingAdapterError) {
        if (error.code === "REPORT_NOT_FOUND") return jsonError(error.code, 404);
        if (error.code === "REPORT_ID_NOT_ALLOWED") return jsonError(error.code, 404);
        if (["REPORT_UNSAFE_PATH", "REPORT_EMPTY", "REPORT_TOO_LARGE", "REPORT_INVALID_UTF8", "REPORT_STATUS_INVALID", "REPORT_CHANGED"].includes(error.code)) {
          return jsonError(error.code, 409);
        }
      }
      return jsonError("REPORT_READ_FAILED", 503);
    }
  }

  try {
    return Response.json(await readReportingIndex(), { headers: responseHeaders });
  } catch {
    return jsonError("REPORT_INDEX_UNAVAILABLE", 503);
  }
}
