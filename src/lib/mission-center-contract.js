import { isCanonicalMonitorUtc } from "./global-monitor-contract.js";

export const MISSION_CENTER_SCHEMA = "qo.mission-center.v2";
export const TRACKED_MISSION_IDS = Object.freeze([
  "QO-M000", "QO-M010", "QO-M020", "QO-M030", "QO-M040", "QO-M050", "QO-M060", "QO-M070", "QO-FW001",
]);

const MISSION_STATES = new Set(["PLANNED", "READY", "RUNNING", "VERIFYING", "PASS", "PARTIAL", "BLOCKED", "FAIL", "CANCELLED", "NOT_RUN", "UNKNOWN"]);
const STATE_SOURCES = new Set(["MISSIONCTL_RUNTIME", "MISSION_DECLARED_DEFAULT", "MISSION_REPORT_DECLARATION"]);
const AUTHORIZATION_STATES = new Set(["RECORDED", "NOT_RECORDED", "UNKNOWN", "INSTRUCTION_ATTACHED"]);
const SNAPSHOT_KEYS = ["schema_version", "checked_at_utc", "campaign", "runtime_state", "missions", "next_mission"];
const CAMPAIGN_KEYS = ["campaign_id", "declared_status", "owner_authorized", "mission_ids", "max_heavy_concurrency", "metadata_sha256"];
const RUNTIME_KEYS = ["availability", "history_campaign_id", "paused", "source_sha256", "reason_code"];
const MISSION_KEYS = [
  "mission_id", "title", "dependencies", "state", "state_source", "campaign_id",
  "authorization_status", "authorization_campaign_id", "authorization_recorded_at_utc",
  "started_at_utc", "completed_at_utc", "last_checkpoint_at_utc", "last_checkpoint_note",
  "metadata_sha256", "checkpoint_sha256", "report_id",
];
const NEXT_KEYS = ["mission_id", "readiness", "authorization_status", "reason_code"];

/** @typedef {Object} MissionCenterRecord
 * @property {string} mission_id
 * @property {string} title
 * @property {string[]} dependencies
 * @property {string} state
 * @property {string} state_source
 * @property {string | null} campaign_id
 * @property {string} authorization_status
 * @property {string | null} authorization_campaign_id
 * @property {string | null} authorization_recorded_at_utc
 * @property {string | null} started_at_utc
 * @property {string | null} completed_at_utc
 * @property {string | null} last_checkpoint_at_utc
 * @property {string | null} last_checkpoint_note
 * @property {string | null} metadata_sha256
 * @property {string | null} checkpoint_sha256
 * @property {string} report_id
 */
/** @typedef {Object} MissionCenterSnapshot
 * @property {"qo.mission-center.v2"} schema_version
 * @property {string} checked_at_utc
 * @property {{ campaign_id: string, declared_status: string, owner_authorized: false, mission_ids: string[], max_heavy_concurrency: number, metadata_sha256: string }} campaign
 * @property {{ availability: string, history_campaign_id: string | null, paused: boolean | null, source_sha256: string | null, reason_code: string | null }} runtime_state
 * @property {MissionCenterRecord[]} missions
 * @property {{ mission_id: string, readiness: string, authorization_status: string, reason_code: string }} next_mission
 */

export class MissionCenterContractError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "MissionCenterContractError";
    this.code = code;
  }
}

/** @param {unknown} value @returns {value is Record<string, any>} */
function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** @param {Record<string, unknown>} value @param {string[]} keys */
function hasExactKeys(value, keys) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

/** @param {unknown} value */
function isDigest(value) {
  return value === null || (typeof value === "string" && /^[0-9a-f]{64}$/.test(value));
}

/** @param {unknown} value */
function isOptionalUtc(value) {
  return value === null || isCanonicalMonitorUtc(value);
}

/** @param {unknown} value @returns {MissionCenterSnapshot} */
export function validateMissionCenterSnapshot(value) {
  if (!isPlainRecord(value) || !hasExactKeys(value, SNAPSHOT_KEYS)
    || value.schema_version !== MISSION_CENTER_SCHEMA
    || !isCanonicalMonitorUtc(value.checked_at_utc)
    || !isPlainRecord(value.campaign) || !hasExactKeys(value.campaign, CAMPAIGN_KEYS)
    || !isPlainRecord(value.runtime_state) || !hasExactKeys(value.runtime_state, RUNTIME_KEYS)
    || !Array.isArray(value.missions) || !isPlainRecord(value.next_mission) || !hasExactKeys(value.next_mission, NEXT_KEYS)) {
    throw new MissionCenterContractError("MISSION_SNAPSHOT_INVALID");
  }

  const campaign = value.campaign;
  const replayCampaign = campaign.campaign_id === "QO-REPLAY-RESEARCH-001"
    && campaign.mission_ids?.length === 1 && campaign.mission_ids[0] === "QO-M060";
  const coreAcceptanceCampaign = campaign.campaign_id === "QO-CORE-ACCEPTANCE-001"
    && campaign.mission_ids?.length === 1 && campaign.mission_ids[0] === "QO-M070";
  const fullWebCampaign = campaign.campaign_id === "QO-FULL-WEB-COMPLETION-001"
    && campaign.mission_ids?.length === 1 && campaign.mission_ids[0] === "QO-FW001";
  if ((!replayCampaign && !coreAcceptanceCampaign && !fullWebCampaign)
    || campaign.declared_status !== "PLANNED"
    || campaign.owner_authorized !== false
    || !Array.isArray(campaign.mission_ids)
    || campaign.max_heavy_concurrency !== 1
    || !isDigest(campaign.metadata_sha256)) {
    throw new MissionCenterContractError("CAMPAIGN_METADATA_INVALID");
  }

  const runtime = value.runtime_state;
  if (!new Set(["AVAILABLE", "UNKNOWN", "BLOCKED", "ERROR"]).has(runtime.availability)
    || (runtime.history_campaign_id !== null && runtime.history_campaign_id !== "QO-FOUNDATION-001")
    || (runtime.paused !== null && typeof runtime.paused !== "boolean")
    || !isDigest(runtime.source_sha256)
    || (runtime.reason_code !== null && typeof runtime.reason_code !== "string")) {
    throw new MissionCenterContractError("MISSION_RUNTIME_INVALID");
  }
  if (runtime.availability === "AVAILABLE" && (runtime.history_campaign_id !== "QO-FOUNDATION-001" || runtime.paused === null || runtime.source_sha256 === null || runtime.reason_code !== null)) {
    throw new MissionCenterContractError("MISSION_RUNTIME_INVALID");
  }
  if (runtime.availability !== "AVAILABLE" && (runtime.paused !== null || runtime.source_sha256 !== null || runtime.reason_code === null)) {
    throw new MissionCenterContractError("MISSION_RUNTIME_INVALID");
  }

  if (value.missions.length !== TRACKED_MISSION_IDS.length) throw new MissionCenterContractError("MISSION_LIST_INVALID");
  for (const [index, mission] of value.missions.entries()) {
    if (!isPlainRecord(mission) || !hasExactKeys(mission, MISSION_KEYS)
      || mission.mission_id !== TRACKED_MISSION_IDS[index]
      || typeof mission.title !== "string" || mission.title.length < 1 || mission.title.length > 160
      || !Array.isArray(mission.dependencies)
      || !mission.dependencies.every((dependency) => TRACKED_MISSION_IDS.includes(dependency) || dependency === "QO-M040")
      || !MISSION_STATES.has(mission.state)
      || !STATE_SOURCES.has(mission.state_source)
      || (mission.campaign_id !== null && !["QO-FOUNDATION-001", "QO-DIAGNOSTICS-001", "QO-REPLAY-RESEARCH-001", "QO-CORE-ACCEPTANCE-001", "QO-FULL-WEB-COMPLETION-001"].includes(mission.campaign_id))
      || !AUTHORIZATION_STATES.has(mission.authorization_status)
      || (mission.authorization_campaign_id !== null && !["QO-FOUNDATION-001", "QO-DIAGNOSTICS-001", "QO-REPLAY-RESEARCH-001", "QO-CORE-ACCEPTANCE-001", "QO-FULL-WEB-COMPLETION-001"].includes(mission.authorization_campaign_id))
      || !isOptionalUtc(mission.authorization_recorded_at_utc)
      || !isOptionalUtc(mission.started_at_utc)
      || !isOptionalUtc(mission.completed_at_utc)
      || !isOptionalUtc(mission.last_checkpoint_at_utc)
      || !(mission.last_checkpoint_note === null || (typeof mission.last_checkpoint_note === "string" && mission.last_checkpoint_note.length <= 2000))
      || !isDigest(mission.metadata_sha256)
      || !isDigest(mission.checkpoint_sha256)
      || mission.report_id !== mission.mission_id) {
      throw new MissionCenterContractError("MISSION_RECORD_INVALID");
    }
    if (mission.authorization_status !== "RECORDED"
      && (mission.authorization_campaign_id !== null || mission.authorization_recorded_at_utc !== null)) {
      if (mission.authorization_status !== "INSTRUCTION_ATTACHED"
        || mission.mission_id !== "QO-FW001"
        || mission.authorization_campaign_id !== "QO-FULL-WEB-COMPLETION-001"
        || mission.authorization_recorded_at_utc !== null) {
        throw new MissionCenterContractError("MISSION_AUTHORIZATION_INVALID");
      }
    }
    if (mission.state_source === "MISSION_DECLARED_DEFAULT" && mission.state !== "PLANNED") {
      throw new MissionCenterContractError("MISSION_STATE_SOURCE_INVALID");
    }
    if (mission.mission_id === "QO-FW001"
      && (mission.state_source !== "MISSION_REPORT_DECLARATION"
        || mission.campaign_id !== "QO-FULL-WEB-COMPLETION-001"
        || mission.authorization_status !== "INSTRUCTION_ATTACHED"
        || mission.authorization_campaign_id !== "QO-FULL-WEB-COMPLETION-001"
        || mission.authorization_recorded_at_utc !== null
        || mission.started_at_utc !== null || mission.completed_at_utc !== null || mission.last_checkpoint_at_utc !== null
        || mission.last_checkpoint_note !== null || mission.checkpoint_sha256 !== null)) {
      throw new MissionCenterContractError("MISSION_REPORT_DECLARATION_INVALID");
    }
    if (mission.state_source === "MISSION_REPORT_DECLARATION" && mission.mission_id !== "QO-FW001") {
      throw new MissionCenterContractError("MISSION_REPORT_DECLARATION_INVALID");
    }
  }

  const outOfScope = campaign.campaign_id === "QO-REPLAY-RESEARCH-001"
    && value.next_mission.mission_id === "QO-M070"
    && value.next_mission.readiness === "OUT_OF_SCOPE"
    && value.next_mission.authorization_status === "NOT_AUTHORIZED_BY_CURRENT_RECEIPT"
    && value.next_mission.reason_code === "CURRENT_CAMPAIGN_SCOPE_ENDS_AT_QO-M060";
  const inScope = campaign.campaign_id === "QO-CORE-ACCEPTANCE-001"
    && value.next_mission.mission_id === "QO-M070"
    && value.next_mission.readiness === "IN_SCOPE"
    && value.next_mission.authorization_status === "RECORDED"
    && value.next_mission.reason_code === "OWNER_RECEIPT_RECORDED";
  const instructionScope = campaign.campaign_id === "QO-FULL-WEB-COMPLETION-001"
    && value.next_mission.mission_id === "QO-FW001"
    && value.next_mission.readiness === "IN_SCOPE"
    && value.next_mission.authorization_status === "INSTRUCTION_ATTACHED"
    && value.next_mission.reason_code === "OWNER_INSTRUCTION_REFERENCE_RECORDED";
  const authorizedMission = value.missions.find((mission) => mission.mission_id === "QO-M070");
  if ((!outOfScope && !inScope && !instructionScope)
    || (inScope && (authorizedMission?.authorization_status !== "RECORDED"
      || authorizedMission.authorization_campaign_id !== "QO-CORE-ACCEPTANCE-001"))) {
    throw new MissionCenterContractError("NEXT_MISSION_INVALID");
  }
  return /** @type {MissionCenterSnapshot} */ (value);
}
