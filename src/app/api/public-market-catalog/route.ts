import { PublicMarketCatalogAdapterError, readPublicMarketCatalog } from "@/lib/public-market-catalog-adapter.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

export async function GET() {
  try {
    return Response.json(await readPublicMarketCatalog(), { headers: responseHeaders });
  } catch (error) {
    const code = error instanceof PublicMarketCatalogAdapterError ? error.code : "PUBLIC_MARKET_CATALOG_READ_FAILED";
    if (code === "PUBLIC_MARKET_CATALOG_MISSING") {
      return Response.json({ status: "unknown", reason_code: code }, { headers: responseHeaders });
    }
    return Response.json({ status: "error", reason_code: code }, { status: 503, headers: responseHeaders });
  }
}
