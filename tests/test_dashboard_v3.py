"""Contract tests for the v3 overview (index.html + dashboard-v3.js).

The page is presentation only: every value comes from digest.json. These tests run the
render function in Node against the published digest and against small synthetic digests.
"""
import json
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = (ROOT / "index.html").read_text(encoding="utf-8")
SCRIPT = (ROOT / "dashboard-v3.js").read_text(encoding="utf-8")
NODE = shutil.which("node")

RUNNER = r"""
const api = require(process.argv[1] + '/dashboard-v3.js');
let input = '';
process.stdin.on('data', c => input += c);
process.stdin.on('end', () => {
  const job = JSON.parse(input);
  const out = {};
  for (const lang of ['sk', 'en']) {
    out[lang] = {
      parts: api.render(job.digest, lang, job.now),
      attention: api.attentionItems(job.digest, job.now, lang),
    };
  }
  out.freshness = job.ages.map(h => api.freshness(new Date(job.now - h * 3.6e6).toISOString(), job.now, 'sk').tone);
  out.constants = [api.EXPECTED_RUN_INTERVAL_H, api.FRESH_MAX_AGE_H, api.DELAYED_MAX_AGE_H];
  process.stdout.write(JSON.stringify(out));
});
"""

NOW = 1797634800000  # 2026-12-19T00:20:00Z


def run(digest, ages=(0.1,)):
    result = subprocess.run([NODE, "-e", RUNNER, str(ROOT)], input=json.dumps({"digest": digest, "now": NOW, "ages": list(ages)}),
                            text=True, capture_output=True, check=False)
    if result.returncode != 0:
        raise AssertionError(result.stderr)
    return json.loads(result.stdout)


def meta(run_time="2026-12-18T23:01:37Z"):
    return {"run_id": "github-actions:1", "run_number": 1562, "run_time_iso_utc": run_time, "tracker_version": "2.15.1",
            "wallets_ok": 975, "wallets_total": 975, "github_workflow_run_attempt": 1}


def decision(signal="REVIEW_REQUIRED", **extra):
    value = {"schema_version": 2, "policy_id": "zro_decision_v2_20261207_verified_staking", "status": "active", "signal": signal,
             "market_signal": "HOLD", "raw_candidate_signal": signal, "run_id": "github-actions:1", "run_attempt": 1,
             "captured_at_iso_utc": "2026-12-18T23:01:37Z", "guardrails": {"buy_blockers": []}, "data_gaps": []}
    value.update(extra)
    return value


@unittest.skipIf(NODE is None, "node is not installed")
class PublishedDigestTests(unittest.TestCase):
    def test_every_section_renders_without_leaks_in_both_languages(self):
        digest = json.loads((ROOT / "digest.json").read_text(encoding="utf-8"))
        out = run(digest)
        for lang in ("sk", "en"):
            parts = out[lang]["parts"]
            self.assertEqual(set(parts), {"status", "overview", "attention", "thesis", "market", "network", "details"})
            for name, html in parts.items():
                self.assertTrue(html.strip(), (lang, name))
                for leak in ("undefined", "NaN", "[object Object]"):
                    self.assertNotIn(leak, html, (lang, name, leak))
            self.assertEqual(parts["overview"].count('data-tile='), 3)


@unittest.skipIf(NODE is None, "node is not installed")
class BehaviourTests(unittest.TestCase):
    def test_freshness_follows_the_eight_hour_cycle(self):
        out = run({"meta": meta()}, ages=(0.1, 8.4, 8.6, 16.4, 16.6, 40))
        self.assertEqual(out["constants"], [8, 8.5, 16.5])
        self.assertEqual(out["freshness"], ["good", "good", "warn", "warn", "bad", "bad"])

    def test_active_decision_signal_is_shown_with_blockers(self):
        d = {"meta": meta(), "decision_support": decision("BUY_BLOCKED", market_signal="BUY", raw_candidate_signal="BUY",
                                                            guardrails={"buy_blockers": ["TIER1_NEGATIVE_BREACH_REQUIRES_REVIEW"]})}
        sk = run(d)["sk"]["parts"]["overview"]
        self.assertIn("Nákup blokovaný", sk)
        self.assertIn("odchýlky Tier 1 čakajú na tvoju revíziu", sk)
        self.assertIn("tone-warn", sk)

    def test_unavailable_signal_explains_missing_inputs(self):
        d = {"meta": meta(), "decision_support": decision("SIGNAL_UNAVAILABLE", status="unavailable", data_gaps=["CEX_OVERHANG_UNAVAILABLE"])}
        out = run(d)
        self.assertIn("Chýba 24-hodinové porovnanie zásob na burzách.", out["sk"]["parts"]["overview"])
        self.assertIn("The 24-hour exchange-supply comparison is missing.", out["en"]["parts"]["overview"])

    def test_signal_of_another_run_is_not_shown(self):
        d = {"meta": meta(), "decision_support": decision("SELL", run_id="github-actions:other")}
        overview = run(d)["sk"]["parts"]["overview"]
        self.assertIn("Nedostupný", overview)
        self.assertNotIn("Redukcia", overview)

    def test_review_recommendation_reaches_overview_and_attention(self):
        d = {"meta": meta(), "posterior": {"value": 87, "updated": "2026-10-04",
             "analyst_posterior": {"value": 87, "updated": "2026-10-04"},
             "review_engine": {"review_required": True, "direction": "DOWN", "current_value": 87, "recommended_value": 85,
                               "gate": "build_stall", "gate_status": "MET", "review_reasons": ["SUSTAINED_BUILD_STALL"]}}}
        out = run(d)["sk"]
        self.assertIn("87 → 85 %", out["parts"]["overview"])
        self.assertTrue(any("dlhodobá stagnácia vývoja Akita" in item["text"] for item in out["attention"]))
        self.assertIn("Kontrola nadol", out["parts"]["thesis"])

    def test_tier1_review_and_stale_data_appear_in_attention(self):
        d = {"meta": meta("2026-12-18T05:00:00Z"), "tier1_integrity": {"manual_review_required": True, "active_breach_count": 17, "captured_at": "2026-06-29 09:20:22"},
             "decision_support": decision(guardrails={"buy_blockers": ["TIER1_NEGATIVE_BREACH_REQUIRES_REVIEW"]})}
        items = run(d)["sk"]["attention"]
        texts = " | ".join(i["text"] for i in items)
        self.assertIn("17 odchýlok Tier 1 od stavu z 29. 6. 2026", texts)
        self.assertIn("nákupný signál blokovaný", texts)
        self.assertEqual(items[0]["tone"], "bad")  # 19.3 h old: two runs missed

    def test_calm_state_when_nothing_needs_attention(self):
        out = run({"meta": meta()})
        self.assertIn("Nič nevyžaduje tvoju pozornosť.", out["sk"]["parts"]["attention"])
        self.assertIn("Nothing needs your attention.", out["en"]["parts"]["attention"])

    def test_missing_sections_render_as_missing_not_zero(self):
        out = run({"meta": meta()})
        overview = out["sk"]["parts"]["overview"]
        self.assertIn("—", overview)
        self.assertNotIn("$0,0000", overview)
        self.assertNotIn("undefined", "".join(out["sk"]["parts"].values()))

    def test_untrusted_strings_are_escaped(self):
        hostile = '<img src=x onerror=alert(1)>'
        d = {"meta": meta(), "tier1_integrity": {"breached": [{"entity": hostile, "drift_pct": -10, "stable_count": 2}], "captured_at": "2026-06-29 09:20:22"},
             "alerts_detail": [{"severity": "LOW", "label": hostile, "direction": "IN", "zro": 5}],
             "posterior": {"note": hostile, "review_engine": {"independent_readiness_signals": [{"event_date": "2026-12-17", "title": hostile, "primary_source": "javascript:alert(1)"}]}}}
        html = "".join(run(d)["sk"]["parts"].values())
        self.assertNotIn("<img", html)
        self.assertIn("&lt;img", html)
        self.assertNotIn('href="javascript:', html)

    def test_derivatives_use_one_composite_source(self):
        d = {"meta": meta(), "price_intelligence": {"derivatives_composite": {"status": "active", "oi_change_24h_pct": 2.65, "open_interest_usd_total": 10478986,
             "constituents": [{"venue": "okx", "oi_change_24h_pct": -2.419}, {"venue": "gate", "oi_change_24h_pct": 4.965}]}},
             "derivatives": {"oi_change_24h_pct": -2.59, "observed_regime": "price_down_deleveraging"}}
        market = run(d)["sk"]["parts"]["market"]
        self.assertIn("+2,65 %", market)
        self.assertNotIn("−2,59", market)


    def test_cross_chain_supply_lists_every_chain(self):
        d = {"meta": meta(), "cross_chain_supply": {"status": "active", "supply_invariant_status": "consistent", "global_supply_zro": 999999998.889, "global_supply_delta_zro": -1.111,
             "chains": {"ethereum": {"status": "ok", "total_supply_zro": 724940930.3}, "zero_native": {"status": "ok", "total_supply_zro": 229122869.7}, "bsc": {"status": "error"}}}}
        network = run(d)["sk"]["parts"]["network"]
        self.assertIn("Ethereum", network)
        self.assertIn("Zero (natívna alokácia)", network)
        self.assertLess(network.index("Ethereum"), network.index("Zero (natívna alokácia)"))
        self.assertNotIn("Bsc", network)


class PageTests(unittest.TestCase):
    def test_page_loads_scripts_and_links_the_technical_view(self):
        self.assertIn('<script src="./decision-support.js"></script>', INDEX)
        self.assertIn('<script src="./dashboard-v3.js"></script>', INDEX)
        self.assertIn('href="./legacy.html"', INDEX)
        self.assertEqual(INDEX.count('fetch("./digest.json"'), 1)

    def test_page_has_both_languages_for_static_text(self):
        for node in ("Prehľad", "Čo vyžaduje pozornosť", "Zero launch téza", "Podrobnosti"):
            self.assertIn('data-sk="' + node + '"', INDEX)
        self.assertEqual(INDEX.count("data-sk="), INDEX.count("data-en="))

    def test_script_states_presentation_only_and_interval_constant(self):
        self.assertIn("const EXPECTED_RUN_INTERVAL_H = 8;", SCRIPT)
        self.assertIn("presentation only", SCRIPT)


if __name__ == "__main__":
    unittest.main()
