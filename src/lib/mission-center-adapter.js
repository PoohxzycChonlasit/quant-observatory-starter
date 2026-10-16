import { createHash } from "node:crypto";
import { lstat, open, realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { MISSION_CENTER_SCHEMA, TRACKED_MISSION_IDS, validateMissionCenterSnapshot } from "./mission-center-contract.js";
import { readReportingIndexAtRoot } from "./reporting-adapter.js";

const FIXED_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const MAX_FILE_BYTES = 512 * 1024;
const CHUNK_BYTES = 16 * 1024;
const DEFAULT_CAMPAIGN_ID = "QO-FOUNDATION-001";
const DIAGNOSTICS_CAMPAIGN_ID = "QO-DIAGNOSTICS-001";
const REPLAY_CAMPAIGN_ID = "QO-REPLAY-RESEARCH-001";
const CORE_ACCEPTANCE_CAMPAIGN_ID = "QO-CORE-ACCEPTANCE-001";
const FULL_WEB_CAMPAIGN_ID = "QO-FULL-WEB-COMPLETION-001";
const FULL_WEB_INSTRUCTION = "codex-attachment:0754a8f4-dcfb-4185-b252-9cb8f79e9d35";
const CAMPAIGN_IDS = [DEFAULT_CAMPAIGN_ID, DIAGNOSTICS_CAMPAIGN_ID, REPLAY_CAMPAIGN_ID, CORE_ACCEPTANCE_CAMPAIGN_ID, FULL_WEB_CAMPAIGN_ID];
const LEGACY_TRACKED_MISSION_IDS = TRACKED_MISSION_IDS.filter((id) => id !== "QO-FW001");
const VALID_MISSION_STATES = new Set(["PLANNED", "READY", "RUNNING", "VERIFYING", "PASS", "PARTIAL", "BLOCKED", "FAIL", "CANCELLED"]);
const MISSION_FILE_PATTERN = /^QO-(?:M\d{3}|FW\d{3})$/;
const FULL_WEB_CAMPAIGN_KEYS = ["campaign_id", "name", "status", "owner_authorized", "authorization_receipt", "max_heavy_concurrency", "max_read_only_subagents", "allow_live_orders", "allow_source_engine_edits", "allow_protected_datasets", "allow_paper_promotion", "allow_public_deploy", "allow_replay_data_access", "stop_on_owner_gate", "missions"];
const FULL_WEB_MISSION_KEYS = ["mission_id", "title", "dependencies", "initial_status", "approval", "campaign_id", "owner_instruction_reference", "objective", "prohibited", "source_head_at_start"];

/** @typedef {{ text: string, bytes: Buffer, sha256: string }} FixedFile */

export class MissionCenterAdapterError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.name = "MissionCenterAdapterError";
    this.code = code;
  }
}

/** @param {Record<string, unknown>} value @param {string[]} keys */
function hasExactKeys(value, keys) {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

/** @param {Buffer} bytes */
function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

/** @param {string} left @param {string} right */
function samePath(left, right) {
  /** @param {string} value */
  const normalize = (value) => value.replace(/\\/g, "/").replace(/\/+$/, "").toLocaleLowerCase("en-US");
  return normalize(left) === normalize(right);
}

/** @param {import("node:fs").Stats} before @param {import("node:fs").Stats} after */
function sameFileVersion(before, after) {
  return before.isFile() && after.isFile()
    && before.size === after.size
    && before.mtimeMs === after.mtimeMs
    && before.ctimeMs === after.ctimeMs
    && before.ino === after.ino;
}

/** @param {import("node:fs/promises").FileHandle} handle */
async function readBounded(handle) {
  const chunks = [];
  let position = 0;
  while (position <= MAX_FILE_BYTES) {
    const buffer = Buffer.alloc(Math.min(CHUNK_BYTES, MAX_FILE_BYTES + 1 - position));
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, position);
    if (bytesRead === 0) break;
    chunks.push(buffer.subarray(0, bytesRead));
    position += bytesRead;
  }
  if (position > MAX_FILE_BYTES) throw new MissionCenterAdapterError("MISSION_FILE_TOO_LARGE");
  return Buffer.concat(chunks, position);
}

/**
 * @param {string} root
 * @param {string} relativePath
 * @param {{ optional?: boolean }} [options]
 * @returns {Promise<FixedFile | null>}
 */
async function readFixedFile(root, relativePath, { optional = false } = {}) {
  let handle;
  try {
    const rootInfo = await lstat(root);
    const canonicalRoot = await realpath(root);
    if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink() || !samePath(canonicalRoot, resolve(root))) {
      throw new MissionCenterAdapterError("MISSION_PATH_UNSAFE");
    }
    if (isAbsolute(relativePath) || relativePath.includes("\\")
      || relativePath.split("/").some((part) => part === "" || part === "." || part === "..")) {
      throw new MissionCenterAdapterError("MISSION_PATH_UNSAFE");
    }
    const path = resolve(canonicalRoot, ...relativePath.split("/"));
    const fromRoot = relative(canonicalRoot, path);
    if (fromRoot === "" || fromRoot === ".." || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot)) {
      throw new MissionCenterAdapterError("MISSION_PATH_UNSAFE");
    }
    const beforePath = await lstat(path);
    const canonicalPath = await realpath(path);
    if (!beforePath.isFile() || beforePath.isSymbolicLink() || !samePath(canonicalPath, path)) {
      throw new MissionCenterAdapterError("MISSION_PATH_UNSAFE");
    }
    if (beforePath.size > MAX_FILE_BYTES) throw new MissionCenterAdapterError("MISSION_FILE_TOO_LARGE");
    handle = await open(path, "r");
    const beforeRead = await handle.stat();
    if (!sameFileVersion(beforePath, beforeRead)) throw new MissionCenterAdapterError("MISSION_FILE_CHANGED");
    const bytes = await readBounded(handle);
    const afterRead = await handle.stat();
    const afterPath = await lstat(path);
    const canonicalAfter = await realpath(path);
    if (!sameFileVersion(beforeRead, afterRead) || bytes.length !== afterRead.size
      || !sameFileVersion(afterRead, afterPath) || !samePath(canonicalAfter, path)) {
      throw new MissionCenterAdapterError("MISSION_FILE_CHANGED");
    }
    let text;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new MissionCenterAdapterError("MISSION_FILE_ENCODING_INVALID");
    }
    return { text, bytes, sha256: sha256(bytes) };
  } catch (error) {
    if (error instanceof MissionCenterAdapterError) throw error;
    const code = error !== null && typeof error === "object" && "code" in error ? error.code : null;
    if (optional && code === "ENOENT") return null;
    if (code === "ENOENT") throw new MissionCenterAdapterError("MISSION_FILE_NOT_FOUND");
    throw new MissionCenterAdapterError("MISSION_FILE_READ_FAILED");
  } finally {
    await handle?.close().catch(() => {});
  }
}

/** @param {string} text @param {string} code @returns {any} */
function parseJson(text, code) {
  try {
    return JSON.parse(text);
  } catch {
    throw new MissionCenterAdapterError(code);
  }
}

/** @param {unknown} value @returns {string | null} */
function normalizeMissionTime(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match) return null;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, , offsetHourText, offsetMinuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const offsetHour = offsetHourText === undefined ? 0 : Number(offsetHourText);
  const offsetMinute = offsetMinuteText === undefined ? 0 : Number(offsetMinuteText);
  const daysInMonth = month >= 1 && month <= 12 ? new Date(Date.UTC(year, month, 0)).getUTCDate() : 0;
  if (day < 1 || day > daysInMonth || hour > 23 || minute > 59 || second > 59
    || offsetHour > 23 || offsetMinute > 59) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/** @param {unknown} value @param {string} campaignId @returns {Record<string, any>} */
function validateCampaign(value, campaignId) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  }
  const campaign = /** @type {Record<string, any>} */ (value);
  if (campaignId === FULL_WEB_CAMPAIGN_ID && !hasExactKeys(campaign, FULL_WEB_CAMPAIGN_KEYS)) {
    throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  }
  if (campaign.campaign_id !== campaignId
    || campaign.status !== "PLANNED"
    || campaign.owner_authorized !== false
    || campaign.allow_live_orders !== false
    || campaign.allow_source_engine_edits !== false
    || campaign.allow_protected_datasets !== false
    || campaign.allow_paper_promotion !== false
    || campaign.allow_public_deploy !== false
    || (campaignId === CORE_ACCEPTANCE_CAMPAIGN_ID && campaign.allow_replay_data_access !== false)
    || campaign.max_heavy_concurrency !== 1
    || !Array.isArray(campaign.missions)) {
    throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  }
  if (campaignId === DIAGNOSTICS_CAMPAIGN_ID && (campaign.missions.length !== 1 || campaign.missions[0] !== "QO-M050")) {
    throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  }
  if (campaignId === REPLAY_CAMPAIGN_ID && (campaign.missions.length !== 1 || campaign.missions[0] !== "QO-M060")) {
    throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  }
  if (campaignId === CORE_ACCEPTANCE_CAMPAIGN_ID && (campaign.missions.length !== 1 || campaign.missions[0] !== "QO-M070")) {
    throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  }
  if (campaignId === CORE_ACCEPTANCE_CAMPAIGN_ID
    && (campaign.max_read_only_subagents !== 2
      || campaign.max_wall_minutes_proposal !== 120
      || campaign.stop_on_owner_gate !== true)) {
    throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  }
  if (campaignId === FULL_WEB_CAMPAIGN_ID
    && (campaign.missions.length !== 1 || campaign.missions[0] !== "QO-FW001"
      || campaign.authorization_receipt !== null
      || campaign.max_read_only_subagents !== 2
      || campaign.allow_replay_data_access !== false
      || campaign.stop_on_owner_gate !== true)) {
    throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  }
  return campaign;
}

/** @param {unknown} id @returns {boolean} */
function isMissionFileId(id) {
  return typeof id === "string" && MISSION_FILE_PATTERN.test(id);
}

/** @param {string} root @param {string} missionId @returns {Promise<{ metadata: Record<string, any>, sha256: string }>} */
async function readMetadata(root, missionId) {
  if (!MISSION_FILE_PATTERN.test(missionId) || !TRACKED_MISSION_IDS.includes(missionId)) {
    throw new MissionCenterAdapterError("MISSION_ID_NOT_ALLOWED");
  }
  const file = await readFixedFile(root, `missions/${missionId}/mission.json`);
  if (file === null) throw new MissionCenterAdapterError("MISSION_METADATA_INVALID");
  const metadata = parseJson(file.text, "MISSION_METADATA_INVALID");
  if (metadata === null || typeof metadata !== "object" || Array.isArray(metadata)
    || metadata.mission_id !== missionId
    || typeof metadata.title !== "string" || metadata.title.length > 160
    || metadata.initial_status !== "PLANNED"
    || metadata.approval !== (["QO-M060", "QO-M070"].includes(missionId) ? "RECEIPT_RECORDED_SEPARATELY" : missionId === "QO-FW001" ? "OWNER_INSTRUCTION_REFERENCE" : "NOT_GRANTED")
    || !Array.isArray(metadata.dependencies)
    || !metadata.dependencies.every(isMissionFileId)) {
    throw new MissionCenterAdapterError("MISSION_METADATA_INVALID");
  }
  if (missionId === "QO-FW001"
    && (!hasExactKeys(metadata, FULL_WEB_MISSION_KEYS)
      || metadata.campaign_id !== FULL_WEB_CAMPAIGN_ID
      || metadata.owner_instruction_reference !== FULL_WEB_INSTRUCTION
      || metadata.source_head_at_start !== "4800af1e8e6070a93139b888a4a8f583c1e1c346")) {
    throw new MissionCenterAdapterError("MISSION_METADATA_INVALID");
  }
  return { metadata, sha256: file.sha256 };
}

/** @param {unknown} note @returns {string | null} */
function sanitizeCheckpointNote(note) {
  if (note === null || note === undefined) return null;
  if (typeof note !== "string" || note.length > 2000) throw new MissionCenterAdapterError("MISSION_STATE_INVALID");
  return note.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

/** @param {string} missionId @param {Record<string, any>} metadata @param {string} metadataSha @param {any} state @param {string | null} reportDeclaredStatus @returns {Record<string, any>} */
function parseMissionRecord(missionId, metadata, metadataSha, state, reportDeclaredStatus = null) {
  const auth = state?.authorizations?.[missionId] ?? null;
  const record = state?.missions?.[missionId] ?? null;
  if (auth !== null && (typeof auth !== "object" || Array.isArray(auth)
    || typeof auth.receipt !== "string" || auth.receipt.length < 8 || auth.receipt.length > 4000
    || normalizeMissionTime(auth.recorded_at_utc) === null
    || (auth.campaign_id !== undefined && !CAMPAIGN_IDS.includes(auth.campaign_id)))) {
    throw new MissionCenterAdapterError("MISSION_STATE_INVALID");
  }
  if (record !== null && (typeof record !== "object" || Array.isArray(record)
    || !VALID_MISSION_STATES.has(record.status)
    || (record.campaign_id !== undefined && !CAMPAIGN_IDS.includes(record.campaign_id))
    || (record.receipt !== undefined && typeof record.receipt !== "string")
    || (record.started_at_utc !== undefined && normalizeMissionTime(record.started_at_utc) === null)
    || (record.completed_at_utc !== undefined && normalizeMissionTime(record.completed_at_utc) === null))) {
    throw new MissionCenterAdapterError("MISSION_STATE_INVALID");
  }
  if (record && auth && record.receipt !== auth.receipt) throw new MissionCenterAdapterError("MISSION_AUTHORIZATION_MISMATCH");
  if (auth?.campaign_id === CORE_ACCEPTANCE_CAMPAIGN_ID
    && !auth.receipt.startsWith(`${CORE_ACCEPTANCE_CAMPAIGN_ID} `)) {
    throw new MissionCenterAdapterError("MISSION_AUTHORIZATION_MISMATCH");
  }
  if (record?.campaign_id && auth?.campaign_id && record.campaign_id !== auth.campaign_id) {
    throw new MissionCenterAdapterError("MISSION_AUTHORIZATION_MISMATCH");
  }

  const checkpoint = record?.last_checkpoint ?? null;
  if (checkpoint !== null && (typeof checkpoint !== "object" || Array.isArray(checkpoint)
    || checkpoint.id !== missionId || normalizeMissionTime(checkpoint.at_utc) === null)) {
    throw new MissionCenterAdapterError("MISSION_STATE_INVALID");
  }
  const checkpointNote = sanitizeCheckpointNote(checkpoint?.note);
  if (missionId === "QO-FW001") {
    if (auth !== null || record !== null) throw new MissionCenterAdapterError("MISSION_STATE_INVALID");
    const reportStatus = typeof reportDeclaredStatus === "string" && ["PASS", "PARTIAL", "BLOCKED", "FAIL", "NOT_RUN"].includes(reportDeclaredStatus) ? reportDeclaredStatus : "UNKNOWN";
    return {
      mission_id: missionId,
      title: metadata.title,
      dependencies: metadata.dependencies,
      state: reportStatus,
      state_source: "MISSION_REPORT_DECLARATION",
      campaign_id: FULL_WEB_CAMPAIGN_ID,
      authorization_status: "INSTRUCTION_ATTACHED",
      authorization_campaign_id: FULL_WEB_CAMPAIGN_ID,
      authorization_recorded_at_utc: null,
      started_at_utc: null,
      completed_at_utc: null,
      last_checkpoint_at_utc: null,
      last_checkpoint_note: null,
      metadata_sha256: metadataSha,
      checkpoint_sha256: null,
      report_id: missionId,
    };
  }
  const authorizationStatus = auth === null ? "NOT_RECORDED" : "RECORDED";
  const stateSource = record === null ? "MISSION_DECLARED_DEFAULT" : "MISSIONCTL_RUNTIME";
  return {
    mission_id: missionId,
    title: metadata.title,
    dependencies: metadata.dependencies,
    state: record?.status ?? metadata.initial_status,
    state_source: stateSource,
    campaign_id: record?.campaign_id ?? null,
    authorization_status: authorizationStatus,
    authorization_campaign_id: auth?.campaign_id ?? null,
    authorization_recorded_at_utc: normalizeMissionTime(auth?.recorded_at_utc),
    started_at_utc: normalizeMissionTime(record?.started_at_utc),
    completed_at_utc: normalizeMissionTime(record?.completed_at_utc),
    last_checkpoint_at_utc: normalizeMissionTime(checkpoint?.at_utc),
    last_checkpoint_note: checkpointNote,
    metadata_sha256: metadataSha,
    checkpoint_sha256: checkpoint ? sha256(Buffer.from(JSON.stringify(checkpoint), "utf8")) : null,
    report_id: missionId,
  };
}

/** @param {string} repoRoot @param {string} [checkedAt] @returns {Promise<any>} */
export async function readMissionCenterSnapshotAtRoot(repoRoot, checkedAt = new Date().toISOString()) {
  let validCheckTime = false;
  try {
    validCheckTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(checkedAt)
      && new Date(checkedAt).toISOString() === checkedAt;
  } catch {
    validCheckTime = false;
  }
  if (!validCheckTime) {
    throw new MissionCenterAdapterError("MISSION_CHECK_TIME_INVALID");
  }
  const [diagnosticsFile, foundationFile, replayFile, coreAcceptanceFile, fullWebFile, runtimeFile] = await Promise.all([
    readFixedFile(repoRoot, "campaigns/diagnostics.json"),
    readFixedFile(repoRoot, "campaigns/foundation.json"),
    readFixedFile(repoRoot, "campaigns/replay-research.json"),
    readFixedFile(repoRoot, "campaigns/core-acceptance.json"),
    readFixedFile(repoRoot, "campaigns/full-web-completion.json"),
    readFixedFile(repoRoot, ".harness_runtime/mission_state.json", { optional: true }),
  ]);
  if (diagnosticsFile === null || foundationFile === null || replayFile === null || coreAcceptanceFile === null || fullWebFile === null) throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  validateCampaign(parseJson(diagnosticsFile.text, "MISSION_CAMPAIGN_INVALID"), DIAGNOSTICS_CAMPAIGN_ID);
  const foundation = validateCampaign(parseJson(foundationFile.text, "MISSION_CAMPAIGN_INVALID"), DEFAULT_CAMPAIGN_ID);
  const replay = validateCampaign(parseJson(replayFile.text, "MISSION_CAMPAIGN_INVALID"), REPLAY_CAMPAIGN_ID);
  const coreAcceptance = validateCampaign(parseJson(coreAcceptanceFile.text, "MISSION_CAMPAIGN_INVALID"), CORE_ACCEPTANCE_CAMPAIGN_ID);
  const fullWeb = validateCampaign(parseJson(fullWebFile.text, "MISSION_CAMPAIGN_INVALID"), FULL_WEB_CAMPAIGN_ID);
  if (LEGACY_TRACKED_MISSION_IDS.some((id, index) => foundation.missions[index] !== id)
    || foundation.missions.length !== LEGACY_TRACKED_MISSION_IDS.length) {
    throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  }
  if (replay.missions.length !== 1 || replay.missions[0] !== "QO-M060") {
    throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  }
  if (coreAcceptance.missions.length !== 1 || coreAcceptance.missions[0] !== "QO-M070") {
    throw new MissionCenterAdapterError("MISSION_CAMPAIGN_INVALID");
  }

  let state = null;
  let runtimeState;
  if (runtimeFile === null) {
    runtimeState = {
      availability: "UNKNOWN",
      history_campaign_id: null,
      paused: null,
      source_sha256: null,
      reason_code: "MISSION_STATE_NOT_FOUND",
    };
  } else {
    state = parseJson(runtimeFile.text, "MISSION_STATE_INVALID");
    if (state === null || typeof state !== "object" || Array.isArray(state)
      || state.campaign_id !== DEFAULT_CAMPAIGN_ID
      || typeof state.paused !== "boolean"
      || state.authorizations === null || typeof state.authorizations !== "object" || Array.isArray(state.authorizations)
      || state.missions === null || typeof state.missions !== "object" || Array.isArray(state.missions)
      || !Array.isArray(state.checkpoints) || state.checkpoints.length > 2000) {
      throw new MissionCenterAdapterError("MISSION_STATE_INVALID");
    }
    runtimeState = {
      availability: "AVAILABLE",
      history_campaign_id: state.campaign_id,
      paused: state.paused,
      source_sha256: runtimeFile.sha256,
      reason_code: null,
    };
  }

  const reportIndex = await readReportingIndexAtRoot(repoRoot, checkedAt);
  const missions = await Promise.all(TRACKED_MISSION_IDS.map(async (missionId) => {
    const { metadata, sha256: metadataSha } = await readMetadata(repoRoot, missionId);
    const reportDeclaredStatus = reportIndex.reports.find((report) => report.id === missionId)?.declared_status ?? null;
    return parseMissionRecord(missionId, metadata, metadataSha, state, reportDeclaredStatus);
  }));
  const currentMissionAuthorization = state?.authorizations?.["QO-M070"];
  const currentReplayAuthorization = state?.authorizations?.["QO-M060"];
  const selectedCampaign = currentMissionAuthorization?.campaign_id === CORE_ACCEPTANCE_CAMPAIGN_ID
    ? coreAcceptance
    : currentReplayAuthorization?.campaign_id === REPLAY_CAMPAIGN_ID ? replay : fullWeb;
  const selectedCampaignFile = selectedCampaign === coreAcceptance ? coreAcceptanceFile : selectedCampaign === replay ? replayFile : fullWebFile;
  const m070InScope = selectedCampaign === coreAcceptance;
  const fullWebInScope = selectedCampaign === fullWeb;
  const snapshot = {
    schema_version: MISSION_CENTER_SCHEMA,
    checked_at_utc: checkedAt,
    campaign: {
      campaign_id: selectedCampaign.campaign_id,
      declared_status: selectedCampaign.status,
      owner_authorized: selectedCampaign.owner_authorized,
      mission_ids: selectedCampaign.missions,
      max_heavy_concurrency: selectedCampaign.max_heavy_concurrency,
      metadata_sha256: selectedCampaignFile.sha256,
    },
    runtime_state: runtimeState,
    missions,
    next_mission: {
      mission_id: fullWebInScope ? "QO-FW001" : "QO-M070",
      readiness: m070InScope || fullWebInScope ? "IN_SCOPE" : "OUT_OF_SCOPE",
      authorization_status: m070InScope ? "RECORDED" : fullWebInScope ? "INSTRUCTION_ATTACHED" : "NOT_AUTHORIZED_BY_CURRENT_RECEIPT",
      reason_code: m070InScope ? "OWNER_RECEIPT_RECORDED" : fullWebInScope ? "OWNER_INSTRUCTION_REFERENCE_RECORDED" : "CURRENT_CAMPAIGN_SCOPE_ENDS_AT_QO-M060",
    },
  };
  try {
    return validateMissionCenterSnapshot(snapshot);
  } catch (error) {
    if (error instanceof MissionCenterAdapterError) throw error;
    throw new MissionCenterAdapterError("MISSION_SNAPSHOT_INVALID");
  }
}

/** @returns {Promise<any>} */
export async function readMissionCenterSnapshot() {
  return readMissionCenterSnapshotAtRoot(FIXED_ROOT);
}
