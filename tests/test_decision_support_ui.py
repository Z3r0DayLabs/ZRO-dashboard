"""Contract tests for decision-support.js: the run/policy check behind the decision tile."""
from pathlib import Path
import shutil
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]
NODE = shutil.which("node")


@unittest.skipIf(NODE is None, "node is not installed")
class DecisionUiTests(unittest.TestCase):
    def test_no_fetch_and_no_dom_mounting(self):
        script = (ROOT / "decision-support.js").read_text(encoding="utf-8")
        self.assertNotIn("fetch(", script)
        self.assertNotIn("LAST_DIGEST", script)
        self.assertNotIn("innerHTML", script)
        r = subprocess.run([NODE, "--check", str(ROOT / "decision-support.js")], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)

    def test_missing_mismatch_and_policy_states(self):
        code = r'''
        const assert=require('node:assert/strict');const ui=require('./decision-support.js');
        assert.equal(ui.view({accumulation_signal:{signal:'HOLD'}}).signal,'SIGNAL_UNAVAILABLE');
        assert.equal(ui.view({}).reason,'PRIMARY_V2_NOT_PUBLISHED');
        for(const signal of ui.SIGNALS) {
          const d={meta:{run_id:'r',run_time_iso_utc:'2026-10-14T06:00:00Z'},decision_support:{schema_version:2,signal,run_id:'r',captured_at_iso_utc:'2026-10-14T06:00:00Z',policy_id:'zro_decision_v2_20261014_quality1'}};
          assert.equal(ui.view(d).signal,signal);assert.equal(ui.view(d).missing,false);
        }
        const unknown={meta:{run_id:'r',run_time_iso_utc:'2026-10-14T06:00:00Z'},decision_support:{schema_version:2,signal:'MOON',run_id:'r',captured_at_iso_utc:'2026-10-14T06:00:00Z',policy_id:'zro_decision_v2_x'}};
        assert.equal(ui.view(unknown).signal,'SIGNAL_UNAVAILABLE');
        assert.equal(ui.view({meta:{run_id:'x'},decision_support:{schema_version:2,signal:'BUY',run_id:'y'}}).reason,'PRIMARY_RUN_MISMATCH');
        assert.equal(ui.view({decision_support:{schema_version:2,signal:'BUY'}}).signal,'SIGNAL_UNAVAILABLE');
        const valid={meta:{run_id:'r',run_time_iso_utc:'2026-10-14T06:00:00Z',github_workflow_run_attempt:2},decision_support:{schema_version:2,signal:'SIGNAL_UNAVAILABLE',run_id:'r',run_attempt:2,captured_at_iso_utc:'2026-10-14T06:00:00Z',policy_id:'zro_decision_v2_20261014_quality1',error_reason:'write failed'}};
        assert.equal(ui.view(valid).missing,false);assert.equal(ui.view(valid).error_reason,'write failed');
        for(const bad of ['not-a-date','2026-02-30T06:00:00Z','2026-10-14T25:00:00Z']) {
          const x=JSON.parse(JSON.stringify(valid));x.meta.run_time_iso_utc=bad;x.decision_support.captured_at_iso_utc=bad;
          assert.equal(ui.view(x).missing,true);
        }
        valid.decision_support.run_attempt=1;assert.equal(ui.view(valid).missing,true);
        for(const policy_id of ['zro_decision_v2_20261024_observation1','zro_decision_v2_20261219_whale_evidence_interval','zro_decision_v2_20270101_future']) {
          const x={meta:{run_id:'r',run_time_iso_utc:'2026-12-18T07:01:00Z'},decision_support:{schema_version:2,signal:'REVIEW_REQUIRED',market_signal:'HOLD',run_id:'r',captured_at_iso_utc:'2026-12-18T07:01:00Z',policy_id}};
          assert.equal(ui.view(x).missing,false);assert.equal(ui.view(x).signal,'REVIEW_REQUIRED');
        }
        for(const policy_id of [undefined,'','zro_decision_v3_20270101','other_policy','zro_decision_v2_<x>']) {
          const x={meta:{run_id:'r',run_time_iso_utc:'2026-12-18T07:01:00Z'},decision_support:{schema_version:2,signal:'BUY',run_id:'r',captured_at_iso_utc:'2026-12-18T07:01:00Z',policy_id}};
          assert.equal(ui.view(x).reason,'PRIMARY_POLICY_UNSUPPORTED');
        }
        '''
        r = subprocess.run([NODE, "-e", code], cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)


if __name__ == "__main__":
    unittest.main()
