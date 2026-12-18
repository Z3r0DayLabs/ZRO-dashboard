"""Single-owner digest loading contract; browser behavior is checked separately."""
from pathlib import Path
import re
import unittest
ROOT=Path(__file__).resolve().parents[1]
class SharedDigestTests(unittest.TestCase):
    def test_only_core_fetches_digest(self):
        for name in ("market-intelligence-ui-v1.js","decision-support.js","market-intelligence.js"):
            self.assertNotRegex((ROOT/name).read_text(),r"\bfetch\s*\(",name)
        self.assertEqual(len(re.findall(r"\bfetch\s*\(",(ROOT/"legacy.html").read_text())),1)
    def test_addons_use_shared_snapshot_and_run_stamp(self):
        for name in ("market-intelligence-ui-v1.js","decision-support.js"):
            text=(ROOT/name).read_text()
            self.assertIn("LAST_DIGEST",text)
            self.assertIn("dataset.runId",text)
if __name__=="__main__":unittest.main()
