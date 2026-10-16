import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import {
  readAllowlistedReportDownloadAtRoot,
  readReportingIndexAtRoot,
} from "../src/lib/reporting-adapter.js";
import {
  REPORT_DOCUMENTS,
  REPORTING_CONTRACT,
  ReportingContractError,
  validateReportIndex,
} from "../src/lib/reporting-contract.js";
import {
  createAnalyticsWorkspace,
  createJournalWorkspace,
  validateAnalyticsWorkspace,
  validateJournalWorkspace,
} from "../src/lib/research-workspace-model.js";

const checkedAt = "2026-10-16T04:00:00.000Z";

async function createFixtureRoot(t) {
  const root = await mkdtemp(join(tmpdir(), "qo-report-fixture-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  for (const document of REPORT_DOCUMENTS) {
    const path = join(root, ...document.path.split("/"));
    await mkdir(dirname(path), { recursive: true });
    const contents = document.requireDeclaredStatus
      ? `# ${document.title}\n\nStatus: **${["QO-AC001-M06", "QO-AC001-M07", "QO-AC001-M08", "QO-AC001-M09"].includes(document.id) ? "PARTIAL" : "PASS"}**\n\nNo trading outcomes are asserted.\n`
      : `# ${document.title}\n\nCurrent local project document.\n`;
    await writeFile(path, contents, "utf8");
  }
  return root;
}

function projectStatuses() {
  return [
    { project_id: "futures", status: "VERIFIED", source_validation_status: "VERIFIED" },
    { project_id: "polymarket", status: "UNKNOWN", source_validation_status: "VERIFIED" },
    { project_id: "ov1", status: "UNKNOWN", source_validation_status: "UNKNOWN" },
  ];
}

test("analytics workspace preserves unknown metrics and prohibits synthetic series or comparisons", () => {
  const workspace = validateAnalyticsWorkspace(createAnalyticsWorkspace(projectStatuses()));
  assert.equal(workspace.status, "UNKNOWN");
  assert.deepEqual(workspace.metrics, []);
  assert.deepEqual(workspace.series, []);
  assert.deepEqual(workspace.comparisons, []);
  assert.deepEqual(workspace.projects.map(({ source_status }) => source_status), ["VERIFIED", "UNKNOWN", "UNKNOWN"]);

  assert.throws(() => validateAnalyticsWorkspace({ ...workspace, metrics: [{ project_id: "futures", pnl: 0 }] }));
  assert.throws(() => validateAnalyticsWorkspace({ ...workspace, projects: [{ ...workspace.projects[0], pnl: 0 }, ...workspace.projects.slice(1)] }));
});

test("journal workspace is empty without implying that engines had no trades", () => {
  const workspace = validateJournalWorkspace(createJournalWorkspace(null));
  assert.equal(workspace.record_state, "EMPTY");
  assert.deepEqual(workspace.rows, []);
  assert.match(workspace.explanation, /does not establish that any engine had no trades/);
  assert.ok(workspace.projects.every((project) => project.source_status === "UNKNOWN"));
  assert.throws(() => validateJournalWorkspace({ ...workspace, rows: [{ trade_id: "invented" }] }));
});

test("report index reads only fixed local documents and binds metadata to exact bytes", async (t) => {
  const root = await createFixtureRoot(t);
  const index = await readReportingIndexAtRoot(root, checkedAt);
  assert.equal(index.schema_version, "qo.report-index.v1");
  assert.equal(index.checked_at_utc, checkedAt);
  assert.deepEqual(index.reports.map(({ id }) => id), REPORTING_CONTRACT.documentIds);
  assert.equal(REPORTING_CONTRACT.documentIds.length, 37);
  assert.ok(index.reports.every((report) => report.availability === "AVAILABLE" && report.source_validation_status === "VERIFIED"));
  assert.equal(index.reports[0].declared_status, "PASS");
  assert.equal(index.reports.find(({ id }) => id === "project-status").declared_status, null);
  assert.equal(index.reports.find(({ id }) => id === "QO-AC001-M05").declared_status, "PASS");
  assert.equal(index.reports.find(({ id }) => id === "QO-AC001-M06").declared_status, "PARTIAL");
  assert.equal(index.reports.find(({ id }) => id === "QO-AC001-M07").declared_status, "PARTIAL");
  assert.equal(index.reports.find(({ id }) => id === "QO-AC001-M08").declared_status, "PARTIAL");
  assert.equal(index.reports.find(({ id }) => id === "QO-AC001-M09").declared_status, "PARTIAL");
  assert.equal(index.reports.find(({ id }) => id === "ac001-progress").source_validation_status, "VERIFIED");
  assert.equal(index.reports.find(({ id }) => id === "ac001-progress").declared_status, null);
  assert.equal(index.reports.find(({ id }) => id === "local-journal-notes-v1").source_validation_status, "VERIFIED");
  assert.ok(index.reports.every((report) => report.source_timestamp_utc === null));

  const downloaded = await readAllowlistedReportDownloadAtRoot(root, "QO-M000");
  assert.equal(downloaded.metadata.source_sha256, createHash("sha256").update(downloaded.bytes).digest("hex"));
  assert.equal(downloaded.metadata.source_sha256, index.reports[0].source_sha256);
  const campaignDownloaded = await readAllowlistedReportDownloadAtRoot(root, "QO-AC001-M05");
  assert.equal(campaignDownloaded.metadata.source_sha256, index.reports.find(({ id }) => id === "QO-AC001-M05").source_sha256);
  const releaseDownloaded = await readAllowlistedReportDownloadAtRoot(root, "QO-AC001-M09");
  assert.equal(releaseDownloaded.metadata.source_sha256, index.reports.find(({ id }) => id === "QO-AC001-M09").source_sha256);
  await assert.rejects(() => readAllowlistedReportDownloadAtRoot(root, "../missions/QO-M000/MISSION_REPORT.md"), /REPORT_ID_NOT_ALLOWED/);
});

test("report index keeps missing source documents UNKNOWN and rejects malformed, empty, and oversized reports", async (t) => {
  const root = await createFixtureRoot(t);
  const m020Path = join(root, ...REPORT_DOCUMENTS[2].path.split("/"));
  await rm(m020Path);
  const initial = await readReportingIndexAtRoot(root, checkedAt);
  assert.equal(initial.reports[2].availability, "UNKNOWN");
  assert.equal(initial.reports[2].reason_code, "REPORT_NOT_FOUND");

  const m010Path = join(root, ...REPORT_DOCUMENTS[1].path.split("/"));
  await writeFile(m010Path, Buffer.from([0xff, 0xfe]));
  const invalidUtf8 = await readReportingIndexAtRoot(root, checkedAt);
  assert.equal(invalidUtf8.reports[1].availability, "BLOCKED");
  assert.equal(invalidUtf8.reports[1].reason_code, "REPORT_INVALID_UTF8");

  const m000Path = join(root, ...REPORT_DOCUMENTS[0].path.split("/"));
  await writeFile(m000Path, "", "utf8");
  const empty = await readReportingIndexAtRoot(root, checkedAt);
  assert.equal(empty.reports[0].availability, "BLOCKED");
  assert.equal(empty.reports[0].reason_code, "REPORT_EMPTY");

  await writeFile(m000Path, Buffer.alloc(REPORTING_CONTRACT.maxBytes + 1, 0x61));
  const oversized = await readReportingIndexAtRoot(root, checkedAt);
  assert.equal(oversized.reports[0].availability, "BLOCKED");
  assert.equal(oversized.reports[0].reason_code, "REPORT_TOO_LARGE");
});

test("changed report bytes produce a new digest and updated declared status", async (t) => {
  const root = await createFixtureRoot(t);
  const path = join(root, ...REPORT_DOCUMENTS[3].path.split("/"));
  const before = await readReportingIndexAtRoot(root, checkedAt);
  await writeFile(path, "# Changed accepted report\n\nStatus: **PARTIAL**\nMore detail.\n", "utf8");
  const after = await readReportingIndexAtRoot(root, checkedAt);
  assert.notEqual(after.reports[3].source_sha256, before.reports[3].source_sha256);
  assert.equal(after.reports[3].declared_status, "PARTIAL");
  const bytesBoundToNewDigest = await readAllowlistedReportDownloadAtRoot(root, "QO-M030");
  assert.equal(bytesBoundToNewDigest.metadata.source_sha256, after.reports[3].source_sha256);
  assert.notEqual(bytesBoundToNewDigest.metadata.source_sha256, before.reports[3].source_sha256);
});

test("report contract rejects caller-selected paths, reordered records, and impossible observation times", async (t) => {
  const root = await createFixtureRoot(t);
  const index = await readReportingIndexAtRoot(root, checkedAt);
  const changedPath = structuredClone(index);
  changedPath.reports[0].path = "../../outside.txt";
  assert.throws(() => validateReportIndex(changedPath), (error) => error instanceof ReportingContractError);

  const reordered = structuredClone(index);
  [reordered.reports[0], reordered.reports[1]] = [reordered.reports[1], reordered.reports[0]];
  assert.throws(() => validateReportIndex(reordered), (error) => error instanceof ReportingContractError);

  const badTime = structuredClone(index);
  badTime.checked_at_utc = "2026-99-16T04:00:00.000Z";
  assert.throws(() => validateReportIndex(badTime), (error) => error instanceof ReportingContractError);

  const unavailableWithPass = structuredClone(index);
  unavailableWithPass.reports[0] = {
    ...unavailableWithPass.reports[0],
    availability: "BLOCKED",
    source_validation_status: "BLOCKED",
    declared_status: "PASS",
    source_sha256: null,
    byte_length: null,
    downloadable: false,
    reason_code: "REPORT_CHANGED",
  };
  assert.throws(() => validateReportIndex(unavailableWithPass), (error) => error instanceof ReportingContractError);
});
