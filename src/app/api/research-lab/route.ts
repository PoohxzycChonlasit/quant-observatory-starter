import { readPublicMarketCatalog, PublicMarketCatalogAdapterError } from "@/lib/public-market-catalog-adapter.js";
import { resolvePublicMarketCatalogReadState } from "@/lib/public-market-catalog-contract.js";
import {
  createResearchDatasetProvenance,
  createResearchRunV2,
  RESEARCH_LAB_CATALOG_SHA256,
  RESEARCH_LAB_REQUEST_SCHEMA,
  validateResearchLabConfig,
  ResearchLabModelError,
} from "@/lib/research-lab-model.js";
import {
  readResearchRun,
  readResearchRuns,
  RESEARCH_LAB_STORE_LIMITS,
  ResearchLabStoreError,
  saveResearchRun,
} from "@/lib/research-lab-store.js";
import {
  isAuthorizedResearchLabOrigin,
  readBoundedResearchLabJson,
  RESEARCH_LAB_MAX_REQUEST_BYTES,
  ResearchLabHttpError,
} from "@/lib/research-lab-http.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

class ResearchLabSourceError extends Error {
  code: string;
  status: "UNKNOWN" | "ERROR";

  constructor(code: string, status: "UNKNOWN" | "ERROR") {
    super(code);
    this.name = "ResearchLabSourceError";
    this.code = code;
    this.status = status;
  }
}

function jsonError(code: string, status: number) {
  return Response.json({ error: { code } }, { status, headers: responseHeaders });
}

function errorCode(error: unknown, fallback: string) {
  return error !== null && typeof error === "object" && "code" in error && typeof error.code === "string"
    ? error.code
    : fallback;
}

async function readVerifiedDataset() {
  let response;
  try {
    response = await readPublicMarketCatalog();
  } catch (error) {
    const code = error instanceof PublicMarketCatalogAdapterError ? error.code : "PUBLIC_MARKET_CATALOG_READ_FAILED";
    throw new ResearchLabSourceError(code, code === "PUBLIC_MARKET_CATALOG_MISSING" ? "UNKNOWN" : "ERROR");
  }
  const readState = await resolvePublicMarketCatalogReadState(response);
  if (!("dataset" in readState)) {
    const code = "reason" in readState && typeof readState.reason === "string" ? readState.reason : "PUBLIC_MARKET_CATALOG_VALIDATION_ERROR";
    throw new ResearchLabSourceError(code, readState.status === "missing" ? "UNKNOWN" : "ERROR");
  }
  const provenance = createResearchDatasetProvenance(response);
  if (provenance.catalog_sha256 !== RESEARCH_LAB_CATALOG_SHA256) {
    throw new ResearchLabSourceError("RESEARCH_LAB_DATASET_NOT_ADMITTED", "ERROR");
  }
  return { dataset: readState.dataset, provenance };
}

async function sourceSummary() {
  try {
    const { provenance } = await readVerifiedDataset();
    return {
      status: "AVAILABLE" as const,
      reason_code: null,
      dataset: {
        dataset_id: provenance.dataset_id,
        catalog_sha256: provenance.catalog_sha256,
        normalized_candles_sha256: provenance.normalized_candles_sha256,
        source_host: provenance.source_host,
        source_license: provenance.source_license,
        source_use_scope: provenance.source_use_scope,
        symbol: provenance.symbol,
        interval: provenance.interval,
        period_start_utc: provenance.period_start_utc,
        period_end_utc_exclusive: provenance.period_end_utc_exclusive,
        observed_rows: provenance.observed_rows,
        complete: provenance.complete,
      },
    };
  } catch (error) {
    const sourceError = error instanceof ResearchLabSourceError ? error : null;
    return {
      status: sourceError?.status ?? "ERROR" as const,
      reason_code: sourceError?.code ?? "RESEARCH_LAB_SOURCE_READ_FAILED",
      dataset: null,
    };
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const runIds = url.searchParams.getAll("run_id");
  if (runIds.length > 1 || [...url.searchParams.keys()].some((key) => key !== "run_id")) return jsonError("RESEARCH_LAB_QUERY_INVALID", 400);
  if (runIds.length === 1) {
    if (!/^[0-9a-f]{64}$/.test(runIds[0])) return jsonError("RESEARCH_LAB_RUN_ID_INVALID", 400);
    try {
      const run = await readResearchRun(runIds[0]);
      return Response.json({ status: "available", run }, { headers: responseHeaders });
    } catch (error) {
      const code = error instanceof ResearchLabStoreError ? error.code : "RESEARCH_LAB_RUN_READ_FAILED";
      if (code === "RESEARCH_LAB_RUN_MISSING") return jsonError(code, 404);
      return jsonError(code, 503);
    }
  }

  const [source, store] = await Promise.all([
    sourceSummary(),
    readResearchRuns().then((value) => ({ status: value.status, runs: value.runs, total_bytes: value.total_bytes, reason_code: null }))
      .catch((error) => ({ status: "error" as const, runs: [], total_bytes: null, reason_code: error instanceof ResearchLabStoreError ? error.code : "RESEARCH_LAB_STORE_READ_FAILED" })),
  ]);
  return Response.json({ status: "ready", source, store, store_limits: RESEARCH_LAB_STORE_LIMITS }, { headers: responseHeaders });
}

export async function POST(request: Request) {
  if (!isAuthorizedResearchLabOrigin(request)) return jsonError("RESEARCH_LAB_ORIGIN_BLOCKED", 403);
  let body: unknown;
  try {
    body = await readBoundedResearchLabJson(request, RESEARCH_LAB_MAX_REQUEST_BYTES);
  } catch (error) {
    if (error instanceof ResearchLabHttpError) return jsonError(error.code, error.status);
    return jsonError("RESEARCH_LAB_REQUEST_INVALID", 400);
  }
  if (body === null || typeof body !== "object" || Array.isArray(body)
    || Object.keys(body).sort().join(",") !== "config,schema_version"
    || (body as Record<string, unknown>).schema_version !== RESEARCH_LAB_REQUEST_SCHEMA) {
    return jsonError("RESEARCH_LAB_REQUEST_INVALID", 400);
  }

  try {
    const config = validateResearchLabConfig((body as Record<string, unknown>).config);
    const { dataset, provenance } = await readVerifiedDataset();
    const run = createResearchRunV2(dataset.candles, provenance, config);
    try {
      const saved = await saveResearchRun(run);
      return Response.json({ status: "saved", storage: saved, run }, {
        status: saved.created ? 201 : 200,
        headers: responseHeaders,
      });
    } catch (error) {
      const code = error instanceof ResearchLabStoreError ? error.code : "RESEARCH_LAB_STORE_WRITE_FAILED";
      return Response.json({
        status: "computed_not_saved",
        run_id: run.run_id,
        output_sha256: run.output_sha256,
        error: { code },
      }, { status: 503, headers: responseHeaders });
    }
  } catch (error) {
    if (error instanceof ResearchLabSourceError) return jsonError(error.code, error.status === "UNKNOWN" ? 409 : 503);
    if (error instanceof ResearchLabModelError) return jsonError(error.code, 400);
    return jsonError(errorCode(error, "RESEARCH_LAB_RUN_FAILED"), 503);
  }
}
