import { validateGlobalMonitorResponse } from "./global-monitor-contract.js";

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
 * @param {unknown} input.monitorEvidence
 */
export function buildSourceInventoryExport({ exportedAt, selectedProject, monitorEvidence }) {
  if (!isCanonicalUtc(exportedAt)) {
    throw new TypeError("Export timestamp must be canonical UTC.");
  }
  if (!new Set(["all", "futures", "polymarket", "ov1"]).has(selectedProject)) {
    throw new TypeError("Export selection is invalid.");
  }
  const validatedMonitorEvidence = validateGlobalMonitorResponse(monitorEvidence);
  return {
    format: "quant-observatory-source-inventory-v3",
    exportedAt,
    evidenceCheckedAt: validatedMonitorEvidence.checked_at_utc,
    selectedProject,
    note: "Source-document and schema-contract evidence only. Research/run status, freshness, and runtime stay separate. No runtime, market, order, fill, or performance data is included.",
    monitorEvidence: validatedMonitorEvidence,
  };
}
