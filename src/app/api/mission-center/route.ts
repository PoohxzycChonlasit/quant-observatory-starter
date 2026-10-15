import { MissionCenterAdapterError, readMissionCenterSnapshot } from "@/lib/mission-center-adapter.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

export async function GET() {
  try {
    return Response.json(await readMissionCenterSnapshot(), { headers: responseHeaders });
  } catch (error) {
    const code = error instanceof MissionCenterAdapterError ? error.code : "MISSION_METADATA_READ_FAILED";
    return Response.json({ error: { code } }, { status: 503, headers: responseHeaders });
  }
}
