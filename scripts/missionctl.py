#!/usr/bin/env python3
"""Metadata-only local mission tracker. Does not launch agents or touch trade engines."""
from __future__ import annotations

import argparse
import json
import os
from datetime import datetime, timezone
from pathlib import Path
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
VALID_FINAL = {"PASS", "PARTIAL", "BLOCKED", "FAIL", "CANCELLED"}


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


def load(root: Path) -> tuple[dict, dict]:
    campaign = read_json(root / "campaigns" / "foundation.json")
    names = campaign["missions"]
    assert len(names) == len(set(names)), "duplicate mission IDs"
    missions = {name: read_json(root / "missions" / name / "mission.json") for name in names}
    return campaign, missions


def read_state(root: Path, campaign: dict) -> dict:
    path = root / ".harness_runtime" / "mission_state.json"
    if path.exists():
        return read_json(path)
    return {"campaign_id": campaign["campaign_id"], "paused": False,
            "authorizations": {}, "missions": {}, "checkpoints": []}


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
    campaign, missions = load(root)
    state=read_state(root, campaign)
    mid=getattr(args,"id",None)
    if mid and mid not in missions:
        raise ValueError(f"unknown mission: {mid}")
    cmd=args.action
    if cmd == "status":
        lines=[f"Campaign {campaign['campaign_id']} — PLANNED, no automatic agent execution",
               f"Paused: {state['paused']}; Heavy concurrency policy: {campaign['max_heavy_concurrency']}"]
        lines.extend(f"{key}: {mission_status(state,key)} | deps: {', '.join(missions[key]['dependencies']) or '-'} | owner receipt: {'YES' if key in state['authorizations'] else 'NO'}" for key in campaign["missions"])
        return "\n".join(lines)
    if cmd == "next":
        can=ready(campaign, missions, state)
        return "Dependency-ready proposals (require owner authorization): " + (", ".join(can) if can else "NONE")
    if cmd == "authorize":
        if state["paused"]:
            raise ValueError("STOP active: resume explicitly before new actions")
        if not args.receipt or len(args.receipt.strip()) < 8:
            raise ValueError("provide an external, owner-approved receipt identifier (min 8 chars)")
        # This records an operator assertion, NOT an identity verification.
        state["authorizations"][mid] = {"receipt": args.receipt.strip(), "recorded_at_utc": now()}
        msg=f"Recorded asserted owner receipt for {mid}; this is NOT verified by the CLI."
    elif cmd == "start":
        if state["paused"]:
            raise ValueError("STOP active")
        if mid not in ready(campaign, missions, state):
            raise ValueError("mission not dependency-ready, or already started/final")
        if mid not in state["authorizations"]:
            raise ValueError("owner receipt absent; no authorization assumed")
        state["missions"][mid] = {"status":"RUNNING","started_at_utc":now(),"receipt":state["authorizations"][mid]["receipt"],"last_checkpoint":None}
        msg=f"{mid}: RUNNING recorded (does not launch Codex or trade software)."
    elif cmd == "checkpoint":
        if mission_status(state, mid) not in {"RUNNING", "VERIFYING"}:
            raise ValueError("mission must be active before checkpoint")
        if not args.note or not args.note.strip():
            raise ValueError("checkpoint note required")
        entry={"id":mid,"at_utc":now(),"note":args.note.strip()[:2000]}
        state["checkpoints"].append(entry)
        state["missions"][mid]["last_checkpoint"]=entry
        msg=f"Checkpoint recorded for {mid}."
    elif cmd == "verify":
        if mission_status(state, mid)!="RUNNING":
            raise ValueError("mission must be RUNNING")
        state["missions"][mid]["status"]="VERIFYING"
        msg=f"{mid}: VERIFYING (no tests run automatically)."
    elif cmd == "complete":
        if mission_status(state, mid)!="VERIFYING":
            raise ValueError("mission must be VERIFYING")
        if args.status not in VALID_FINAL:
            raise ValueError("unknown final status")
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
        if name=="resume":parser.add_argument("--receipt",required=True)
    for name in ["authorize","start","checkpoint","verify","complete"]:
        parser=sub.add_parser(name)
        parser.add_argument("id")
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
