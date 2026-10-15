import assert from "node:assert/strict";
import test from "node:test";
import {
  createDiagnosticReportMarkdown,
  deriveAlerts,
  deriveIncidents,
  explainIncident,
} from "../src/lib/diagnostics-model.js";
import {
  createAcknowledgement,
  parseAcknowledgements,
  readAcknowledgements,
  serializeAcknowledgements,
  writeAcknowledgements,
  INCIDENT_ACK_MAX_ENTRIES,
  INCIDENT_ACK_STORAGE_KEY,
} from "../src/lib/incident-ack-store.js";

const T0 = "2026-10-16T05:00:00.000Z";
const T1 = "2026-10-16T05:01:00.000Z";

function sourceObservation(overrides = {}) {
  return {
    schema_version: "qo.global-monitor.v1",
    checked_at_utc: T0,
    projects: [{
      project_id: "futures",
      status: "BLOCKED",
      source_validation_status: "BLOCKED",
      documented_project_state: "UNKNOWN",
      workflow_state: "UNKNOWN",
      workflow_task_id: null,
      research_status: "UNKNOWN",
      freshness_status: "UNKNOWN",
      runtime_status: "UNKNOWN",
      source_timestamp_utc: null,
      observed_at_utc: T0,
      repository: null,
      evidence_refs: [],
      reason_code: "SOURCE_CHANGED",
      ...overrides,
    }],
  };
}

test("UNKNOWN sources and missing source timestamps do not create incidents", () => {
  const incidents = deriveIncidents({
    monitor: { status: "ready", response: { ...sourceObservation({ status: "UNKNOWN", source_validation_status: "UNKNOWN", reason_code: "SOURCE_IDENTITY_UNKNOWN" }), projects: [sourceObservation({ project_id: "ov1", status: "UNKNOWN", source_validation_status: "UNKNOWN", reason_code: "SOURCE_IDENTITY_UNKNOWN", observed_at_utc: null }).projects[0]] } },
    reports: { status: "idle" },
  });
  assert.deepEqual(incidents, []);

  const staleWithoutSourceTime = deriveIncidents({
    monitor: { status: "ready", response: { ...sourceObservation(), projects: [sourceObservation({ status: "STALE", source_validation_status: "VERIFIED", reason_code: null }).projects[0]] } },
    reports: { status: "idle" },
  });
  assert.deepEqual(staleWithoutSourceTime, []);
});

test("blocked and error observations deduplicate across check times but change with evidence identity", () => {
  const blocked = sourceObservation({
    repository: { source_id: "adaptive-futures", branch: "main", head: "a".repeat(40) },
    evidence_refs: [{ role: "workflow_status", path: "docs/ai_os/CURRENT_LOOP.md", sha256: "b".repeat(64) }],
  });
  const first = deriveIncidents({ monitor: { status: "ready", response: blocked }, reports: { status: "idle" } });
  const second = deriveIncidents({ monitor: { status: "ready", response: { ...blocked, checked_at_utc: T1, projects: [{ ...blocked.projects[0], observed_at_utc: T1 }] } }, reports: { status: "idle" } });
  assert.equal(first.length, 1);
  assert.equal(second.length, 1);
  assert.equal(first[0].id, second[0].id);
  assert.equal(first[0].observed_at_utc, T0);
  assert.equal(second[0].observed_at_utc, T1);
  const changed = deriveIncidents({ monitor: { status: "ready", response: { ...blocked, projects: [{ ...blocked.projects[0], evidence_refs: [{ ...blocked.projects[0].evidence_refs[0], sha256: "c".repeat(64) }] }] } }, reports: { status: "idle" } });
  assert.notEqual(first[0].id, changed[0].id);
  const errorResponse = sourceObservation({ status: "ERROR", source_validation_status: "ERROR", reason_code: "ADAPTER_ERROR" });
  assert.equal(deriveIncidents({ monitor: { status: "ready", response: errorResponse }, reports: { status: "idle" } })[0].reason_code, "ADAPTER_ERROR");
});

test("verified report declarations do not become incidents; blocked integrity and request failures do", () => {
  const declaredBlocked = { id: "QO-M030", path: "missions/QO-M030/MISSION_REPORT.md", availability: "AVAILABLE", source_validation_status: "VERIFIED", declared_status: "BLOCKED", source_sha256: "d".repeat(64), reason_code: null };
  assert.deepEqual(deriveIncidents({ monitor: { status: "loading" }, reports: { status: "ready", index: { checked_at_utc: T0, reports: [declaredBlocked] } } }), []);

  const blockedReport = { ...declaredBlocked, availability: "BLOCKED", source_validation_status: "BLOCKED", declared_status: null, source_sha256: null, reason_code: "REPORT_CHANGED" };
  const reportIncidents = deriveIncidents({ monitor: { status: "loading" }, reports: { status: "ready", index: { checked_at_utc: T0, reports: [blockedReport] } } });
  assert.equal(reportIncidents.length, 1);
  assert.equal(reportIncidents[0].report_id, "QO-M030");
  assert.equal(reportIncidents[0].source_timestamp_utc, null);
  const requestError = deriveIncidents({
    monitor: { status: "error", observedAtUtc: T1 },
    reports: { status: "error", observedAtUtc: T1 },
    missions: { status: "error", observedAtUtc: T1 },
  });
  assert.deepEqual(requestError.map(({ reason_code }) => reason_code).sort(), ["GLOBAL_MONITOR_READ_ERROR", "MISSION_METADATA_READ_ERROR", "REPORT_INDEX_READ_ERROR"]);
  assert.ok(requestError.every(({ observed_at_utc }) => observed_at_utc === T1));
});

test("alert acknowledgment is metadata and diagnostic wording never invents a root cause", () => {
  const incident = deriveIncidents({ monitor: { status: "ready", response: sourceObservation() }, reports: { status: "idle" } })[0];
  const explanation = explainIncident(incident);
  assert.match(explanation.possible_cause, /UNKNOWN/);
  assert.match(explanation.unverified_hypothesis, /UNKNOWN/);
  const alerts = deriveAlerts([incident], { [incident.id]: T1 });
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].acknowledged_at_utc, T1);
  assert.equal(alerts[0].condition_status, "BLOCKED");
  assert.equal(incident.acknowledgement_changes_condition, false);
});

test("diagnostic report labels app observation times and preserves runtime and source UNKNOWN", () => {
  const markdown = createDiagnosticReportMarkdown({
    generatedAtUtc: T1,
    incidents: [],
    monitor: { status: "ready", response: { ...sourceObservation({ status: "UNKNOWN", source_validation_status: "UNKNOWN", reason_code: "SOURCE_IDENTITY_UNKNOWN" }), projects: [sourceObservation({ project_id: "ov1", status: "UNKNOWN", source_validation_status: "UNKNOWN", reason_code: "SOURCE_IDENTITY_UNKNOWN", observed_at_utc: null }).projects[0]] } },
    reports: { status: "idle" },
    missions: { status: "idle" },
  });
  assert.match(markdown, /Generated at \(Observatory report time\)/);
  assert.match(markdown, /UNKNOWN data is not counted as an incident/);
  assert.match(markdown, /freshness UNKNOWN; runtime UNKNOWN; source time UNKNOWN/);
  assert.match(markdown, /Exact token\/cost\/resource instrumentation is UNKNOWN/);
});

test("acknowledgement storage rejects malformed and unknown records, caps size, and survives storage denial", () => {
  const incident = deriveIncidents({ monitor: { status: "ready", response: sourceObservation() }, reports: { status: "idle" } })[0];
  const valid = createAcknowledgement(incident.id, T0);
  assert.deepEqual(valid, { [incident.id]: T0 });
  assert.equal(createAcknowledgement("../unknown", T0), null);
  assert.equal(createAcknowledgement(incident.id, "2026-99-16T05:00:00.000Z"), null);
  const malformed = JSON.stringify({ schema_version: "wrong", records: { [incident.id]: T0 } });
  assert.deepEqual(parseAcknowledgements(malformed), {});
  const unknownId = JSON.stringify({ schema_version: "qo.incident-acknowledgements.v1", records: { "inc-unknown": T0, [incident.id]: T0 } });
  assert.deepEqual(parseAcknowledgements(unknownId), valid);

  const records = Object.fromEntries(Array.from({ length: INCIDENT_ACK_MAX_ENTRIES + 20 }, (_, index) => [`inc-${index.toString(16).padStart(16, "0")}`, T0]));
  assert.equal(Object.keys(parseAcknowledgements(serializeAcknowledgements(records))).length, INCIDENT_ACK_MAX_ENTRIES);
  const memory = new Map();
  const storage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
  assert.equal(writeAcknowledgements(storage, valid), true);
  assert.deepEqual(readAcknowledgements(storage), valid);
  assert.equal(memory.has(INCIDENT_ACK_STORAGE_KEY), true);
  const denied = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  assert.deepEqual(readAcknowledgements(denied), {});
  assert.equal(writeAcknowledgements(denied, valid), false);
});
