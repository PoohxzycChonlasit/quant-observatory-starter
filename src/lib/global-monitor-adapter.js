import { readFuturesWorkflowStatus } from "./futures-workflow-adapter.js";
import {
  createGlobalMonitorResponse,
  validateEngineMonitorStatus,
} from "./global-monitor-contract.js";
import { readPolymarketProjectStatus } from "./polymarket-contract-adapter.js";

/** @param {Awaited<ReturnType<typeof readFuturesWorkflowStatus>>} response */
export function mapFuturesWorkflowStatus(response) {
  const observation = response.observation;
  const status = response.reason_code === "GIT_UNAVAILABLE" || response.reason_code === "ADAPTER_ERROR"
    ? "ERROR"
    : response.status;
  const evidenceRefs = observation ? [{
    role: "workflow_status",
    path: observation.source_artifact_path,
    sha256: observation.source_artifact_sha256,
  }] : [];
  return validateEngineMonitorStatus({
    project_id: "futures",
    status,
    source_validation_status: status === "VERIFIED" || status === "STALE"
      ? "VERIFIED"
      : status,
    documented_project_state: "UNKNOWN",
    workflow_state: observation?.workflow_state ?? "UNKNOWN",
    workflow_task_id: observation?.task_id ?? null,
    research_status: "UNKNOWN",
    freshness_status: observation?.freshness_status ?? "UNKNOWN",
    runtime_status: observation?.runtime_status ?? "UNKNOWN",
    source_timestamp_utc: observation?.source_timestamp_utc ?? null,
    observed_at_utc: observation?.observed_at_utc ?? null,
    repository: observation ? {
      source_id: observation.source_project,
      branch: observation.source_branch,
      head: observation.source_repo_sha,
    } : null,
    evidence_refs: evidenceRefs,
    reason_code: response.reason_code,
  });
}

/** @returns {ReturnType<typeof validateEngineMonitorStatus>} */
function unknownOv1Status() {
  return validateEngineMonitorStatus({
    project_id: "ov1",
    status: "UNKNOWN",
    source_validation_status: "UNKNOWN",
    documented_project_state: "UNKNOWN",
    workflow_state: "UNKNOWN",
    workflow_task_id: null,
    research_status: "UNKNOWN",
    freshness_status: "UNKNOWN",
    runtime_status: "UNKNOWN",
    source_timestamp_utc: null,
    observed_at_utc: null,
    repository: null,
    evidence_refs: [],
    reason_code: "SOURCE_IDENTITY_UNKNOWN",
  });
}

/** @param {"futures" | "polymarket"} projectId */
function adapterErrorStatus(projectId) {
  return validateEngineMonitorStatus({
    project_id: projectId,
    status: "ERROR",
    source_validation_status: "ERROR",
    documented_project_state: "UNKNOWN",
    workflow_state: "UNKNOWN",
    workflow_task_id: null,
    research_status: "UNKNOWN",
    freshness_status: "UNKNOWN",
    runtime_status: "UNKNOWN",
    source_timestamp_utc: null,
    observed_at_utc: null,
    repository: null,
    evidence_refs: [],
    reason_code: "ADAPTER_ERROR",
  });
}

/** @template T @param {() => Promise<T>} read @param {"futures" | "polymarket"} projectId */
async function readSafely(read, projectId) {
  try {
    return await read();
  } catch {
    return adapterErrorStatus(projectId);
  }
}

export async function readGlobalMonitorStatus() {
  const [futures, polymarket] = await Promise.all([
    readSafely(async () => mapFuturesWorkflowStatus(await readFuturesWorkflowStatus()), "futures"),
    readSafely(readPolymarketProjectStatus, "polymarket"),
  ]);
  const ov1 = unknownOv1Status();
  return createGlobalMonitorResponse([futures, polymarket, ov1], new Date().toISOString());
}
