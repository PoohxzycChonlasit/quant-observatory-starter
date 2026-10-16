#!/usr/bin/env python3
"""Standard-library static checks of the Quant Observatory starter package."""
from __future__ import annotations
from pathlib import Path
import hashlib, json, tomllib, sys
ROOT=Path(__file__).resolve().parent.parent
MANDATORY=["AGENTS.md","README.md","docs/PROJECT_CHARTER.md","docs/DESIGN_LOCK.md",
 "docs/ARCHITECTURE.md","docs/HARNESS.md","docs/SECURITY_GATES.md","docs/FRONTEND_SPEC.md",
 "docs/QUALITY_GATES.md","docs/CONTEXT_PROTOCOL.md","docs/CODEX_CONFIGURATION.md",
 "docs/INTEGRATION_MATRIX.md","docs/PROJECT_STATUS.md","docs/research/SOURCES_2026-10-16.md",
 "design/reference/APPROVED_UI_REFERENCE.png","design/reference/SHA256.txt",
 "campaigns/foundation.json","campaigns/diagnostics.json","campaigns/replay-research.json","campaigns/core-acceptance.json",".codex/config.toml"]

def validate(root:Path=ROOT) -> list[str]:
    issues=[]
    for path in MANDATORY:
        p=root/path
        if not p.is_file() or p.stat().st_size==0:issues.append(f"missing/empty {path}")
    if issues:return issues
    image=root/"design/reference/APPROVED_UI_REFERENCE.png"
    expected=(root/"design/reference/SHA256.txt").read_text(encoding="utf8").split()[0]
    if hashlib.sha256(image.read_bytes()).hexdigest()!=expected:issues.append("approved design image SHA mismatch")
    try:
        cfg=tomllib.loads((root/".codex/config.toml").read_text(encoding="utf8"))
        if cfg.get("agents",{}).get("max_concurrent_threads_per_session",999)>2:issues.append("excess concurrency")
        for x in (root/".codex/agents").glob("*.toml"):
            t=tomllib.loads(x.read_text(encoding="utf8"))
            if not all(k in t for k in ("name","description","developer_instructions")):issues.append(f"missing role field {x.name}")
    except (ValueError,OSError) as e:issues.append(f"TOML parse error: {e}")
    try:
        c=json.loads((root/"campaigns/foundation.json").read_text(encoding="utf8"))
        mids=c["missions"]
        if c.get("owner_authorized") is not False:issues.append("default campaign is unexpectedly authorized")
        if c.get("max_heavy_concurrency")!=1:issues.append("heavy job limit is not one")
        if len(mids)!=len(set(mids)):issues.append("duplicate mission id")
        for mid in mids:
            p=root/"missions"/mid/"mission.json"
            r=root/"missions"/mid/"MISSION_REPORT.md"
            m=root/"missions"/mid/"MISSION.md"
            if not (p.is_file() and r.is_file() and m.is_file()):
                issues.append(f"missing mission files {mid}");continue
            x=json.loads(p.read_text(encoding="utf8"))
            if x["mission_id"]!=mid:issues.append(f"id mismatch {mid}")
            if x["initial_status"]!="PLANNED":issues.append(f"wrong initial status {mid}")
            if any(dep not in mids or mids.index(dep)>=mids.index(mid) for dep in x["dependencies"]):issues.append(f"bad dependencies {mid}")
        diagnostics=json.loads((root/"campaigns/diagnostics.json").read_text(encoding="utf8"))
        if diagnostics.get("campaign_id")!="QO-DIAGNOSTICS-001":issues.append("diagnostics campaign identity mismatch")
        if diagnostics.get("owner_authorized") is not False:issues.append("diagnostics campaign is unexpectedly authorized")
        if diagnostics.get("missions")!=["QO-M050"]:issues.append("diagnostics campaign exceeds its bounded mission scope")
        if any(diagnostics.get(flag) is not False for flag in ("allow_live_orders","allow_source_engine_edits","allow_protected_datasets","allow_paper_promotion","allow_public_deploy")):
            issues.append("diagnostics campaign contains a prohibited capability")
        if diagnostics.get("max_heavy_concurrency")!=1:issues.append("diagnostics heavy job limit is not one")
        replay=json.loads((root/"campaigns/replay-research.json").read_text(encoding="utf8"))
        if replay.get("campaign_id")!="QO-REPLAY-RESEARCH-001":issues.append("replay research campaign identity mismatch")
        if replay.get("owner_authorized") is not False:issues.append("replay research campaign is unexpectedly authorized")
        if replay.get("missions")!=["QO-M060"]:issues.append("replay research campaign exceeds its bounded mission scope")
        if any(replay.get(flag) is not False for flag in ("allow_live_orders","allow_source_engine_edits","allow_protected_datasets","allow_paper_promotion","allow_public_deploy")):
            issues.append("replay research campaign contains a prohibited capability")
        if replay.get("max_heavy_concurrency")!=1:issues.append("replay research heavy job limit is not one")
        core=json.loads((root/"campaigns/core-acceptance.json").read_text(encoding="utf8"))
        if core.get("campaign_id")!="QO-CORE-ACCEPTANCE-001":issues.append("core acceptance campaign identity mismatch")
        if core.get("owner_authorized") is not False:issues.append("core acceptance campaign is unexpectedly authorized")
        if core.get("missions")!=["QO-M070"]:issues.append("core acceptance campaign exceeds its bounded mission scope")
        if any(core.get(flag) is not False for flag in ("allow_live_orders","allow_source_engine_edits","allow_protected_datasets","allow_paper_promotion","allow_public_deploy","allow_replay_data_access")):
            issues.append("core acceptance campaign contains a prohibited capability")
        if core.get("max_heavy_concurrency")!=1:issues.append("core acceptance heavy job limit is not one")
        if core.get("max_read_only_subagents")!=2:issues.append("core acceptance read-only subagent limit is not two")
        if core.get("max_wall_minutes_proposal")!=120:issues.append("core acceptance proposed wall-time budget is not 120 minutes")
        if core.get("stop_on_owner_gate") is not True:issues.append("core acceptance does not stop on owner gates")
    except (ValueError,OSError,KeyError) as e:issues.append(f"JSON/manifest error {e}")
    # Prevent accidental committed runtime secret material in starter.
    for x in root.rglob('*'):
        if not x.is_file() or '.git' in x.parts:continue
        if x.name in ['.env','.env.local','id_rsa'] or x.suffix.lower() in {'.pem','.p12','.key'}:
            issues.append(f"unexpected sensitive file {x.relative_to(root)}")
    return issues

if __name__=='__main__':
    problems=validate()
    if problems:
        for p in problems:print('FAIL',p)
        sys.exit(1)
    print('PASS: mandatory docs, approved design hash, roles TOML, mission dependency DAG, and safe defaults')
