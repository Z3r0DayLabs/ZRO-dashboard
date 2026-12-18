from pathlib import Path
import shutil
import subprocess
import unittest


ROOT = Path(__file__).resolve().parents[1]
INDEX = (ROOT / "legacy.html").read_text(encoding="utf-8")  # technical view; index.html is the v3 overview
ADDON_PATH = ROOT / "market-intelligence-ui-v1.js"
ADDON = ADDON_PATH.read_text(encoding="utf-8")


class MarketIntelligenceUiTests(unittest.TestCase):
    def test_addon_is_loaded_by_dashboard(self):
        self.assertIn('<script src="./market-intelligence.js"></script>', INDEX)
        self.assertTrue(ADDON_PATH.is_file())

    def test_addon_javascript_syntax(self):
        node = shutil.which("node")
        if node is None:
            self.skipTest("node is not installed")
        result = subprocess.run(
            [node, "--check", str(ADDON_PATH)],
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_v2100_market_interpretation_contract_is_rendered(self):
        for expected in (
            "market_interpretation",
            "price_regime",
            "ranked_drivers",
            "whale_flow_quality",
            "engine_version",
            "scoring_impact",
            "launch_posterior_impact",
        ):
            self.assertIn(expected, ADDON)

    def test_price_intelligence_telemetry_is_rendered(self):
        for expected in (
            "spot_execution",
            "cvd_quote_usd",
            "derivatives_composite",
            "derivatives_by_venue",
            "oi_change_2h_pct",
            "oi_change_6h_pct",
            "oi_change_24h_pct",
            "order_books",
            "coverage_pct",
        ):
            self.assertIn(expected, ADDON)

    def test_liquidation_evidence_is_fail_closed(self):
        for expected in (
            "liq.verification",
            "regime_eligible",
            'confirmed_zero',
            'confirmed_nonzero',
            'mismatch',
            "public_order_crosscheck",
            "segments_complete",
            "segment_count",
        ):
            self.assertIn(expected, ADDON)
        self.assertIn(
            'ver.regime_eligible === true && ["confirmed_zero", "confirmed_nonzero"].includes(ver.status)',
            ADDON,
        )

    def test_addon_does_not_write_launch_or_accumulation_state(self):
        forbidden = (
            "POSTERIOR_FALLBACK=",
            "buy_readiness_score =",
            "sell_risk_score =",
            "posterior.value =",
            "accumulation_signal =",
        )
        for value in forbidden:
            self.assertNotIn(value, ADDON)

    def test_addon_fails_safe_for_pre_v2100_digest(self):
        self.assertIn("Aktuálny digest ešte neobsahuje market_interpretation", ADDON)
        self.assertIn("The current digest does not contain market_interpretation yet", ADDON)
        self.assertIn("Existing dashboard already owns the user-visible digest load error", ADDON)

    def test_addon_supports_both_languages(self):
        for expected in (
            "Prečo sa cena hýbe · Price Intelligence",
            "Why price is moving · Price Intelligence",
            "Skoré zotavenie",
            "Early recovery",
            "Agresívny spotový predaj",
            "Aggressive spot selling",
        ):
            self.assertIn(expected, ADDON)


if __name__ == "__main__":
    unittest.main()
