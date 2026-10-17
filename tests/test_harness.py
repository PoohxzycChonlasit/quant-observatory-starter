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
        self.s['authorizations']['QO-M000']={'receipt':'OWNER-2026-001','campaign_id':'QO-FOUNDATION-001'}
        self.s['missions']['QO-M000']={'status':'VERIFYING','receipt':'OWNER-2026-001','campaign_id':'QO-FOUNDATION-001'}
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
    def test_diagnostics_campaign_is_fixed_single_mission_and_unauthorized(self):
        import argparse
        campaign, missions=missionctl.load(self.root,'QO-DIAGNOSTICS-001')
        self.assertEqual(campaign['missions'],['QO-M050'])
        self.assertEqual(list(missions),['QO-M050'])
        self.assertIs(campaign['owner_authorized'],False)
        self.assertNotIn('QO-M060',campaign['missions'])
        self.s['missions']['QO-M040']={'status':'PASS'}
        missionctl.write_atomic(self.root/'.harness_runtime/mission_state.json',self.s)
        with self.assertRaisesRegex(ValueError,'owner receipt absent'):
            missionctl.execute(self.root,argparse.Namespace(action='start',id='QO-M050',campaign_id='QO-DIAGNOSTICS-001'))
    def test_campaign_identity_and_malformed_manifest_fail_closed(self):
        import argparse
        with self.assertRaisesRegex(ValueError,'unknown campaign'):
            missionctl.execute(self.root,argparse.Namespace(action='status',campaign_id='QO-UNKNOWN-999'))
        path=self.root/'campaigns/diagnostics.json'
        original=json.loads(path.read_text(encoding='utf8'))
        malformed=dict(original,campaign_id='QO-OTHER-001')
        path.write_text(json.dumps(malformed),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'identity mismatch'):
            missionctl.load(self.root,'QO-DIAGNOSTICS-001')
        path.write_text(json.dumps(dict(original,owner_authorized=True)),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'cannot grant owner authorization'):
            missionctl.load(self.root,'QO-DIAGNOSTICS-001')
        path.write_text(json.dumps(dict(original,missions=['../QO-M050'])),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'mission list is malformed'):
            missionctl.load(self.root,'QO-DIAGNOSTICS-001')
        path.write_text(json.dumps(dict(original,missions=['QO-M060'])),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'restricted to QO-M050'):
            missionctl.load(self.root,'QO-DIAGNOSTICS-001')
        path.write_text(json.dumps(dict(original,allow_live_orders=True)),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'unsafe capability or policy'):
            missionctl.load(self.root,'QO-DIAGNOSTICS-001')
    def test_replay_research_campaign_is_fixed_to_m060_and_unauthorized(self):
        campaign, missions=missionctl.load(self.root,'QO-REPLAY-RESEARCH-001')
        self.assertEqual(campaign['missions'],['QO-M060'])
        self.assertEqual(list(missions),['QO-M060'])
        self.assertIs(campaign['owner_authorized'],False)
        self.assertEqual(missions['QO-M060']['dependencies'],['QO-M050'])
        path=self.root/'campaigns/replay-research.json'
        original=json.loads(path.read_text(encoding='utf8'))
        path.write_text(json.dumps(dict(original,missions=['QO-M070'])),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'restricted to QO-M060'):
            missionctl.load(self.root,'QO-REPLAY-RESEARCH-001')
        path.write_text(json.dumps(dict(original,allow_protected_datasets=True)),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'unsafe capability or policy'):
            missionctl.load(self.root,'QO-REPLAY-RESEARCH-001')
    def test_core_acceptance_campaign_is_fixed_to_m070_without_replay_access(self):
        campaign, missions=missionctl.load(self.root,'QO-CORE-ACCEPTANCE-001')
        self.assertEqual(campaign['missions'],['QO-M070'])
        self.assertEqual(list(missions),['QO-M070'])
        self.assertIs(campaign['owner_authorized'],False)
        self.assertIs(campaign['allow_replay_data_access'],False)
        self.assertEqual(missions['QO-M070']['dependencies'],['QO-M050'])
        path=self.root/'campaigns/core-acceptance.json'
        original=json.loads(path.read_text(encoding='utf8'))
        path.write_text(json.dumps(dict(original,missions=['QO-M060'])),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'restricted to QO-M070'):
            missionctl.load(self.root,'QO-CORE-ACCEPTANCE-001')
        path.write_text(json.dumps(dict(original,allow_replay_data_access=True)),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'unsafe capability or policy'):
            missionctl.load(self.root,'QO-CORE-ACCEPTANCE-001')
        path.write_text(json.dumps(dict(original,max_read_only_subagents=3)),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'unsafe capability or policy'):
            missionctl.load(self.root,'QO-CORE-ACCEPTANCE-001')
        path.write_text(json.dumps(dict(original,max_wall_minutes_proposal=121)),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'unsafe capability or policy'):
            missionctl.load(self.root,'QO-CORE-ACCEPTANCE-001')
        path.write_text(json.dumps(dict(original,stop_on_owner_gate=False)),encoding='utf8')
        with self.assertRaisesRegex(ValueError,'unsafe capability or policy'):
            missionctl.load(self.root,'QO-CORE-ACCEPTANCE-001')
    def test_core_acceptance_receipt_and_start_preserve_replay_partial_state(self):
        import argparse
        self.s['missions']['QO-M050']={'status':'PASS','campaign_id':'QO-DIAGNOSTICS-001'}
        self.s['missions']['QO-M060']={'status':'PARTIAL','campaign_id':'QO-REPLAY-RESEARCH-001'}
        missionctl.write_atomic(self.root/'.harness_runtime/mission_state.json',self.s)
        receipt='QO-CORE-ACCEPTANCE-001 user-pasted attachment test authorizes QO-M070 only'
        missionctl.execute(self.root,argparse.Namespace(action='authorize',id='QO-M070',receipt=receipt,campaign_id='QO-CORE-ACCEPTANCE-001'))
        missionctl.execute(self.root,argparse.Namespace(action='start',id='QO-M070',campaign_id='QO-CORE-ACCEPTANCE-001'))
        state=missionctl.read_state(self.root,missionctl.load(self.root,'QO-CORE-ACCEPTANCE-001')[0])
        self.assertEqual(state['campaign_id'],'QO-FOUNDATION-001')
        self.assertEqual(state['authorizations']['QO-M070']['campaign_id'],'QO-CORE-ACCEPTANCE-001')
        self.assertEqual(state['missions']['QO-M070']['campaign_id'],'QO-CORE-ACCEPTANCE-001')
        self.assertEqual(missionctl.mission_status(state,'QO-M060'),'PARTIAL')
    def test_replay_receipt_and_start_keep_shared_foundation_history(self):
        import argparse
        self.s['missions']['QO-M050']={'status':'PASS','campaign_id':'QO-DIAGNOSTICS-001'}
        missionctl.write_atomic(self.root/'.harness_runtime/mission_state.json',self.s)
        receipt='QO-REPLAY-RESEARCH-001 user-pasted attachment test authorizes QO-M060 only'
        missionctl.execute(self.root,argparse.Namespace(action='authorize',id='QO-M060',receipt=receipt,campaign_id='QO-REPLAY-RESEARCH-001'))
        missionctl.execute(self.root,argparse.Namespace(action='start',id='QO-M060',campaign_id='QO-REPLAY-RESEARCH-001'))
        state=missionctl.read_state(self.root,missionctl.load(self.root,'QO-REPLAY-RESEARCH-001')[0])
        self.assertEqual(state['campaign_id'],'QO-FOUNDATION-001')
        self.assertEqual(state['authorizations']['QO-M060']['campaign_id'],'QO-REPLAY-RESEARCH-001')
        self.assertEqual(state['missions']['QO-M060']['campaign_id'],'QO-REPLAY-RESEARCH-001')
        self.assertEqual(missionctl.mission_status(state,'QO-M070'),'PLANNED')
    def test_explicit_diagnostics_receipt_preserves_foundation_history(self):
        import argparse
        receipt='QO-DIAGNOSTICS-001 user-pasted attachment test authorizes QO-M050 only'
        self.s['authorizations']['QO-M040']={'receipt':'historical M040 receipt','recorded_at_utc':'earlier'}
        self.s['missions']['QO-M040']={'status':'PASS','receipt':'historical M040 receipt'}
        missionctl.write_atomic(self.root/'.harness_runtime/mission_state.json',self.s)
        authorize=argparse.Namespace(action='authorize',id='QO-M050',receipt=receipt,campaign_id='QO-DIAGNOSTICS-001')
        missionctl.execute(self.root,authorize)
        start=argparse.Namespace(action='start',id='QO-M050',campaign_id='QO-DIAGNOSTICS-001')
        missionctl.execute(self.root,start)
        state=missionctl.read_state(self.root,missionctl.load(self.root,'QO-DIAGNOSTICS-001')[0])
        self.assertEqual(state['campaign_id'],'QO-FOUNDATION-001')
        self.assertEqual(state['authorizations']['QO-M040']['receipt'],'historical M040 receipt')
        self.assertEqual(state['authorizations']['QO-M050']['campaign_id'],'QO-DIAGNOSTICS-001')
        self.assertEqual(state['missions']['QO-M050']['campaign_id'],'QO-DIAGNOSTICS-001')
        with self.assertRaisesRegex(ValueError,'different campaign identity'):
            missionctl.execute(self.root,argparse.Namespace(action='verify',id='QO-M050',campaign_id='QO-FOUNDATION-001'))
    def test_legacy_campaign_identity_is_unknown_and_status_keeps_receipt_private(self):
        import argparse
        receipt='synthetic private legacy receipt fixture'
        self.s['authorizations']['QO-M000']={
            'receipt':receipt,
            'recorded_at_utc':'2026-10-16T00:00:00+00:00',
        }
        state_path=self.root/'.harness_runtime/mission_state.json'
        missionctl.write_atomic(state_path,self.s)
        original_state=state_path.read_bytes()

        self.assertIsNone(missionctl.mission_campaign_id(self.s['authorizations']['QO-M000']))
        output=missionctl.execute(self.root,argparse.Namespace(action='status'))

        self.assertIn('QO-M000: PLANNED | deps: - | owner receipt: YES | receipt campaign: UNKNOWN',output)
        self.assertNotIn(receipt,output)
        self.assertEqual(state_path.read_bytes(),original_state)
    def test_explicit_campaign_identity_is_preserved(self):
        campaign_ids=[
            'QO-FOUNDATION-001',
            'QO-DIAGNOSTICS-001',
            'QO-REPLAY-RESEARCH-001',
            'QO-CORE-ACCEPTANCE-001',
        ]
        for campaign_id in campaign_ids:
            with self.subTest(campaign_id=campaign_id):
                self.assertEqual(
                    missionctl.mission_campaign_id({'campaign_id':campaign_id}),
                    campaign_id,
                )
        self.assertIsNone(missionctl.mission_campaign_id({}))
    def test_missing_authorization_identity_cannot_start_in_shared_foundation_history(self):
        import argparse
        receipt='QO-FOUNDATION-001 synthetic legacy receipt fixture'
        self.s['authorizations']['QO-M000']={
            'receipt':receipt,
            'recorded_at_utc':'2026-10-16T00:00:00+00:00',
        }
        state_path=self.root/'.harness_runtime/mission_state.json'
        missionctl.write_atomic(state_path,self.s)
        original_state=state_path.read_bytes()

        with self.assertRaisesRegex(ValueError,'different campaign identity'):
            missionctl.execute(
                self.root,
                argparse.Namespace(action='start',id='QO-M000',campaign_id='QO-FOUNDATION-001'),
            )
        self.assertEqual(state_path.read_bytes(),original_state)
    def test_missing_authorization_identity_cannot_complete_scoped_mission(self):
        import argparse
        receipt='QO-FOUNDATION-001 synthetic legacy receipt fixture'
        self.s['authorizations']['QO-M000']={
            'receipt':receipt,
            'recorded_at_utc':'2026-10-16T00:00:00+00:00',
        }
        self.s['missions']['QO-M000']={
            'status':'VERIFYING',
            'receipt':receipt,
            'campaign_id':'QO-FOUNDATION-001',
        }
        state_path=self.root/'.harness_runtime/mission_state.json'
        missionctl.write_atomic(state_path,self.s)
        original_state=state_path.read_bytes()

        with self.assertRaisesRegex(ValueError,'different campaign identity'):
            missionctl.execute(
                self.root,
                argparse.Namespace(action='complete',id='QO-M000',status='PASS',campaign_id='QO-FOUNDATION-001'),
            )
        self.assertEqual(state_path.read_bytes(),original_state)
    def test_missing_mission_identity_rejects_each_scoped_transition(self):
        import argparse
        receipt='QO-FOUNDATION-001 synthetic scoped transition fixture'
        self.s['authorizations']['QO-M000']={
            'receipt':receipt,
            'campaign_id':'QO-FOUNDATION-001',
            'recorded_at_utc':'2026-10-16T00:00:00+00:00',
        }
        transitions=[
            ('checkpoint','RUNNING',{'note':'bounded fixture checkpoint'}),
            ('verify','RUNNING',{}),
            ('complete','VERIFYING',{'status':'PASS'}),
        ]
        for action,status,extra in transitions:
            with self.subTest(action=action):
                self.s['missions']['QO-M000']={'status':status,'receipt':receipt}
                state_path=self.root/'.harness_runtime/mission_state.json'
                missionctl.write_atomic(state_path,self.s)
                original_state=state_path.read_bytes()
                args=argparse.Namespace(
                    action=action,
                    id='QO-M000',
                    campaign_id='QO-FOUNDATION-001',
                    **extra,
                )

                with self.assertRaisesRegex(ValueError,'different campaign identity'):
                    missionctl.execute(self.root,args)
                self.assertEqual(state_path.read_bytes(),original_state)
    def test_campaign_identity_mismatch_in_runtime_fails_closed(self):
        self.s['campaign_id']='QO-DIAGNOSTICS-001'
        missionctl.write_atomic(self.root/'.harness_runtime/mission_state.json',self.s)
        with self.assertRaisesRegex(ValueError,'unexpected history identity'):
            missionctl.read_state(self.root,self.c)
    def test_approved_image_digest_matches(self):
        self.assertEqual(validator.validate(ROOT),[])

if __name__=='__main__':unittest.main()
