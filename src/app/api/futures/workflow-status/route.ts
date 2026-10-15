import { createWorkflowFailureResponse } from "@/lib/futures-workflow-contract.js";
import { readFuturesWorkflowStatus } from "@/lib/futures-workflow-adapter.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

export async function GET() {
  try {
    return Response.json(await readFuturesWorkflowStatus(), { headers: responseHeaders });
  } catch {
    return Response.json(
      createWorkflowFailureResponse("BLOCKED", "ADAPTER_ERROR"),
      { headers: responseHeaders },
    );
  }
}
