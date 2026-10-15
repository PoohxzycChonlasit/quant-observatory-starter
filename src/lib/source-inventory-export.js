import { validateWorkflowResponse } from "./futures-workflow-contract.js";

/** @param {unknown} value */
function isCanonicalUtc(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  try {
    return new Date(value).toISOString() === value;
  } catch {
    return false;
  }
}

/**
 * @param {object} input
 * @param {string} input.exportedAt
 * @param {string} input.selectedProject
 * @param {unknown[]} input.sources
 * @param {unknown} input.workflowEvidence
 */
export function buildSourceInventoryExport({ exportedAt, selectedProject, sources, workflowEvidence }) {
  if (!isCanonicalUtc(exportedAt)) {
    throw new TypeError("Export timestamp must be canonical UTC.");
  }
  if (typeof selectedProject !== "string" || !Array.isArray(sources)) {
    throw new TypeError("Export selection is invalid.");
  }
  const validatedWorkflowEvidence = validateWorkflowResponse(workflowEvidence);
  return {
    format: "quant-observatory-source-inventory-v2",
    exportedAt,
    evidenceCheckedAt: validatedWorkflowEvidence.observation?.observed_at_utc ?? null,
    selectedProject,
    note: "Repository and governance-document evidence only. Workflow status is a source-document claim. No runtime, market, order, fill, or performance data is included.",
    workflowEvidence: validatedWorkflowEvidence,
    sources,
  };
}
