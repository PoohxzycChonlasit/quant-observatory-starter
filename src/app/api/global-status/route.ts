import { createGlobalMonitorErrorResponse } from "@/lib/global-monitor-contract.js";
import { readGlobalMonitorStatus } from "@/lib/global-monitor-adapter.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

export async function GET() {
  try {
    return Response.json(await readGlobalMonitorStatus(), { headers: responseHeaders });
  } catch {
    return Response.json(createGlobalMonitorErrorResponse(), {
      status: 503,
      headers: responseHeaders,
    });
  }
}
