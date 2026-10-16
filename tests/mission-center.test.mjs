import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { readMissionCenterSnapshotAtRoot, MissionCenterAdapterError } from "../src/lib/mission-center-adapter.js";
import { validateMissionCenterSnapshot, MissionCenterContractError } from "../src/lib/mission-center-contract.js";

const CHECKED_AT = "2026-10-16T05:00:00.000Z";
const MISSION_IDS = ["QO-M000", "QO-M010", "QO-M020", "QO-M030", "QO-M040", "QO-M050", "QO-M060", "QO-M070", "QO-FW001"];

async function writeJson(path, value) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(value, null, 2), "utf8");
}

async function createFixture(t, runtimeState = undefined) {
  const root = await mkdtemp(join(tmpdir(), "qo-mission-fixture-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const projectRoot = new URL("..", import.meta.url);
  for (const campaignName of ["diagnostics.json", "foundation.json", "replay-research.json", "core-acceptance.json", "full-web-completion.json"]) {
    const source = await readFile(new URL(`campaigns/${campaignName}`, projectRoot), "utf8");
    await writeJson(join(root, "campaigns", campaignName), JSON.parse(source));
  }
  for (const missionId of MISSION_IDS) {
    const source = await readFile(new URL(`missions/${missionId}/mission.json`, projectRoot), "utf8");
    await writeJson(join(root, "missions", missionId, "mission.json"), JSON.parse(source));
  }
  await writeFile(join(root, "missions", "QO-FW001", "MISSION_REPORT.md"), "# Full Web V1\n\nStatus: **PARTIAL**\n\nFixture report only.\n", "utf8");
  if (runtimeState !== undefined) await writeJson(join(root, ".harness_runtime", "mission_state.json"), runtimeState);
  return root;
}

function runtimeFixture() {
  const receipt = "QO-DIAGNOSTICS-001 owner receipt test only";
  const replayReceipt = "QO-REPLAY-RESEARCH-001 owner receipt test only";
  return {
    campaign_id: "QO-FOUNDATION-001",
    paused: false,
    authorizations: {
      "QO-M040": { receipt: "legacy M040 receipt string", recorded_at_utc: "2026-10-15T22:24:38+00:00" },
      "QO-M050": { receipt, campaign_id: "QO-DIAGNOSTICS-001", recorded_at_utc: "2026-10-16T04:10:00+00:00" },
      "QO-M060": { receipt: replayReceipt, campaign_id: "QO-REPLAY-RESEARCH-001", recorded_at_utc: "2026-10-16T05:10:00+00:00" },
    },
    missions: {
      "QO-M040": { status: "PASS", receipt: "legacy M040 receipt string", started_at_utc: "2026-10-15T22:24:40+00:00", completed_at_utc: "2026-10-15T22:45:30+00:00" },
      "QO-M050": { status: "RUNNING", campaign_id: "QO-DIAGNOSTICS-001", receipt, started_at_utc: "2026-10-16T04:10:01+00:00", last_checkpoint: { id: "QO-M050", at_utc: "2026-10-16T04:11:00+00:00", note: "bounded fixture checkpoint" } },
      "QO-M060": { status: "RUNNING", campaign_id: "QO-REPLAY-RESEARCH-001", receipt: replayReceipt, started_at_utc: "2026-10-16T05:10:01+00:00", last_checkpoint: { id: "QO-M060", campaign_id: "QO-REPLAY-RESEARCH-001", at_utc: "2026-10-16T05:11:00+00:00", note: "source-blocked contract checkpoint" } },
    },
    checkpoints: [],
  };
}

test("mission center exposes the attached Full Web task scope and unknown when runtime metadata is absent", async (t) => {
  const root = await createFixture(t);
  const snapshot = await readMissionCenterSnapshotAtRoot(root, CHECKED_AT);
  assert.equal(snapshot.schema_version, "qo.mission-center.v2");
  assert.equal(snapshot.checked_at_utc, CHECKED_AT);
  assert.equal(snapshot.campaign.campaign_id, "QO-FULL-WEB-COMPLETION-001");
  assert.equal(snapshot.campaign.owner_authorized, false);
  assert.deepEqual(snapshot.campaign.mission_ids, ["QO-FW001"]);
  assert.equal(snapshot.runtime_state.availability, "UNKNOWN");
  assert.equal(snapshot.missions.length, 9);
  assert.equal(snapshot.missions[6].state, "PLANNED");
  assert.equal(snapshot.missions[6].state_source, "MISSION_DECLARED_DEFAULT");
  assert.equal(snapshot.missions[6].authorization_status, "NOT_RECORDED");
  assert.equal(snapshot.missions[8].state, "PARTIAL");
  assert.equal(snapshot.missions[8].state_source, "MISSION_REPORT_DECLARATION");
  assert.equal(snapshot.missions[8].authorization_status, "INSTRUCTION_ATTACHED");
  assert.equal(snapshot.missions[8].authorization_recorded_at_utc, null);
  assert.equal(snapshot.next_mission.mission_id, "QO-FW001");
  assert.equal(snapshot.next_mission.readiness, "IN_SCOPE");
});

test("mission center preserves history and labels new campaign identity without inferring agent execution", async (t) => {
  const root = await createFixture(t, runtimeFixture());
  const snapshot = await readMissionCenterSnapshotAtRoot(root, CHECKED_AT);
  assert.equal(snapshot.runtime_state.availability, "AVAILABLE");
  assert.equal(snapshot.runtime_state.history_campaign_id, "QO-FOUNDATION-001");
  assert.equal(snapshot.missions[4].state, "PASS");
  assert.equal(snapshot.missions[4].campaign_id, null);
  assert.equal(snapshot.missions[4].authorization_status, "RECORDED");
  assert.equal(snapshot.missions[4].authorization_campaign_id, null);
  assert.equal(snapshot.missions[5].state, "RUNNING");
  assert.equal(snapshot.missions[5].authorization_campaign_id, "QO-DIAGNOSTICS-001");
  assert.equal(snapshot.missions[5].last_checkpoint_note, "bounded fixture checkpoint");
  assert.equal(snapshot.missions[6].state, "RUNNING");
  assert.equal(snapshot.missions[6].campaign_id, "QO-REPLAY-RESEARCH-001");
  assert.equal(snapshot.missions[6].authorization_campaign_id, "QO-REPLAY-RESEARCH-001");
  assert.equal(snapshot.missions[6].last_checkpoint_note, "source-blocked contract checkpoint");
  assert.match(snapshot.runtime_state.source_sha256, /^[0-9a-f]{64}$/);
  assert.match(snapshot.missions[6].metadata_sha256, /^[0-9a-f]{64}$/);
  assert.equal(snapshot.missions[6].started_at_utc, "2026-10-16T05:10:01.000Z");
  assert.equal(snapshot.missions[6].report_id, "QO-M060");
  assert.equal(JSON.stringify(snapshot).includes(receiptText(runtimeFixture())), false);
  assert.equal(JSON.stringify(snapshot).includes("QO-REPLAY-RESEARCH-001 owner receipt test only"), false);
  assert.equal(JSON.stringify(snapshot).includes("token"), false);
});

test("mission center reflects the separately authorized M070 campaign and preserves replay PARTIAL", async (t) => {
  const state = runtimeFixture();
  const receipt = "QO-CORE-ACCEPTANCE-001 owner receipt test only";
  state.authorizations["QO-M070"] = {
    receipt,
    campaign_id: "QO-CORE-ACCEPTANCE-001",
    recorded_at_utc: "2026-10-16T06:00:00+00:00",
  };
  state.missions["QO-M060"] = {
    status: "PARTIAL",
    campaign_id: "QO-REPLAY-RESEARCH-001",
    receipt: "QO-REPLAY-RESEARCH-001 owner receipt test only",
    started_at_utc: "2026-10-16T05:10:01+00:00",
    completed_at_utc: "2026-10-16T05:49:26+00:00",
  };
  state.missions["QO-M070"] = {
    status: "RUNNING",
    campaign_id: "QO-CORE-ACCEPTANCE-001",
    receipt,
    started_at_utc: "2026-10-16T06:00:01+00:00",
  };
  const root = await createFixture(t, state);
  const snapshot = await readMissionCenterSnapshotAtRoot(root, CHECKED_AT);
  assert.equal(snapshot.campaign.campaign_id, "QO-CORE-ACCEPTANCE-001");
  assert.deepEqual(snapshot.campaign.mission_ids, ["QO-M070"]);
  assert.equal(snapshot.missions.length, 9);
  assert.equal(snapshot.missions[6].state, "PARTIAL");
  assert.equal(snapshot.missions[7].state, "RUNNING");
  assert.equal(snapshot.missions[7].authorization_campaign_id, "QO-CORE-ACCEPTANCE-001");
  assert.equal(snapshot.next_mission.readiness, "IN_SCOPE");
  assert.equal(snapshot.next_mission.authorization_status, "RECORDED");
});

test("mission center reads changed allowlisted metadata as new bytes and fails malformed state closed", async (t) => {
  const root = await createFixture(t, runtimeFixture());
  const before = await readMissionCenterSnapshotAtRoot(root, CHECKED_AT);
  const path = join(root, "missions", "QO-M050", "mission.json");
  const metadata = JSON.parse(await readFile(path, "utf8"));
  metadata.title = "Changed local fixture title";
  await writeJson(path, metadata);
  const after = await readMissionCenterSnapshotAtRoot(root, CHECKED_AT);
  assert.notEqual(after.missions[5].metadata_sha256, before.missions[5].metadata_sha256);
  assert.equal(after.missions[5].metadata_sha256, createHash("sha256").update(await readFile(path)).digest("hex"));

  await writeFile(join(root, ".harness_runtime", "mission_state.json"), "{ malformed", "utf8");
  await assert.rejects(() => readMissionCenterSnapshotAtRoot(root, CHECKED_AT), (error) => error instanceof MissionCenterAdapterError && error.code === "MISSION_STATE_INVALID");
});

test("mission center rejects impossible calendar dates in runtime metadata", async (t) => {
  const root = await createFixture(t, runtimeFixture());
  const state = runtimeFixture();
  state.missions["QO-M050"].started_at_utc = "2026-02-30T04:10:01Z";
  await writeJson(join(root, ".harness_runtime", "mission_state.json"), state);
  await assert.rejects(() => readMissionCenterSnapshotAtRoot(root, CHECKED_AT), (error) => error instanceof MissionCenterAdapterError && error.code === "MISSION_STATE_INVALID");
});

test("mission center rejects campaign authorization and mission receipt conflicts", async (t) => {
  const root = await createFixture(t, runtimeFixture());
  const campaignPath = join(root, "campaigns", "diagnostics.json");
  const campaign = JSON.parse(await readFile(campaignPath, "utf8"));
  campaign.owner_authorized = true;
  await writeJson(campaignPath, campaign);
  await assert.rejects(() => readMissionCenterSnapshotAtRoot(root, CHECKED_AT), (error) => error instanceof MissionCenterAdapterError && error.code === "MISSION_CAMPAIGN_INVALID");

  campaign.owner_authorized = false;
  await writeJson(campaignPath, campaign);
  const state = runtimeFixture();
  state.missions["QO-M050"].receipt = "different receipt";
  await writeJson(join(root, ".harness_runtime", "mission_state.json"), state);
  await assert.rejects(() => readMissionCenterSnapshotAtRoot(root, CHECKED_AT), (error) => error instanceof MissionCenterAdapterError && error.code === "MISSION_AUTHORIZATION_MISMATCH");
});

test("mission center rejects a replay manifest that adds QO-M070", async (t) => {
  const root = await createFixture(t);
  const campaignPath = join(root, "campaigns", "replay-research.json");
  const campaign = JSON.parse(await readFile(campaignPath, "utf8"));
  campaign.missions = ["QO-M060", "QO-M070"];
  await writeJson(campaignPath, campaign);
  await assert.rejects(() => readMissionCenterSnapshotAtRoot(root, CHECKED_AT), (error) => error instanceof MissionCenterAdapterError && error.code === "MISSION_CAMPAIGN_INVALID");
});

test("mission center rejects a core acceptance manifest expanded beyond M070", async (t) => {
  const root = await createFixture(t);
  const campaignPath = join(root, "campaigns", "core-acceptance.json");
  const campaign = JSON.parse(await readFile(campaignPath, "utf8"));
  campaign.missions = ["QO-M070", "QO-M060"];
  await writeJson(campaignPath, campaign);
  await assert.rejects(() => readMissionCenterSnapshotAtRoot(root, CHECKED_AT), (error) => error instanceof MissionCenterAdapterError && error.code === "MISSION_CAMPAIGN_INVALID");
  const validCampaign = JSON.parse(await readFile(new URL("../campaigns/core-acceptance.json", import.meta.url), "utf8"));
  for (const mutation of [
    { max_read_only_subagents: 3 },
    { max_wall_minutes_proposal: 121 },
    { stop_on_owner_gate: false },
    { allow_replay_data_access: true },
  ]) {
    await writeJson(campaignPath, { ...validCampaign, ...mutation });
    await assert.rejects(() => readMissionCenterSnapshotAtRoot(root, CHECKED_AT), (error) => error instanceof MissionCenterAdapterError && error.code === "MISSION_CAMPAIGN_INVALID");
  }
});

test("mission center binds QO-FW001 to its fixed instruction reference and policy manifest", async (t) => {
  const root = await createFixture(t);
  const missionPath = join(root, "missions", "QO-FW001", "mission.json");
  const mission = JSON.parse(await readFile(missionPath, "utf8"));
  mission.owner_instruction_reference = "codex-attachment:unrelated";
  await writeJson(missionPath, mission);
  await assert.rejects(() => readMissionCenterSnapshotAtRoot(root, CHECKED_AT), (error) => error instanceof MissionCenterAdapterError && error.code === "MISSION_METADATA_INVALID");

  const validMission = JSON.parse(await readFile(new URL("../missions/QO-FW001/mission.json", import.meta.url), "utf8"));
  await writeJson(missionPath, validMission);
  const campaignPath = join(root, "campaigns", "full-web-completion.json");
  const campaign = JSON.parse(await readFile(campaignPath, "utf8"));
  campaign.extra_authority = true;
  await writeJson(campaignPath, campaign);
  await assert.rejects(() => readMissionCenterSnapshotAtRoot(root, CHECKED_AT), (error) => error instanceof MissionCenterAdapterError && error.code === "MISSION_CAMPAIGN_INVALID");
});

test("mission center contract rejects fabricated runtime metrics and changed next-mission scope", async (t) => {
  const root = await createFixture(t, runtimeFixture());
  const snapshot = await readMissionCenterSnapshotAtRoot(root, CHECKED_AT);
  const withTokens = structuredClone(snapshot);
  withTokens.token_usage = 0;
  assert.throws(() => validateMissionCenterSnapshot(withTokens), (error) => error instanceof MissionCenterContractError);
  const unlocked = structuredClone(snapshot);
  unlocked.next_mission.readiness = "READY";
  assert.throws(() => validateMissionCenterSnapshot(unlocked), (error) => error instanceof MissionCenterContractError);
});

function receiptText(state) {
  return state.authorizations["QO-M050"].receipt;
}
