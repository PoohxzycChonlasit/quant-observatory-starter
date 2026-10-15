import importlib.util
import json
from pathlib import Path
import shutil
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('missionctl',ROOT/'scripts/missionctl.py')
missionctl=importlib.util.module_from_spec(spec)
spec.loader.exec_module(missionctl)
spec2=importlib.util.spec_from_file_location('validate_starter',ROOT/'scripts/validate_starter.py')
validator=importlib.util.module_from_spec(spec2)
spec2.loader.exec_module(validator)

class MissionPolicyTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.root=Path(self.tmp.name)
        shutil.copytree(ROOT/'campaigns',self.root/'campaigns')
        shutil.copytree(ROOT/'missions',self.root/'missions')
        self.c,self.m=missionctl.load(self.root)
        self.s=missionctl.read_state(self.root,self.c)
    def tearDown(self):self.tmp.cleanup()
    def test_m000_is_first_dependency_ready(self):
        self.assertEqual(missionctl.ready(self.c,self.m,self.s),['QO-M000'])
    def test_no_authorization_cannot_start(self):
        import argparse
        with self.assertRaisesRegex(ValueError,'owner receipt absent'):
            missionctl.execute(self.root,argparse.Namespace(action='start',id='QO-M000'))
    def test_bad_report_cannot_complete(self):
        self.s['authorizations']['QO-M000']={'receipt':'OWNER-2026-001'}
        self.s['missions']['QO-M000']={'status':'VERIFYING','receipt':'OWNER-2026-001'}
        missionctl.write_atomic(self.root/'.harness_runtime/mission_state.json',self.s)
        import argparse
        with self.assertRaisesRegex(ValueError,'missing the owner authorization receipt'):
            missionctl.execute(self.root,argparse.Namespace(action='complete',id='QO-M000',status='PASS'))
    def test_paused_stops_next(self):
        self.s['paused']=True
        self.assertEqual(missionctl.ready(self.c,self.m,self.s),[])
    def test_partial_does_not_unblock_following(self):
        self.s['missions']['QO-M000']={'status':'PARTIAL'}
        self.assertEqual(missionctl.ready(self.c,self.m,self.s),[])
    def test_approved_image_digest_matches(self):
        self.assertEqual(validator.validate(ROOT),[])

if __name__=='__main__':unittest.main()
