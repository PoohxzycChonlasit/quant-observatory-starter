#!/usr/bin/env python3
"""Portable deterministic-ish ZIP and file integrity list; excludes Git/runtime/cache."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import json
import os

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT.parent/"Quant_Observatory_Starter_Repository_v2.0.zip"
OMIT={'.git','.harness_runtime','__pycache__','.pytest_cache','node_modules','.next'}

def files():
    return sorted(p for p in ROOT.rglob('*') if p.is_file() and not any(x in OMIT for x in p.relative_to(ROOT).parts) and p.name != 'SHA256SUMS.txt' and not p.name.endswith('.pyc'))

def main():
    list_of_files=files()
    sha='\n'.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+str(p.relative_to(ROOT)).replace('\\','/') for p in list_of_files)+'\n'
    (ROOT/'SHA256SUMS.txt').write_text(sha,encoding='utf8')
    packed=sorted(list_of_files+[ROOT/'SHA256SUMS.txt'])
    with ZipFile(OUT,'w',compression=ZIP_DEFLATED,compresslevel=7) as z:
        for p in packed:
            z.write(p,arcname='quant-observatory-starter/'+str(p.relative_to(ROOT)).replace('\\','/'))
    with ZipFile(OUT) as z:
        bad=z.testzip()
        if bad:raise RuntimeError('ZIP testzip failure '+bad)
        assert len(z.namelist())==len(packed)
        for p in packed:
            assert z.read('quant-observatory-starter/'+p.relative_to(ROOT).as_posix())==p.read_bytes()
    print(json.dumps({'zip':str(OUT),'files':len(packed),'bytes':OUT.stat().st_size,'sha256':hashlib.sha256(OUT.read_bytes()).hexdigest()},indent=2))

if __name__=='__main__':main()
