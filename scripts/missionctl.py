#!/usr/bin/env python3
"""Metadata-only local mission tracker. Does not launch agents or touch trade engines."""
from __future__ import annotations

import argparse
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
VALID_FINAL = {"PASS", "PARTIAL", "BLOCKED", "FAIL", "CANCELLED"}
DEFAULT_CAMPAIGN_ID = "QO-FOUNDATION-001"
CAMPAIGN_MANIFESTS = {
    DEFAULT_CAMPAIGN_ID: "foundation.json",
    "QO-DIAGNOSTICS-001": "diagnostics.json",
    "QO-REPLAY-RESEARCH-001": "replay-research.json",
    "QO-CORE-ACCEPTANCE-001": "core-acceptance.json",
}
MISSION_ID_PATTERN = re.compile(r"QO-M\d{3}\Z")


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def write_atomic(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp = tempfile.mkstemp(prefix=".qo-", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
            f.flush()
            os.fsync(f.fileno())
        os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def load(root: Path, campaign_id: str = DEFAULT_CAMPAIGN_ID) -> tuple[dict, dict]:
    manifest_name = CAMPAIGN_MANIFESTS.get(campaign_id)
    if manifest_name is None:
        raise ValueError("unknown campaign identity")
    campaign = read_json(root / "campaigns" / manifest_name)
    if not isinstance(campaign, dict) or campaign.get("campaign_id") != campaign_id:
        raise ValueError("campaign manifest identity mismatch")
    names = campaign.get("missions")
    if not isinstance(names, list) or not names or not all(
        isinstance(name, str) and MISSION_ID_PATTERN.fullmatch(name) for name in names
    ):
        raise ValueError("campaign mission list is malformed")
    if len(names) != len(set(names)):
        raise ValueError("duplicate mission IDs")
    if campaign.get("owner_authorized") is not False:
        raise ValueError("campaign manifest cannot grant owner authorization")
    if campaign_id == "QO-DIAGNOSTICS-001":
        if names != ["QO-M050"]:
            raise ValueError("Diagnostics campaign is restricted to QO-M050")
        if (campaign.get("status") != "PLANNED"
            or campaign.get("max_heavy_concurrency") != 1
            or any(campaign.get(key) is not False for key in (
                "allow_live_orders",
                "allow_source_engine_edits",
                "allow_protected_datasets",
                "allow_paper_promotion",
                "allow_public_deploy",
            ))):
            raise ValueError("Diagnostics campaign contains an unsafe capability or policy")
    if campaign_id == "QO-REPLAY-RESEARCH-001":
        if names != ["QO-M060"]:
            raise ValueError("Replay Research campaign is restricted to QO-M060")
        if (campaign.get("status") != "PLANNED"
            or campaign.get("max_heavy_concurrency") != 1
            or any(campaign.get(key) is not False for key in (
                "allow_live_orders",
                "allow_source_engine_edits",
                "allow_protected_datasets",
                "allow_paper_promotion",
                "allow_public_deploy",
            ))):
            raise ValueError("Replay Research campaign contains an unsafe capability or policy")
    if campaign_id == "QO-CORE-ACCEPTANCE-001":
        if names != ["QO-M070"]:
            raise ValueError("Core Acceptance campaign is restricted to QO-M070")
        if (campaign.get("status") != "PLANNED"
            or campaign.get("max_heavy_concurrency") != 1
            or campaign.get("max_read_only_subagents") != 2
            or campaign.get("max_wall_minutes_proposal") != 120
            or campaign.get("stop_on_owner_gate") is not True
            or any(campaign.get(key) is not False for key in (
                "allow_live_orders",
                "allow_source_engine_edits",
                "allow_protected_datasets",
                "allow_paper_promotion",
                "allow_public_deploy",
                "allow_replay_data_access",
            ))):
            raise ValueError("Core Acceptance campaign contains an unsafe capability or policy")
    missions = {}
    for name in names:
        mission = read_json(root / "missions" / name / "mission.json")
        if not isinstance(mission, dict) or mission.get("mission_id") != name:
            raise ValueError(f"mission identity mismatch: {name}")
        dependencies = mission.get("dependencies")
        if not isinstance(dependencies, list) or not all(
            isinstance(dependency, str) and MISSION_ID_PATTERN.fullmatch(dependency)
            for dependency in dependencies
        ):
            raise ValueError(f"mission dependencies are malformed: {name}")
        missions[name] = mission
    return campaign, missions


def read_state(root: Path, campaign: dict) -> dict:
    path = root / ".harness_runtime" / "mission_state.json"
    if path.exists():
        state = read_json(path)
        if (not isinstance(state, dict)
            or state.get("campaign_id") != DEFAULT_CAMPAIGN_ID
            or not isinstance(state.get("paused"), bool)
            or not isinstance(state.get("authorizations"), dict)
            or not isinstance(state.get("missions"), dict)
            or not isinstance(state.get("checkpoints"), list)):
            raise ValueError("mission runtime state is malformed or has an unexpected history identity")
        return state
    return {"campaign_id": DEFAULT_CAMPAIGN_ID, "paused": False,
            "authorizations": {}, "missions": {}, "checkpoints": []}


def mission_campaign_id(record: dict) -> str | None:
    """Return only an explicit per-record campaign label; legacy records stay unknown."""
    campaign_id = record.get("campaign_id")
    return campaign_id if isinstance(campaign_id, str) else None


def mission_status(state: dict, mid: str) -> str:
    return state.get("missions", {}).get(mid, {}).get("status", "PLANNED")


def ready(campaign: dict, missions: dict, state: dict) -> list[str]:
    if state.get("paused"):
        return []
    result=[]
    for mid in campaign["missions"]:
        if mission_status(state, mid) != "PLANNED":
            continue
        if all(mission_status(state, dep) == "PASS" for dep in missions[mid]["dependencies"]):
            result.append(mid)
    return result


def report_verified(path: Path, mid: str, receipt: str) -> None:
    if not path.is_file():
        raise ValueError("required mission report does not exist")
    text = path.read_text(encoding="utf-8")
    if mid not in text:
        raise ValueError("report does not identify the mission")
    if receipt not in text:
        raise ValueError("report is missing the owner authorization receipt")
    required = ["Tests and observed results", "Evidence files/SHAs", "Repo branch / HEAD"]
    if not all(x in text for x in required):
        raise ValueError("required verification headings absent")
    for marker in ["Status: **NOT_RUN**", "Tests and observed results: NOT_RUN", "Evidence files/SHAs: NONE", "Repo branch / HEAD: UNKNOWN"]:
        if marker in text:
            raise ValueError(f"report is still an unverified template: {marker}")
    # This is a document-completeness check, not independent scientific/operational verification.


def execute(root: Path, args: argparse.Namespace) -> str:
    campaign_id = getattr(args, "campaign_id", None) or DEFAULT_CAMPAIGN_ID
    campaign, missions = load(root, campaign_id)
    state=read_state(root, campaign)
    mid=getattr(args,"id",None)
    if mid and mid not in missions:
        raise ValueError(f"unknown mission: {mid}")
    cmd=args.action
    if cmd == "status":
        lines=[f"Campaign selection: {campaign['campaign_id']} — metadata only, no automatic agent execution",
               f"Shared mission history: {state['campaign_id']}; paused: {state['paused']}; Heavy concurrency policy: {campaign['max_heavy_concurrency']}"]
        for key in campaign["missions"]:
            has_authorization = key in state["authorizations"]
            receipt_campaign_id = (
                mission_campaign_id(state["authorizations"][key])
                if has_authorization else None
            )
            lines.append(
                f"{key}: {mission_status(state,key)} | deps: {', '.join(missions[key]['dependencies']) or '-'} | "
                f"owner receipt: {'YES' if has_authorization else 'NO'} | "
                f"receipt campaign: {receipt_campaign_id if receipt_campaign_id is not None else 'UNKNOWN'}"
            )
        return "\n".join(lines)
    if cmd == "next":
        can=ready(campaign, missions, state)
        return "Dependency-ready proposals (require owner authorization): " + (", ".join(can) if can else "NONE")
    if cmd == "authorize":
        if state["paused"]:
            raise ValueError("STOP active: resume explicitly before new actions")
        if not args.receipt or len(args.receipt.strip()) < 8:
            raise ValueError("provide an external, owner-approved receipt identifier (min 8 chars)")
        receipt = args.receipt.strip()
        if not receipt.startswith(campaign["campaign_id"] + " "):
            raise ValueError("authorization receipt campaign identity does not match selected campaign")
        # This records an operator assertion, NOT an identity verification.
        state["authorizations"][mid] = {
            "receipt": receipt,
            "campaign_id": campaign["campaign_id"],
            "recorded_at_utc": now(),
        }
        msg=f"Recorded asserted owner receipt for {mid}; this is NOT verified by the CLI."
    elif cmd == "start":
        if state["paused"]:
            raise ValueError("STOP active")
        if mid not in ready(campaign, missions, state):
            raise ValueError("mission not dependency-ready, or already started/final")
        authorization = state["authorizations"].get(mid)
        if not isinstance(authorization, dict) or not isinstance(authorization.get("receipt"), str):
            raise ValueError("owner receipt absent; no authorization assumed")
        if mission_campaign_id(authorization) != campaign["campaign_id"]:
            raise ValueError("owner receipt was recorded for a different campaign identity")
        state["missions"][mid] = {
            "status": "RUNNING",
            "campaign_id": campaign["campaign_id"],
            "started_at_utc": now(),
            "receipt": authorization["receipt"],
            "last_checkpoint": None,
        }
        msg=f"{mid}: RUNNING recorded (does not launch Codex or trade software)."
    elif cmd == "checkpoint":
        if mission_status(state, mid) not in {"RUNNING", "VERIFYING"}:
            raise ValueError("mission must be active before checkpoint")
        if mission_campaign_id(state["missions"].get(mid, {})) != campaign["campaign_id"]:
            raise ValueError("mission belongs to a different campaign identity")
        if not args.note or not args.note.strip():
            raise ValueError("checkpoint note required")
        entry={"id":mid,"campaign_id":campaign["campaign_id"],"at_utc":now(),"note":args.note.strip()[:2000]}
        state["checkpoints"].append(entry)
        state["missions"][mid]["last_checkpoint"]=entry
        msg=f"Checkpoint recorded for {mid}."
    elif cmd == "verify":
        if mission_status(state, mid)!="RUNNING":
            raise ValueError("mission must be RUNNING")
        if mission_campaign_id(state["missions"].get(mid, {})) != campaign["campaign_id"]:
            raise ValueError("mission belongs to a different campaign identity")
        state["missions"][mid]["status"]="VERIFYING"
        msg=f"{mid}: VERIFYING (no tests run automatically)."
    elif cmd == "complete":
        if mission_status(state, mid)!="VERIFYING":
            raise ValueError("mission must be VERIFYING")
        if args.status not in VALID_FINAL:
            raise ValueError("unknown final status")
        if mission_campaign_id(state["missions"].get(mid, {})) != campaign["campaign_id"]:
            raise ValueError("mission belongs to a different campaign identity")
        authorization = state["authorizations"].get(mid)
        if not isinstance(authorization, dict) or mission_campaign_id(authorization) != campaign["campaign_id"]:
            raise ValueError("owner receipt was recorded for a different campaign identity")
        receipt=state["missions"][mid]["receipt"]
        report_verified(root/"missions"/mid/"MISSION_REPORT.md", mid, receipt)
        state["missions"][mid]["status"]=args.status
        state["missions"][mid]["completed_at_utc"]=now()
        msg=f"{mid}: {args.status} recorded from non-template report; independent evidence review still required."
    elif cmd == "stop":
        state["paused"]=True
        state["paused_at_utc"]=now()
        msg="Campaign PAUSED. No external agent process has been stopped by this metadata-only script."
    elif cmd == "resume":
        if not state["paused"]:
            raise ValueError("campaign isn't paused")
        if not args.receipt or len(args.receipt.strip())<8:
            raise ValueError("explicit owner resume receipt required")
        state["paused"]=False
        state["resume_receipt"]={"receipt":args.receipt,"at_utc":now()}
        msg="Campaign metadata unpaused; verify source Git and gates before any agent resume."
    else:
        raise ValueError(f"unsupported command: {cmd}")
    write_atomic(root/".harness_runtime"/"mission_state.json",state)
    return msg


def main() -> int:
    p=argparse.ArgumentParser(description=__doc__)
    sub=p.add_subparsers(dest="action", required=True)
    for name in ["status","next","stop","resume"]:
        parser=sub.add_parser(name)
        parser.add_argument("--campaign-id", choices=sorted(CAMPAIGN_MANIFESTS), default=DEFAULT_CAMPAIGN_ID)
        if name=="resume":parser.add_argument("--receipt",required=True)
    for name in ["authorize","start","checkpoint","verify","complete"]:
        parser=sub.add_parser(name)
        parser.add_argument("id")
        parser.add_argument("--campaign-id", choices=sorted(CAMPAIGN_MANIFESTS), default=DEFAULT_CAMPAIGN_ID)
        if name=="authorize":parser.add_argument("--receipt",required=True)
        if name=="checkpoint":parser.add_argument("--note",required=True)
        if name=="complete":parser.add_argument("--status",required=True,choices=sorted(VALID_FINAL))
    args=p.parse_args()
    try:
        print(execute(ROOT,args));return 0
    except (ValueError,KeyError,AssertionError,OSError,TypeError,json.JSONDecodeError) as exc:
        print("ERROR:",exc,file=sys.stderr);return 2

if __name__=="__main__":
    raise SystemExit(main())
