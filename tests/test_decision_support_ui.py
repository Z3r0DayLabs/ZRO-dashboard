from pathlib import Path
import subprocess
import unittest

ROOT=Path(__file__).resolve().parents[1]
class DecisionUiTests(unittest.TestCase):
    def test_loader_and_no_extra_digest_fetch(self):
        loader=(ROOT/'market-intelligence.js').read_text();script=(ROOT/'decision-support.js').read_text()
        self.assertIn('./decision-support.js',loader);self.assertIn('./market-intelligence-ui-v1.js',loader)
        self.assertNotIn('fetch(',script);self.assertIn('LAST_DIGEST',script)
        self.assertIn('data-legacy-comparison',script)
    def test_js_syntax(self):
        for name in ['market-intelligence.js','decision-support.js','market-intelligence-ui-v1.js']:
            r=subprocess.run(['node','--check',str(ROOT/name)],capture_output=True,text=True)
            self.assertEqual(r.returncode,0,r.stderr)
    def test_behavior_missing_mismatch_states_and_escape(self):
        code=r'''
        const assert=require('node:assert/strict');const ui=require('./decision-support.js');
        assert.equal(ui.view({accumulation_signal:{signal:'HOLD'}}).signal,'SIGNAL_UNAVAILABLE');
        for(const signal of ['BUY','STRONG_BUY','SELL','STRONG_SELL','HOLD','BUY_BLOCKED','REVIEW_REQUIRED','CONFIRMATION_PENDING','SIGNAL_UNAVAILABLE']) {
          const d={meta:{run_id:'r',run_time_iso_utc:'2026-10-14T06:00:00Z'},decision_support:{schema_version:2,signal,run_id:'r',captured_at_iso_utc:'2026-10-14T06:00:00Z',policy_id:'zro_decision_v2_20261014_quality1'}};
          assert.equal(ui.view(d).signal,signal);assert.ok(ui.html(d,'sk'));assert.ok(ui.html(d,'en'));
        }
        assert.equal(ui.view({meta:{run_id:'x'},decision_support:{schema_version:2,signal:'BUY',run_id:'y'}}).signal,'SIGNAL_UNAVAILABLE');
        assert.equal(ui.view({decision_support:{schema_version:2,signal:'BUY'}}).signal,'SIGNAL_UNAVAILABLE');
        const payload={meta:{run_id:'r',run_time_iso_utc:'2026-10-14T06:00:00Z'},decision_support:{schema_version:2,signal:'BUY_BLOCKED',run_id:'r',captured_at_iso_utc:'2026-10-14T06:00:00Z',policy_id:'zro_decision_v2_20261014_quality1',guardrails:{buy_blockers:['<img src=x onerror=alert(1)>']}}};
        const html=ui.html(payload);assert.ok(html.includes('&lt;img'));assert.ok(!html.includes('<img'));assert.ok(!html.includes('0.0%'));
        const valid={meta:{run_id:'r',run_time_iso_utc:'2026-10-14T06:00:00Z',github_workflow_run_attempt:2},decision_support:{schema_version:2,signal:'SIGNAL_UNAVAILABLE',run_id:'r',run_attempt:2,captured_at_iso_utc:'2026-10-14T06:00:00Z',policy_id:'zro_decision_v2_20261014_quality1',error_reason:'write failed'}};
        assert.equal(ui.view(valid).missing,false);assert.ok(ui.html(valid).includes('write failed'));
        for(const bad of ['not-a-date','2026-02-30T06:00:00Z','2026-10-14T25:00:00Z']) {
          const x=JSON.parse(JSON.stringify(valid));x.meta.run_time_iso_utc=bad;x.decision_support.captured_at_iso_utc=bad;
          assert.equal(ui.view(x).missing,true);
        }
        valid.decision_support.run_attempt=1;assert.equal(ui.view(valid).missing,true);
        assert.ok(ui.html({}).includes('Legacy HOLD'));assert.ok(ui.html({},'en').includes('Legacy HOLD'));
        // Policies published by the tracker since 2026-10-24 render; malformed or foreign IDs stay unavailable.
        for(const policy_id of ['zro_decision_v2_20261024_observation1','zro_decision_v2_20261207_verified_staking','zro_decision_v2_20270101_future']) {
          const x={meta:{run_id:'r',run_time_iso_utc:'2026-12-18T07:01:00Z'},decision_support:{schema_version:2,signal:'REVIEW_REQUIRED',market_signal:'HOLD',run_id:'r',captured_at_iso_utc:'2026-12-18T07:01:00Z',policy_id}};
          assert.equal(ui.view(x).missing,false);assert.equal(ui.view(x).signal,'REVIEW_REQUIRED');assert.ok(ui.html(x).includes(policy_id));
        }
        for(const policy_id of [undefined,'','zro_decision_v3_20270101','other_policy','zro_decision_v2_<x>']) {
          const x={meta:{run_id:'r',run_time_iso_utc:'2026-12-18T07:01:00Z'},decision_support:{schema_version:2,signal:'BUY',run_id:'r',captured_at_iso_utc:'2026-12-18T07:01:00Z',policy_id}};
          assert.equal(ui.view(x).reason,'PRIMARY_POLICY_UNSUPPORTED');
        }
        '''
        r=subprocess.run(['node','-e',code],cwd=ROOT,capture_output=True,text=True)
        self.assertEqual(r.returncode,0,r.stderr)
if __name__=='__main__':unittest.main()
