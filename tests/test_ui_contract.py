from pathlib import Path
import shutil
import subprocess
import unittest


ROOT = Path(__file__).resolve().parents[1]
INDEX = (ROOT / "legacy.html").read_text(encoding="utf-8")  # technical view; index.html is the v3 overview
FAVICON_PATH = ROOT / "layerzero_favicon_v1.svg"
FAVICON = FAVICON_PATH.read_text(encoding="utf-8")


class UiContractTests(unittest.TestCase):
    def test_official_layerzero_favicon_is_local_and_safe(self):
        self.assertIn(
            '<link rel="icon" type="image/svg+xml" href="./layerzero_favicon_v1.svg">',
            INDEX,
        )
        self.assertNotIn('data:image/svg+xml', INDEX)
        self.assertTrue(FAVICON_PATH.is_file())
        self.assertIn("<title id=\"title\">LayerZero</title>", FAVICON)
        self.assertEqual(FAVICON.count("<path "), 2)
        self.assertNotIn("<script", FAVICON.lower())
        self.assertNotIn("javascript:", FAVICON.lower())
        self.assertNotIn("href=", FAVICON.lower())

    def test_javascript_syntax(self):
        node = shutil.which("node")
        if node is None:
            self.skipTest("node is not installed")
        script = INDEX.split("<script>", 1)[1].split("</script>", 1)[0]
        result = subprocess.run(
            [node, "--check", "-"],
            input=script,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_canonical_rolling_movers_have_priority(self):
        rolling = INDEX.index("d.named_movers_rolling_24h")
        legacy = INDEX.index("d.named_movers_24h")
        selection = INDEX.index("Object.keys(nmRolling).length?nmRolling:nmLegacy")
        self.assertLess(rolling, legacy)
        self.assertLess(legacy, selection)

    def test_tracker_classification_is_rendered(self):
        self.assertIn("function classificationView(x)", INDEX)
        self.assertIn("const c=x.classification", INDEX)
        self.assertIn("const ec=classificationView(x);", INDEX)
        self.assertNotIn("const ec=econClass(x);", INDEX)

    def test_old_digest_keeps_conservative_fallback(self):
        self.assertIn("function legacyEconomicView(x)", INDEX)
        self.assertIn("return legacyEconomicView(x)", INDEX)

    def test_exact_baseline_is_not_described_as_above(self):
        self.assertIn("Math.abs(ratio-1)<=eps", INDEX)
        self.assertIn("na referenčnej hodnote", INDEX)
        self.assertNotIn("silný · nad baseline", INDEX)

    def test_posterior_fallback_matches_current_state(self):
        self.assertIn("const POSTERIOR_FALLBACK=85;", INDEX)
        self.assertNotIn("const POSTERIOR_FALLBACK=84;", INDEX)

    def test_posterior_v2_renders_all_six_dimensions_and_machine_scores(self):
        for dimension in (
            "build_execution",
            "public_launch_artifacts",
            "network_technical_readiness",
            "ecosystem_launch_readiness",
            "security_readiness",
            "tier1_integrity",
        ):
            self.assertIn(dimension, INDEX)
        self.assertIn("launch.automatic_scoring===false", INDEX)
        self.assertIn("weights are evidence priorities, not a formula", INDEX)
        self.assertIn("enumLabel('gate',currentGate.range)", INDEX)
        self.assertIn("coverageDimensions[item.id]", INDEX)
        self.assertIn("observed.score", INDEX)

    def test_dual_headline_is_explicit_and_model_is_not_a_probability(self):
        for expected in (
            'id="postval"',
            'id="modelval"',
            'id="modelstatus"',
            'id="modelcoverage"',
            "const analyst=P.analyst_posterior||{}",
            "const model=P.model_posterior||{}",
            "model.scope_weight_pct",
            "model.available_scope_weight_pct",
            "model.full_framework_contribution_pct",
            "Automatické dôkazové skóre sa normalizuje",
            "methodology or model change never automatically changes the analyst value",
        ):
            self.assertIn(expected, INDEX)
        self.assertIn("modelValue!=null?esc(modelValue)", INDEX)
        self.assertNotIn("modelValue)+'<small style=\"font-size:18px\">%</small>", INDEX)

    def test_analyst_label_is_outside_the_gauge_and_readable(self):
        gauge_start = INDEX.index('<div class="gauge">')
        gauge_end = INDEX.index('</div>\n        <div class="gauge-label">', gauge_start)
        gauge_markup = INDEX[gauge_start:gauge_end]
        self.assertNotIn("analytický posterior", gauge_markup)
        self.assertIn(
            '<div class="gauge-label">analytický posterior</div>',
            INDEX,
        )
        self.assertIn(".gauge-label{", INDEX)
        self.assertIn("font-weight:750", INDEX)
        self.assertIn("color:var(--text)", INDEX)
        self.assertNotIn(".gauge .lab{", INDEX)

    def test_model_coverage_weights_are_rendered_from_digest(self):
        self.assertIn("launchCoverage.machine_observable_weight_pct", INDEX)
        self.assertIn("launchCoverage.machine_available_weight_pct", INDEX)
        self.assertIn("launchCoverage.analyst_required_weight_pct", INDEX)
        self.assertIn("launchCoverage.analyst_evaluated_weight_pct", INDEX)
        self.assertIn("full-framework contribution", INDEX)
        self.assertIn("['analytická pravdepodobnosť','analyst probability']", INDEX)
        self.assertIn("['rozsah —','scope —']", INDEX)
        self.assertNotIn("coverage reaches 80%", INDEX)

    def test_explicit_utc_timestamp_drives_freshness(self):
        self.assertIn("freshness(m.run_time_iso_utc||m.run_time)", INDEX)
        self.assertIn("hasZone", INDEX)

    def test_key_machine_enums_have_slovak_labels(self):
        for expected in (
            "HOLD:'BEZ ZMENY'",
            "accelerating:'zrýchľuje'",
            "supply_risk:'riziko zvýšenej ponuky'",
            "unresolved:'neurčené'",
            "low:'nízka'",
        ):
            self.assertIn(expected, INDEX)

    def test_outdated_mixed_language_copy_is_removed(self):
        forbidden = (
            "0 baseline breaches · no active alert",
            "Fáza 2 doplní",
            "gatuje fee-switch",
            "market kontext",
            "silný · nad baseline",
            "recovering · pod baseline",
            "slabý · stale",
            "const ec=econClass(x);",
        )
        renderer = INDEX.split("function render(d){", 1)[1]
        for phrase in forbidden:
            self.assertNotIn(phrase, renderer)
        self.assertNotIn("Ovplyvňuje ho <b>len</b> vývoj projektu a Tier 1", renderer)
        self.assertNotIn("Posun nad 85–86 % podmieňuje aktivácia fee switchu", renderer)
        self.assertIn("metodická alebo modelová zmena nikdy automaticky nemení hodnotu analytika", renderer)

    def test_window_is_disclosed_in_wallet_table(self):
        self.assertIn("const nmWindow=", INDEX)
        self.assertIn("num(nmWindow)+' h", INDEX)
        self.assertIn("nm.source_complete===false", INDEX)

    def test_language_switch_has_both_options(self):
        self.assertIn('data-lang="sk"', INDEX)
        self.assertIn('data-lang="en"', INDEX)
        self.assertIn('role="group"', INDEX)
        self.assertIn("function setLanguage(language)", INDEX)

    def test_language_choice_is_persisted(self):
        self.assertIn("localStorage.getItem('zro-ui-language')", INDEX)
        self.assertIn("localStorage.setItem('zro-ui-language',UI_LANG)", INDEX)

    def test_switch_rerenders_without_navigation(self):
        self.assertIn("if(LAST_DIGEST)render(LAST_DIGEST)", INDEX)
        self.assertNotIn("location.reload", INDEX)
        self.assertNotIn("location.replace", INDEX)

    def test_machine_labels_exist_in_both_languages(self):
        self.assertIn("const LABELS={", INDEX)
        self.assertIn("HOLD:'BEZ ZMENY'", INDEX)
        self.assertIn("HOLD:'NO CHANGE'", INDEX)
        self.assertIn("supply_risk:'riziko zvýšenej ponuky'", INDEX)
        self.assertIn("supply_risk:'increased supply risk'", INDEX)

    def test_longer_translation_rules_are_applied_first(self):
        self.assertIn("sort((a,b)=>b[0].length-a[0].length)", INDEX)

    def test_translation_repeats_until_composed_fragments_are_resolved(self):
        self.assertIn("for(let pass=0;pass<3;pass++)", INDEX)
        self.assertIn("if(out===before)break", INDEX)

    def test_language_is_reapplied_after_render(self):
        self.assertIn("applyLanguage();", INDEX)
        self.assertIn(".then(d=>{LAST_DIGEST=d;render(d);})", INDEX)

    def test_english_static_labels_are_intentional(self):
        for expected in (
            "Named wallet movements — balance change and economic classification",
            "Market context — DOES NOT affect the posterior",
            "Tracked large-wallet flows — not economically classified",
            "Posterior v2 — launch evidence",
            "Six-dimension launch framework",
        ):
            self.assertIn(expected, INDEX)


    def test_english_copy_contract_covers_known_leaks(self):
        required_pairs = (
            ('"zrýchľuje · na referenčnej hodnote"', '"accelerating · at the reference level"'),
            ('"odchýlok od referenčného stavu"', '"reference-state breaches"'),
            ('"Smer nových pozícií (long/short)', '"The direction of new positions (long/short)'),
            ('"Zahŕňa veľké peňaženky bez ekonomického očistenia', '"Includes large wallets without economic classification'),
            ('"Spätný odkup (počet ZRO)', '"Buyback (ZRO amount)'),
            ('"Odhad kadencie', '"Estimated cadence'),
            ('"ZOSTATOK"', '"BALANCE"'),
            ('"dôvera"', '"confidence"'),
            ('"udalostí"', '"events"'),
        )
        for source, target in required_pairs:
            self.assertIn(source, INDEX)
            self.assertIn(target, INDEX)

    def test_current_posterior_v2_copy_has_complete_english_rules(self):
        for expected in (
            "Posterior v2 evaluates six launch dimensions",
            "verified launch evidence, not current market context",
            "the fee switch has 0% launch weight and belongs to value capture",
            "The tracker automatically observes Akita build and Tier 1",
            "Posterior v2 removed this launch gate",
            "Posterior v2 no longer treats it as a launch gate",
            "Historical rule: the posterior used only build and Tier 1",
            "The posterior remains 85: methodology v2 removed the incorrect fee-switch gate",
            "90 requires a direct public launch artifact",
            "The fee switch is not a launch gate.",
            "Flows and price are market context.",
        ):
            self.assertIn(expected, INDEX)

    def test_incomplete_breadth_exposes_status_coverage_and_reason(self):
        for expected in (
            "stav rolling 24 h",
            "pokrytie ledgera",
            "dôvod neutralizácie",
            "signalBreadth.reason",
            "missingFlowReasons",
            "fb.status==='active'&&fb.source_complete===true&&fb.window_complete===true",
        ):
            self.assertIn(expected, INDEX)
        for expected in (
            "rolling 24h status",
            "ledger coverage",
            "neutralization reason",
        ):
            self.assertIn(expected, INDEX)

    def test_number_formatting_follows_selected_language(self):
        self.assertIn(
            "new Intl.NumberFormat(UI_LANG==='en'?'en-US':'sk-SK')",
            INDEX,
        )
        self.assertNotIn("const nf=new Intl.NumberFormat('sk-SK');", INDEX)

    def test_accumulation_indicator_renders_all_five_states_bilingually(self):
        for expected in (
            "STRONG_BUY:'SILNO AKUMULOVAŤ'",
            "BUY:'AKUMULOVAŤ'",
            "HOLD:'VYČKAŤ'",
            "SELL:'REDUKOVAŤ'",
            "STRONG_SELL:'VÝRAZNE REDUKOVAŤ'",
            "STRONG_BUY:'STRONG BUY'",
            "SIGNAL_UNAVAILABLE:'SIGNAL UNAVAILABLE'",
            "data-accumulation-signal",
        ):
            self.assertIn(expected, INDEX)

    def test_accumulation_indicator_keeps_buy_and_sell_axes_separate(self):
        for expected in (
            "acc.buy_readiness_score",
            "acc.sell_risk_score",
            "buy readiness",
            "sell risk",
            "suggested_tranche_pct",
            "suggested_position_reduction_pct",
        ):
            self.assertIn(expected, INDEX)
        self.assertNotIn("buy_readiness_score-acc.sell_risk_score", INDEX)

    def test_old_digest_fails_closed_to_unavailable_signal(self):
        self.assertIn("const acc=d.accumulation_signal||{", INDEX)
        self.assertIn("signal:'SIGNAL_UNAVAILABLE'", INDEX)
        self.assertIn("ACCUMULATION_SIGNAL_NOT_IN_DIGEST", INDEX)
        self.assertIn("Incomplete data means signal unavailable, not HOLD.", INDEX)

    def test_accumulation_indicator_discloses_confirmation_and_no_execution(self):
        for expected in (
            "acc.confirmation||{}",
            "this run is not counted",
            "multi-run confirmation",
            "does not change the launch posterior or execute trades",
            "DECISION SUPPORT",
        ):
            self.assertIn(expected, INDEX)

    def test_tier1_manual_review_blocker_is_localized(self):
        self.assertIn(
            "TIER1_NEGATIVE_BREACH_REQUIRES_REVIEW:"
            "'Tier 1 porušenie vyžaduje manuálne preverenie'",
            INDEX,
        )
        self.assertIn(
            "TIER1_NEGATIVE_BREACH_REQUIRES_REVIEW:"
            "'Tier 1 breach requires manual review'",
            INDEX,
        )

    def test_accumulation_components_and_reasons_are_digest_driven_and_escaped(self):
        self.assertIn("Object.entries(components)", INDEX)
        self.assertIn("enumLabel('accumulationComponent',key)", INDEX)
        self.assertIn("enumLabel('accumulationReason',item.code)", INDEX)
        self.assertIn("factorList(acc.positive_factors", INDEX)
        self.assertIn("factorList(acc.negative_factors", INDEX)
        self.assertIn("factorList(acc.blocking_factors", INDEX)

    def test_saved_language_is_applied_before_digest_finishes_loading(self):
        handler = (
            "document.querySelectorAll('[data-lang]').forEach("
            "button=>button.addEventListener('click',()=>setLanguage(button.dataset.lang)));"
        )
        self.assertIn(handler + "\napplyLanguage();", INDEX)

    def test_digest_load_error_is_localized(self):
        self.assertIn("UI_LANG==='en'", INDEX)
        self.assertIn("Unable to load digest.json", INDEX)
        self.assertIn("Nepodarilo sa načítať digest.json", INDEX)


    def test_final_production_language_leaks_are_covered(self):
        for source, target in (
            ("85 awarded pri REACHING reference level 15", "85 was awarded upon REACHING"),
            ("Reference-state breaches a active transaction alerts", "Reference-state breaches and active transaction alerts"),
            ("Odchýlky od referenčného stavu a aktívne transakčné upozornenia", "Reference-state breaches and active transaction alerts"),
            ("['Automatický model','Automatic model']", "['Automatický model','Automatic model']"),
            ('"rozsah nie je overený","scope is unverified"', '"rozsah nie je overený","scope is unverified"'),
            ('"Δ trend od ďalšieho behu","trend change from the next run"', '"Δ trend od ďalšieho behu","trend change from the next run"'),
            ('"nové dno","new low"', '"nové dno","new low"'),
            ('"pokles","contraction"', '"pokles","contraction"'),
            ('"Δ ZRO za","Δ ZRO over"', '"Δ ZRO za","Δ ZRO over"'),
            ('"NEURČENÉ","UNRESOLVED"', '"NEURČENÉ","UNRESOLVED"'),
            ('"≈ MTD v USD","≈ MTD in USD"', '"≈ MTD v USD","≈ MTD in USD"'),
        ):
            self.assertIn(source, INDEX)
            self.assertIn(target, INDEX)

    def test_derivatives_use_tracker_observed_regime_as_authority(self):
        for expected in (
            "const observed=der.observed_regime||{};",
            "const lev=observedDerivativeText(observed,pr.zro_change_24h_pct,der.oi_change_24h_pct);",
            "observed.status==='active'?'tracker observed_regime':'fallback pre starší digest'",
            "Math.abs(oc)<=0.5",
            "web ho z ceny a OI znovu neklasifikuje",
        ):
            self.assertIn(expected, INDEX)
        self.assertNotIn("const lev=leverageDesc(pr.zro_change_24h_pct,der.oi_change_24h_pct);", INDEX)
        self.assertNotIn("Math.abs(oc)<0.5", INDEX)

    def test_buyback_uses_v280_monthly_event_contract(self):
        for expected in (
            "const buybackEvent=cw.buyback_event||bb;",
            "buybackEvent.event_status||bb.event_status",
            "buybackEvent.should_report_event===true||bb.should_report_event===true",
            "buybackEvent.repeat_event_suppressed===true||bb.repeat_event_suppressed===true",
            "eventStatus==='completed_this_month'",
            "eventStatus==='new_monthly_buyback'&&shouldReport",
            "eventStatus==='awaiting_monthly_buyback'",
            "eventStatus==='anomaly_outflow'",
            "Stargate revenue a mesačný spätný odkup",
            "mimo runu s novou udalosťou sa MTD zobrazuje iba ako kontext a nie ako nový katalyzátor",
        ):
            self.assertIn(expected, INDEX)

    def test_event_count_plural_is_language_aware(self):
        self.assertIn(
            "c.event_count===1?' event':' events'",
            INDEX,
        )
        self.assertIn(
            "c.event_count===1?' udalosť':' udalostí'",
            INDEX,
        )


    def test_decision_snapshot_is_explicitly_historical(self):
        self.assertIn("Historický záznam rozhodnutia", INDEX)
        self.assertIn("stav v čase rozhodnutia; aktuálny stav je uvedený vyššie", INDEX)
        self.assertIn("Historical decision snapshot", INDEX)
        self.assertIn("state at the time of the decision; the current state is shown above", INDEX)

    def test_legacy_breached_array_is_translated_not_leaked(self):
        self.assertIn("[/breached=\\[\\]/gi,'zoznam odchýlok bol vtedy prázdny']", INDEX)
        self.assertIn("[/breached=\\[\\]/gi,'empty breach list']", INDEX)
        self.assertIn("[/breaches/gi,'odchýlok']", INDEX)


    def test_tier1_stability_is_not_rendered_as_completed_healing(self):
        self.assertNotIn("· heal '+esc(b.stable_count)+'/12'", INDEX)
        self.assertIn("persistent.healing_status", INDEX)
        self.assertIn("stabilné '+stableRuns+' behov · obnovenie blokované", INDEX)
        self.assertIn("stable for '+stableRuns+' runs · healing blocked", INDEX)
        self.assertIn("stabilný počet behov neznamená automatické obnovenie", INDEX)

    def test_freshness_thresholds_derive_from_expected_run_interval(self):
        self.assertIn("const EXPECTED_RUN_INTERVAL_H=8;", INDEX)
        self.assertIn("const FRESH_MAX_AGE_H=EXPECTED_RUN_INTERVAL_H+0.5;", INDEX)
        self.assertIn("const DELAYED_MAX_AGE_H=2*EXPECTED_RUN_INTERVAL_H+0.5;", INDEX)
        self.assertIn("if(ageH>DELAYED_MAX_AGE_H)", INDEX)
        self.assertIn("if(ageH>FRESH_MAX_AGE_H)", INDEX)
        # Fixed thresholds of the earlier, shorter cycle must not return.
        self.assertNotIn("if(ageH>4.5)", INDEX)
        self.assertNotIn("if(ageH>3)", INDEX)

    def test_freshness_states_for_eight_hour_cycle(self):
        node = shutil.which("node")
        if node is None:
            self.skipTest("node is not installed")
        start = INDEX.index("const EXPECTED_RUN_INTERVAL_H=8;")
        end = INDEX.index("\n}\n", INDEX.index("function freshness(rt){", start)) + 3
        script = INDEX[start:end] + """
const ages=[0.1,7.9,8.4,8.6,16.4,16.6,27.2];
const states=ages.map(h=>freshness(new Date(Date.now()-h*3.6e6).toISOString()).cls);
console.log(states.join(","));
console.log(freshness(new Date(Date.now()+3.6e6).toISOString()).cls);
console.log(freshness("").cls);
"""
        result = subprocess.run([node, "-"], input=script, text=True, capture_output=True, check=False)
        self.assertEqual(result.returncode, 0, result.stderr)
        lines = result.stdout.split()
        # One interval is fresh, one missed run is delayed, two or more are stale.
        self.assertEqual(lines[0], "ok,ok,ok,warn,warn,bad,bad")
        # A future timestamp and a missing timestamp stay warnings, never fresh.
        self.assertEqual(lines[1:], ["warn", "warn"])

    def test_footer_update_interval_uses_the_same_constant(self):
        self.assertIn("približne raz za '+EXPECTED_RUN_INTERVAL_H+' h", INDEX)
        self.assertIn("['automatická aktualizácia približne raz za','automatic update approximately once every']", INDEX)
        self.assertNotIn("každé 2 h", INDEX)
        self.assertNotIn("every 2 h", INDEX)
        addon = (ROOT / "decision-support.js").read_text(encoding="utf-8")
        # The addon no longer rewrites the footer interval at runtime.
        self.assertNotIn("každé 4 h", addon)
        self.assertNotIn('getElementById("foot")', addon)


if __name__ == "__main__":
    unittest.main()
