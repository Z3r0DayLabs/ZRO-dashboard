/* ZRO Monitor v3 — presentation only.
 *
 * Renders digest.json published by Z3r0DayLabs/ZRO_monitoring. Nothing here scores,
 * classifies or forecasts: every number shown comes from the digest. Missing inputs are
 * shown as missing, never as zero.
 */
(function (root) {
  "use strict";

  // Expected spacing of production runs (hours). The schedule lives in the external
  // scheduler; change this value when the schedule changes.
  const EXPECTED_RUN_INTERVAL_H = 8;
  const FRESH_MAX_AGE_H = EXPECTED_RUN_INTERVAL_H + 0.5;
  const DELAYED_MAX_AGE_H = 2 * EXPECTED_RUN_INTERVAL_H + 0.5;
  const TZ = "Europe/Bratislava";

  const decisionApi = (typeof module !== "undefined" && module.exports)
    ? require("./decision-support.js")
    : root.ZroDecisionSupportUI;

  // ── helpers ───────────────────────────────────────────────────────────────
  let LANG = "sk";
  const t = (sk, en) => (LANG === "en" ? en : sk);
  const isNum = (v) => typeof v === "number" && Number.isFinite(v);
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const arr = (v) => (Array.isArray(v) ? v : []);
  const esc = (v) => String(v == null ? "—" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const locale = () => (LANG === "en" ? "en-US" : "sk-SK");

  function fmtNum(v, digits) {
    if (!isNum(v)) return "—";
    const d = digits == null ? 0 : digits;
    return new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  }
  function fmtSigned(v, digits) {
    if (!isNum(v)) return "—";
    const s = fmtNum(Math.abs(v), digits);
    return (v > 0 ? "+" : v < 0 ? "−" : "") + s;
  }
  function fmtPct(v, digits, signed) {
    if (!isNum(v)) return "—";
    const d = digits == null ? 1 : digits;
    const body = signed === false ? fmtNum(v, d) : fmtSigned(v, d);
    return LANG === "en" ? body + "%" : body + " %";
  }
  function fmtPp(v, digits) {
    if (!isNum(v)) return "—";
    return fmtSigned(v, digits == null ? 2 : digits) + " pp";
  }
  function compact(v, signed) {
    if (!isNum(v)) return "—";
    const a = Math.abs(v);
    const sign = signed ? (v > 0 ? "+" : v < 0 ? "−" : "") : (v < 0 ? "−" : "");
    const units = LANG === "en"
      ? [[1e9, "B"], [1e6, "M"], [1e3, "k"]]
      : [[1e9, " mld."], [1e6, " mil."], [1e3, " tis."]];
    for (const [size, unit] of units) {
      if (a >= size) return sign + fmtNum(a / size, a / size >= 100 ? 0 : a / size >= 10 ? 1 : 2) + unit;
    }
    return sign + fmtNum(a, a >= 100 || a === 0 ? 0 : 2);
  }
  const fmtZro = (v, signed) => (isNum(v) ? compact(v, signed) + " ZRO" : "—");
  const fmtUsd = (v, signed) => {
    if (!isNum(v)) return "—";
    const c = compact(v, signed);
    const sign = /^[+−]/.test(c) ? c[0] : "";
    return sign + "$" + c.replace(/^[+−]/, "");
  };
  function utcMs(value) {
    if (typeof value !== "string") return null;
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  function fmtTime(value) {
    const ms = utcMs(value);
    if (ms == null) return "—";
    return new Intl.DateTimeFormat(locale(), { timeZone: TZ, day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
  }
  function fmtDate(value) {
    if (typeof value !== "string" || !value) return "—";
    const ms = utcMs(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + "T12:00:00Z" : value.replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? "" : "Z"));
    if (ms == null) return esc(value);
    return new Intl.DateTimeFormat(locale(), { timeZone: TZ, day: "numeric", month: "numeric", year: "numeric" }).format(new Date(ms));
  }
  // The tracker writes zone-less "YYYY-MM-DD HH:MM:SS" strings in Europe/Bratislava time; show them as written.
  function fmtLocal(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(value || ""));
    if (!m) return "—";
    return LANG === "en" ? m[2] + "/" + m[3] + "/" + m[1] + " " + m[4] + ":" + m[5] : (+m[3]) + ". " + (+m[2]) + ". " + m[1] + " " + m[4] + ":" + m[5];
  }
  const humanCode = (code) => String(code || "—").toLowerCase().replace(/_/g, " ");

  // ── labels ────────────────────────────────────────────────────────────────
  const SIGNALS = {
    sk: { BUY: "Nákup", STRONG_BUY: "Silný nákup", SELL: "Redukcia", STRONG_SELL: "Silná redukcia", HOLD: "Držať", BUY_BLOCKED: "Nákup blokovaný", REVIEW_REQUIRED: "Treba revíziu", CONFIRMATION_PENDING: "Čaká na potvrdenie", SIGNAL_UNAVAILABLE: "Nedostupný" },
    en: { BUY: "Buy", STRONG_BUY: "Strong buy", SELL: "Reduce", STRONG_SELL: "Strong reduce", HOLD: "Hold", BUY_BLOCKED: "Buy blocked", REVIEW_REQUIRED: "Review required", CONFIRMATION_PENDING: "Awaiting confirmation", SIGNAL_UNAVAILABLE: "Unavailable" },
  };
  const SIGNAL_TONE = { BUY: "good", STRONG_BUY: "good", SELL: "bad", STRONG_SELL: "bad", HOLD: "neutral", BUY_BLOCKED: "warn", REVIEW_REQUIRED: "warn", CONFIRMATION_PENDING: "neutral", SIGNAL_UNAVAILABLE: "muted" };
  const signalLabel = (s) => (SIGNALS[LANG] || SIGNALS.sk)[s] || humanCode(s);

  const REASONS = {
    CEX_OVERHANG_UNAVAILABLE: ["chýba 24-hodinové porovnanie zásob na burzách", "the 24-hour exchange-supply comparison is missing"],
    PREVIOUS_PRICE_COMPARISON_UNAVAILABLE: ["chýba porovnanie ceny s behom spred 3,5–24,5 h", "no price comparison with a run 3.5–24.5 h earlier"],
    TIER1_NEGATIVE_BREACH_REQUIRES_REVIEW: ["odchýlky Tier 1 čakajú na tvoju revíziu", "Tier 1 deviations await your review"],
    PRIMARY_V2_NOT_PUBLISHED: ["digest neobsahuje rozhodovací signál", "the digest has no decision signal"],
    PRIMARY_RUN_MISMATCH: ["signál nepatrí k tomuto behu", "the signal does not belong to this run"],
    PRIMARY_POLICY_UNSUPPORTED: ["neznáma verzia pravidiel signálu", "unknown decision policy version"],
    NO_DIRECTIONAL_CANDIDATE: ["trh nedáva smerový signál", "no directional market candidate"],
    SUSTAINED_BUILD_STALL: ["dlhodobá stagnácia vývoja Akita", "sustained Akita build stall"],
    DIRECT_PUBLIC_ZERO_ARTIFACT_MISSING: ["chýba priamy verejný artefakt Zero (testnet, dokumentácia, chain ID, RPC, explorer)", "no direct public Zero artifact yet (testnet, docs, chain ID, RPC, explorer)"],
  };
  const reason = (code) => { const r = REASONS[code]; return r ? t(r[0], r[1]) : humanCode(code); };

  const REGIMES = {
    sk: { LONG_FLUSH: "Výplach longov", SHORT_SQUEEZE: "Short squeeze", LEVERAGED_SELL_OFF: "Pákový výpredaj", LEVERAGED_RALLY: "Pákový rast", EARLY_RECOVERY: "Skoré zotavenie", ABSORPTION: "Absorpcia predajného tlaku", SPOT_SELLING: "Agresívny spotový predaj", SPOT_ACCUMULATION: "Spotová akumulácia", THIN_LIQUIDITY_DROP: "Pokles pri tenkej likvidite", LEVERAGE_BUILD_DURING_WEAKNESS: "Rast páky počas slabosti", LEVERAGE_BUILD_DURING_STRENGTH: "Rast páky počas sily", BALANCED_OR_INDETERMINATE: "Vyvážené / neurčené" },
    en: { LONG_FLUSH: "Long flush", SHORT_SQUEEZE: "Short squeeze", LEVERAGED_SELL_OFF: "Leveraged sell-off", LEVERAGED_RALLY: "Leveraged rally", EARLY_RECOVERY: "Early recovery", ABSORPTION: "Selling-pressure absorption", SPOT_SELLING: "Aggressive spot selling", SPOT_ACCUMULATION: "Spot accumulation", THIN_LIQUIDITY_DROP: "Thin-liquidity drop", LEVERAGE_BUILD_DURING_WEAKNESS: "Leverage build during weakness", LEVERAGE_BUILD_DURING_STRENGTH: "Leverage build during strength", BALANCED_OR_INDETERMINATE: "Balanced / indeterminate" },
  };
  const DRIVERS = {
    sk: { AGGRESSIVE_SPOT_BUYING: "Agresívne spotové nákupy", AGGRESSIVE_SPOT_SELLING: "Agresívny spotový predaj", LEVERAGE_BUILD: "Rast otvorenej páky", DELEVERAGING: "Pokles otvorenej páky", LONG_LIQUIDATION_PRESSURE: "Likvidácie longov", SHORT_LIQUIDATION_PRESSURE: "Likvidácie shortov", WHALE_BALANCE_ACCUMULATION: "Rast zostatkov veľkých peňaženiek", WHALE_BALANCE_DISTRIBUTION: "Pokles zostatkov veľkých peňaženiek", CEX_SUPPLY_BUILD: "Rast zásoby na burzách", CEX_SUPPLY_RELIEF: "Pokles zásoby na burzách", BID_SIDE_SUPPORT: "Podpora na strane nákupu", ASK_SIDE_PRESSURE: "Tlak na strane predaja", THIN_LIQUIDITY_AMPLIFIER: "Tenká likvidita zosilňuje pohyb", RELATIVE_WEAKNESS: "Relatívna slabosť", RELATIVE_STRENGTH: "Relatívna sila", SELLER_OVERHANG_OPENING: "Otvára sa predajný previs", SELLER_OVERHANG_CLOSING: "Predajný previs sa zatvára", CEX_WITHDRAWAL_SUPPLY_RELIEF: "Odlev z búrz", CEX_DEPOSIT_SUPPLY_RISK: "Vklady na burzy" },
    en: { AGGRESSIVE_SPOT_BUYING: "Aggressive spot buying", AGGRESSIVE_SPOT_SELLING: "Aggressive spot selling", LEVERAGE_BUILD: "Leverage build", DELEVERAGING: "Deleveraging", LONG_LIQUIDATION_PRESSURE: "Long liquidation pressure", SHORT_LIQUIDATION_PRESSURE: "Short liquidation pressure", WHALE_BALANCE_ACCUMULATION: "Large-wallet accumulation", WHALE_BALANCE_DISTRIBUTION: "Large-wallet distribution", CEX_SUPPLY_BUILD: "Exchange supply build", CEX_SUPPLY_RELIEF: "Exchange supply relief", BID_SIDE_SUPPORT: "Bid-side support", ASK_SIDE_PRESSURE: "Ask-side pressure", THIN_LIQUIDITY_AMPLIFIER: "Thin liquidity amplifies moves", RELATIVE_WEAKNESS: "Relative weakness", RELATIVE_STRENGTH: "Relative strength", SELLER_OVERHANG_OPENING: "Seller overhang opening", SELLER_OVERHANG_CLOSING: "Seller overhang closing", CEX_WITHDRAWAL_SUPPLY_RELIEF: "Exchange outflow", CEX_DEPOSIT_SUPPLY_RISK: "Exchange deposits" },
  };
  const regimeLabel = (c) => (REGIMES[LANG] || REGIMES.sk)[c] || humanCode(c);
  const driverLabel = (c) => (DRIVERS[LANG] || DRIVERS.sk)[c] || humanCode(c);

  const DIMENSIONS = {
    build_execution: ["Realizácia vývoja", "Build execution"],
    public_launch_artifacts: ["Verejné launch artefakty", "Public launch artifacts"],
    network_technical_readiness: ["Technická pripravenosť siete", "Network technical readiness"],
    ecosystem_launch_readiness: ["Pripravenosť ekosystému", "Ecosystem readiness"],
    security_readiness: ["Bezpečnostná pripravenosť", "Security readiness"],
    tier1_integrity: ["Integrita držiteľov Tier 1", "Tier 1 holder integrity"],
  };
  const SUBSTANCE = { heavy: ["výrazný", "heavy"], moderate: ["stredný", "moderate"], maintenance: ["údržba", "maintenance"], none: ["žiadny", "none"] };
  const MOMENTUM = { accelerating: ["zrýchľuje", "accelerating"], steady: ["stabilné", "steady"], slowing: ["spomaľuje", "slowing"], quiet: ["ticho", "quiet"] };
  const BUCKETS = {
    eoa_whale: ["Veľké súkromné peňaženky", "Large private wallets"], institutions: ["Inštitúcie (custody, multisig)", "Institutions (custody, multisig)"],
    cex: ["Burzy", "Exchanges"], protocol_treasury: ["Protokol a treasury", "Protocol and treasury"], market_maker: ["Tvorcovia trhu", "Market makers"], other_contract: ["Ostatné kontrakty", "Other contracts"],
  };
  const GATES = { build_stall: ["stagnácia vývoja", "build stall"], negative_launch_evidence: ["negatívne launch dôkazy", "negative launch evidence"] };
  const lbl = (map, key) => { const v = map[key]; return v ? t(v[0], v[1]) : humanCode(key); };

  // ── freshness ─────────────────────────────────────────────────────────────
  function freshness(iso, nowMs) {
    const ms = utcMs(iso);
    if (ms == null) return { tone: "warn", label: t("čas behu neznámy", "run time unknown"), ageH: null };
    const ageH = ((nowMs == null ? Date.now() : nowMs) - ms) / 36e5;
    if (ageH < -0.1) return { tone: "warn", label: t("čas behu je v budúcnosti", "run time is in the future"), ageH };
    const age = fmtNum(Math.max(ageH, 0), 1) + " h";
    if (ageH > DELAYED_MAX_AGE_H) return { tone: "bad", label: t("zastarané · ", "stale · ") + age, ageH };
    if (ageH > FRESH_MAX_AGE_H) return { tone: "warn", label: t("oneskorené · ", "delayed · ") + age, ageH };
    return { tone: "good", label: t("aktuálne · ", "current · ") + age, ageH };
  }

  // ── small builders ────────────────────────────────────────────────────────
  const chip = (text, tone) => '<span class="chip ' + (tone || "") + '">' + esc(text) + "</span>";
  const row = (k, v, tone) => '<div class="row"><span class="k">' + esc(k) + '</span><span class="v ' + (tone || "") + '">' + v + "</span></div>";
  const card = (title, body, opts) => {
    const o = opts || {};
    return '<article class="card ' + (o.cls || "") + '"' + (o.id ? ' id="' + o.id + '"' : "") + ">"
      + '<header class="card-h"><h3>' + esc(title) + "</h3>" + (o.badge ? chip(o.badge[0], o.badge[1]) : "") + "</header>"
      + body + (o.note ? '<p class="note">' + esc(o.note) + "</p>" : "") + "</article>";
  };
  const toneOf = (v, invert) => (!isNum(v) || v === 0 ? "" : (v > 0) !== !!invert ? "good" : "bad");

  function sparkline(series, tone) {
    const pts = arr(series).filter(isNum);
    if (pts.length < 2) return "";
    const min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1;
    const w = 120, h = 32;
    const path = pts.map((v, i) => (i ? "L" : "M") + (i * w / (pts.length - 1)).toFixed(1) + " " + (h - 2 - (v - min) / span * (h - 4)).toFixed(1)).join(" ");
    return '<svg class="spark ' + (tone || "") + '" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + path + '"/></svg>';
  }

  // ── 1. overview ───────────────────────────────────────────────────────────
  function decisionTile(d) {
    const v = decisionApi ? decisionApi.view(d) : { signal: "SIGNAL_UNAVAILABLE", missing: true, reason: "PRIMARY_V2_NOT_PUBLISHED" };
    const tone = SIGNAL_TONE[v.signal] || "muted";
    let lines = "";
    if (v.missing) {
      { const txt = reason(v.reason); lines += "<p>" + esc(txt.charAt(0).toUpperCase() + txt.slice(1) + ".") + "</p>"; }
    } else {
      const gaps = arr(v.data_gaps), blockers = arr(obj(v.guardrails).buy_blockers);
      if (v.signal === "SIGNAL_UNAVAILABLE" && gaps.length) { const txt = gaps.map(reason).join("; "); lines += "<p>" + esc(txt.charAt(0).toUpperCase() + txt.slice(1) + ".") + "</p>"; }
      if (v.signal !== "SIGNAL_UNAVAILABLE") {
        lines += row(t("Trh", "Market"), esc(signalLabel(v.market_signal)));
        if (v.raw_candidate_signal && v.raw_candidate_signal !== v.signal) lines += row(t("Kandidát pred blokátormi", "Candidate before guards"), esc(signalLabel(v.raw_candidate_signal)));
        const c = obj(v.action_confirmation);
        if (isNum(c.required_runs)) lines += row(t("Potvrdenie", "Confirmation"), esc(fmtNum(c.streak) + " / " + fmtNum(c.required_runs) + t(" behov", " runs")));
        if (gaps.length) lines += row(t("Chýbajúce vstupy", "Missing inputs"), esc(gaps.map(reason).join("; ")), "warn");
      }
      if (blockers.length) lines += '<p class="warn-text">' + esc(t("Nákup blokuje: ", "Buying blocked by: ") + blockers.map(reason).join("; ")) + "</p>";
    }
    return '<article class="tile tone-' + tone + '" data-tile="decision">'
      + '<div class="tile-k">' + esc(t("Rozhodovací signál", "Decision signal")) + "</div>"
      + '<div class="tile-v">' + esc(signalLabel(v.signal)) + "</div>" + lines
      + '<p class="note">' + esc(t("Podpora rozhodovania, nie pokyn na obchod. Zero launch posterior nemení.", "Decision support, not a trade instruction. Does not change the Zero launch posterior.")) + "</p></article>";
  }

  function thesisTile(d) {
    const p = obj(d.posterior), ap = obj(p.analyst_posterior), mp = obj(p.model_posterior), rv = obj(p.review_engine);
    const value = isNum(ap.value) ? ap.value : p.value;
    let lines = row(t("Hodnotí", "Owner"), esc(t("analytik · revízia ", "analyst · reviewed ") + fmtDate(ap.updated || p.updated)));
    if (isNum(mp.value)) lines += row(t("Automatické dôkazy", "Automatic evidence"), esc(fmtNum(mp.value, 1) + " / 100") + ' <span class="muted">' + esc(t("(pokrýva ", "(covers ") + fmtNum(mp.full_framework_coverage_pct) + t(" % rámca)", "% of the framework)")) + "</span>");
    if (rv.review_required) {
      const dir = rv.direction === "DOWN" ? t("nadol", "down") : rv.direction === "UP" ? t("nahor", "up") : humanCode(rv.direction);
      const target = isNum(rv.recommended_value) && rv.recommended_value !== value ? " (" + fmtNum(value) + " → " + fmtNum(rv.recommended_value) + (LANG === "en" ? "%" : " %") + ")" : "";
      lines += '<p class="warn-text">' + esc(t("Revízia odporúča posun ", "Review recommends moving ") + dir + target + ": " + arr(rv.review_reasons).map(reason).join("; ")) + "</p>";
    }
    return '<article class="tile tone-accent" data-tile="thesis">'
      + '<div class="tile-k">' + esc(t("Zero launch · pravdepodobnosť tézy", "Zero launch · thesis probability")) + "</div>"
      + '<div class="tile-v">' + esc(isNum(value) ? fmtNum(value) + (LANG === "en" ? "%" : " %") : "—") + "</div>" + lines + "</article>";
  }

  function priceTile(d) {
    const pr = obj(d.price), zb = obj(obj(d.trajectories).zro_btc);
    const tone = toneOf(pr.zro_change_24h_pct);
    let lines = row("24 h", esc(fmtPct(pr.zro_change_24h_pct, 2)), tone);
    lines += row("ZRO/BTC", esc(fmtNum(pr.zro_btc_sat) + " sat") + (isNum(zb.off_floor_pct) ? ' <span class="muted">' + esc(fmtPct(zb.off_floor_pct, 1) + t(" nad minimom", " above low")) + "</span>" : ""));
    lines += row(t("Oproti BTC / ETH (24 h)", "Versus BTC / ETH (24 h)"), esc(fmtPp(pr.outperform_vs_btc_pp) + " / " + fmtPp(pr.outperform_vs_eth_pp)));
    return '<article class="tile tone-' + (tone || "neutral") + '" data-tile="price">'
      + '<div class="tile-k">' + esc(t("Cena ZRO", "ZRO price")) + "</div>"
      + '<div class="tile-v">' + esc(isNum(pr.zro_usd) ? "$" + fmtNum(pr.zro_usd, 4) : "—") + sparkline(zb.series, tone) + "</div>" + lines + "</article>";
  }

  // ── 2. attention ──────────────────────────────────────────────────────────
  function attentionItems(d, nowMs) {
    const items = [];
    const push = (tone, text) => items.push({ tone, text });
    const fr = freshness(obj(d.meta).run_time_iso_utc, nowMs);
    if (fr.tone !== "good") push(fr.tone, t("Dáta nie sú aktuálne: posledný beh pred ", "Data is not current: last run ") + (isNum(fr.ageH) ? fmtNum(fr.ageH, 1) + " h" : "—") + t(". Pozri históriu behov trackera.", " ago. Check the tracker's run history."));
    const p = obj(d.posterior), rv = obj(p.review_engine);
    if (rv.review_required) push("warn", t("Revízia posterioru odporúča posun ", "The posterior review recommends moving ") + (rv.direction === "DOWN" ? t("nadol", "down") : t("nahor", "up")) + (isNum(rv.current_value) && isNum(rv.recommended_value) && rv.current_value !== rv.recommended_value ? " (" + fmtNum(rv.current_value) + " → " + fmtNum(rv.recommended_value) + (LANG === "en" ? "%" : " %") + ")" : "") + ": " + arr(rv.review_reasons).map(reason).join("; ") + t(". Posterior sa sám nemení.", ". The posterior does not change on its own."));
    const t1 = obj(d.tier1_integrity), g = obj(obj(d.decision_support).guardrails);
    if (t1.manual_review_required && isNum(t1.active_breach_count) && t1.active_breach_count > 0) {
      const blocks = arr(g.buy_blockers).includes("TIER1_NEGATIVE_BREACH_REQUIRES_REVIEW");
      push("warn", fmtNum(t1.active_breach_count) + t(" odchýlok Tier 1 od stavu z ", " Tier 1 deviations from the baseline of ") + fmtLocal(t1.captured_at).split(" ").slice(0, LANG === "en" ? 1 : 3).join(" ") + t(" čaká na tvoju revíziu", " await your review") + (blocks ? t("; dovtedy je nákupný signál blokovaný.", "; until then the buy signal stays blocked.") : "."));
    }
    const ver = obj(obj(p.verification).freshness);
    if (ver.freshness_status === "stale") push("warn", t("Overenie oficiálnych zdrojov tézy je staré ", "The official-source verification of the thesis is ") + fmtNum(ver.age_days) + t(" dní (limit ", " days old (limit ") + fmtNum(ver.max_age_days) + t(").", ")."));
    const ak = obj(obj(d.github_core).akita);
    if (isNum(ak.commits_7d) && ak.commits_7d === 0) push("warn", t("Akita: žiadny commit za 7 dní, posledný pred ", "Akita: no commit in 7 days, last one ") + fmtNum(ak.days_since_commit) + t(" dňami.", " days ago."));
    const xs = obj(d.cross_chain_supply);
    if (xs.supply_invariant_status && xs.supply_invariant_status !== "consistent") push("bad", t("Kontrola celkovej zásoby ZRO naprieč reťazcami nesedí: ", "Cross-chain ZRO supply check failed: ") + humanCode(xs.supply_invariant_status) + ".");
    const ds = obj(d.decision_support);
    if (ds.status && ds.status !== "active" && arr(ds.data_gaps).length) push("info", t("Rozhodovací signál čaká na vstupy: ", "The decision signal is waiting for inputs: ") + arr(ds.data_gaps).map(reason).join("; ") + ".");
    const now = nowMs == null ? Date.now() : nowMs;
    for (const s of arr(rv.independent_readiness_signals)) {
      const ms = utcMs(String(s.event_date || "") + "T12:00:00Z");
      if (ms != null && now - ms <= 7 * 864e5) push("good", t("Nový launch signál ", "New launch signal ") + fmtDate(s.event_date) + ": " + (s.title || humanCode(s.event_id)));
    }
    for (const s of arr(rv.negative_launch_signals)) push("bad", t("Negatívny launch signál ", "Negative launch signal ") + fmtDate(s.event_date) + ": " + (s.title || humanCode(s.event_id)));
    return items;
  }
  function attention(d, nowMs) {
    const items = attentionItems(d, nowMs);
    if (!items.length) return '<p class="calm">' + esc(t("Nič nevyžaduje tvoju pozornosť.", "Nothing needs your attention.")) + "</p>";
    return '<ul class="attention">' + items.map((i) => '<li class="' + i.tone + '">' + esc(i.text) + "</li>").join("") + "</ul>";
  }

  // ── 3. thesis ─────────────────────────────────────────────────────────────
  function thesisSection(d) {
    const p = obj(d.posterior), lf = obj(p.launch_framework), mp = obj(p.model_posterior), scores = obj(mp.dimension_scores), rv = obj(p.review_engine);
    let dims = '<table class="tbl"><thead><tr><th>' + esc(t("Dimenzia", "Dimension")) + "</th><th>" + esc(t("Váha", "Weight")) + "</th><th>" + esc(t("Hodnotenie", "Assessment")) + "</th></tr></thead><tbody>";
    for (const dim of arr(lf.dimensions)) {
      const s = obj(scores[dim.id]);
      const val = s.status === "active" && isNum(s.score) ? fmtNum(s.score, 0) + " / 100 " + t("(automaticky)", "(automatic)") : t("analytik", "analyst");
      dims += "<tr><td>" + esc(lbl(DIMENSIONS, dim.id)) + "</td><td class=\"nowrap\">" + esc(fmtNum(dim.weight_pct) + (LANG === "en" ? "%" : " %")) + "</td><td>" + esc(val) + "</td></tr>";
    }
    dims += "</tbody></table>";
    const gateStatus = rv.gate_status === "BLOCKED" ? t("zablokovaný", "blocked") : rv.gate_status === "MET" ? t("podmienka splnená", "condition met") : humanCode(rv.gate_status);
    if (/^\d+_to_\d+$/.test(String(rv.gate || ""))) dims += row(t("Ďalší stupeň", "Next gate"), esc(String(rv.gate).replace("_to_", " → ") + " % · " + gateStatus));
    else if (rv.gate) dims += row(t("Kontrola nadol", "Downgrade check"), esc((GATES[rv.gate] ? t(GATES[rv.gate][0], GATES[rv.gate][1]) : humanCode(rv.gate)) + " · " + gateStatus), rv.gate_status === "MET" ? "warn" : "");
    if (arr(rv.blocking_factors).length) dims += '<p class="muted">' + esc(arr(rv.blocking_factors).map(reason).join("; ")) + "</p>";
    let out = card(t("Šesť launch dimenzií", "Six launch dimensions"), dims, { cls: "wide", note: t("Váhy sú priority dôkazov, nie vzorec. Pravdepodobnosť určuje analytik.", "Weights are evidence priorities, not a formula. The analyst sets the probability.") });

    const ak = obj(obj(d.github_core).akita), mi = obj(ak.momentum_info);
    const ratio = isNum(ak.commits_7d) && isNum(mi.baseline_7d) && mi.baseline_7d > 0 ? ak.commits_7d / mi.baseline_7d : null;
    let akBody = row(t("Commity za 7 dní", "Commits in 7 days"), esc(fmtNum(ak.commits_7d) + t(" (referencia ", " (reference ") + fmtNum(mi.baseline_7d) + ")"), isNum(ratio) && ratio < 0.5 ? "bad" : "");
    akBody += row(t("Predchádzajúcich 7 dní", "Previous 7 days"), esc(fmtNum(mi.commits_prev_7d)));
    akBody += row(t("Posledný commit", "Last commit"), esc(isNum(ak.days_since_commit) ? t("pred ", "") + fmtNum(ak.days_since_commit) + t(" dňami", " days ago") + (isNum(mi.days_since_commit_workdays) ? t(" (", " (") + fmtNum(mi.days_since_commit_workdays) + t(" prac. dní)", " workdays)") : "") : "—"));
    akBody += row(t("Tempo", "Momentum"), esc(lbl(MOMENTUM, mi.momentum)));
    akBody += row(t("Rozsah zmien za 7 dní", "Change substance in 7 days"), esc(lbl(SUBSTANCE, mi.build_substance) + (isNum(mi.substantive_7d) ? " · " + fmtNum(mi.substantive_7d) + t(" podstatných", " substantive") : "")));
    const hits = arr(mi.milestone_hits);
    if (hits.length) akBody += row(t("Míľniky za 7 dní", "Milestones in 7 days"), esc(Array.from(new Set(hits.map((h) => h.kw))).join(" · ")));
    if (ak.last_commit_msg) akBody += '<p class="muted mono-s">' + esc(t("Posledný commit: ", "Last commit: ") + String(ak.last_commit_msg).split("\n")[0].slice(0, 110)) + "</p>";
    out += card(t("Vývoj · Akita (ZK dokazovanie)", "Build · Akita (ZK proving)"), akBody, { badge: [lbl(MOMENTUM, mi.momentum), mi.momentum === "accelerating" || mi.momentum === "steady" ? "good" : "warn"] });

    const sig = arr(rv.independent_readiness_signals).concat(arr(rv.negative_launch_signals).map((s) => Object.assign({ negative: true }, s)));
    let sBody = sig.length ? '<ul class="list">' + sig.slice().sort((a, b) => String(b.event_date).localeCompare(String(a.event_date))).map((s) => '<li class="' + (s.negative ? "bad" : "good") + '"><span class="muted">' + esc(fmtDate(s.event_date)) + "</span> " + (s.primary_source && /^https:\/\//.test(s.primary_source) ? '<a href="' + esc(s.primary_source) + '" rel="noopener noreferrer" target="_blank">' + esc(s.title || s.event_id) + "</a>" : esc(s.title || s.event_id)) + "</li>").join("") + "</ul>" : '<p class="muted">' + esc(t("Žiadne nové nezávislé signály od poslednej revízie.", "No new independent signals since the last review.")) + "</p>";
    out += card(t("Launch signály od poslednej revízie", "Launch signals since the last review"), sBody);

    let notes = "";
    if (p.note) notes += "<details><summary>" + esc(t("Poznámka analytika z revízie ", "Analyst note from the review of ") + fmtDate(p.updated)) + '</summary><p class="pre">' + esc(p.note) + "</p></details>";
    if (p.watch) notes += "<details><summary>" + esc(t("Pravidlá posunu posterioru", "Rules for moving the posterior")) + '</summary><p class="pre">' + esc(p.watch) + "</p></details>";
    if (notes) out += card(t("Záznam analytika", "Analyst record"), notes, { cls: "wide" });
    return out;
  }

  // ── 4. market ─────────────────────────────────────────────────────────────
  function marketSection(d) {
    const mi = obj(d.market_interpretation), regime = obj(mi.price_regime), mre = obj(obj(d.market_regime_evaluation).aggregates), hz = obj(mre.by_horizon);
    let body = "";
    if (regime.status === "active") {
      body += '<div class="big">' + esc(regimeLabel(regime.regime)) + '</div><p class="muted">' + esc(t("dôvera ", "confidence ") + fmtNum(regime.confidence_pct) + (LANG === "en" ? "%" : " %") + t(" · popis aktuálneho stavu, nie príčina ani predpoveď", " · describes the current state, not a cause or forecast")) + "</p>";
    } else body += '<p class="muted">' + esc(t("Režim nie je k dispozícii.", "No regime available.")) + "</p>";
    const drivers = arr(mi.ranked_drivers).slice(0, 4);
    if (drivers.length) body += '<ul class="drivers">' + drivers.map((x) => '<li><span class="dir ' + (x.direction === "bullish" ? "good" : x.direction === "bearish" ? "bad" : "") + '">' + (x.direction === "bullish" ? "▲" : x.direction === "bearish" ? "▼" : "•") + "</span>" + esc(driverLabel(x.code)) + '<span class="muted"> · ' + esc(t("sila ", "strength ") + fmtNum(x.strength, 0)) + "</span></li>").join("") + "</ul>";
    const h6 = obj(hz["6h"]), h24 = obj(hz["24h"]);
    if (mre.status === "active" && isNum(h6.continuation_rate_pct) && isNum(h24.continuation_rate_pct)) {
      body += '<p class="note">' + esc(t("Historicky sa cena po režime pohla rovnakým smerom v ", "Historically, price continued in the regime's direction in ") + fmtPct(h6.continuation_rate_pct, 0, false) + t(" prípadov do 6 h a v ", " of cases within 6 h and ") + fmtPct(h24.continuation_rate_pct, 0, false) + t(" do 24 h (", " within 24 h (n = ") + fmtNum(h6.eligible_outcomes) + " / " + fmtNum(h24.eligible_outcomes) + t("). Nepoužívať ako predpoveď.", "). Not a forecast.")) + "</p>";
    }
    let out = card(t("Prečo sa cena hýbe", "Why the price is moving"), body, { cls: "wide" });

    const spot = obj(obj(obj(d.price_intelligence).spot_execution).binance), win = obj(spot.windows);
    let cvd = "";
    for (const k of ["2h", "6h", "24h"]) {
      const w = obj(win[k]);
      if (w.status === "active") cvd += row(k, esc(fmtUsd(w.cvd_quote_usd, true)) + ' <span class="muted">' + esc(t("podiel nákupov ", "buy share ") + fmtPct(isNum(w.taker_buy_quote_ratio) ? w.taker_buy_quote_ratio * 100 : null, 0, false)) + "</span>", toneOf(w.cvd_quote_usd));
    }
    out += card(t("Spotové obchody na Binance (CVD)", "Spot trading on Binance (CVD)"), cvd || '<p class="muted">—</p>', { note: t("Rozdiel agresívnych nákupov a predajov v USD. Neurčuje, kto nakupuje.", "Aggressive buys minus sells in USD. Does not identify who trades.") });

    const pi = obj(d.price_intelligence), comp = obj(pi.derivatives_composite), tr = obj(obj(d.trajectories).derivatives);
    let der = "";
    if (comp.status === "active") {
      der += row(t("Otvorené pozície 24 h", "Open interest 24 h"), esc(fmtPct(comp.oi_change_24h_pct, 2)) + ' <span class="muted">' + esc(fmtUsd(comp.open_interest_usd_total)) + "</span>", "");
      der += row(t("Burzy", "Venues"), esc(arr(comp.constituents).map((c) => String(c.venue).toUpperCase() + " " + fmtPct(c.oi_change_24h_pct, 1)).join(" · ")));
    } else der += '<p class="muted">' + esc(t("Súhrn derivátov nie je k dispozícii.", "Derivatives composite unavailable.")) + "</p>";
    if (isNum(tr.funding_now_pct)) der += row("Funding", esc(fmtPct(tr.funding_now_pct, 3)));
    if (isNum(tr.ls_now)) der += row(t("Pomer účtov long/short", "Long/short account ratio"), esc(fmtNum(tr.ls_now, 2)));
    const liq = obj(obj(obj(obj(pi.derivatives_by_venue).gate).liquidations).windows)["24h"];
    if (obj(liq).status === "active") der += row(t("Likvidácie 24 h (Gate)", "Liquidations 24 h (Gate)"), esc("long " + fmtUsd(liq.long_liquidations_usd) + " · short " + fmtUsd(liq.short_liquidations_usd)));
    out += card(t("Deriváty (OKX + Gate)", "Derivatives (OKX + Gate)"), der, { note: t("Zmena otvorených pozícií sama neurčuje smer long/short.", "A change in open interest alone does not reveal long/short direction.") });

    const cx = obj(d.cex_aggregate), co = obj(obj(d.trajectories).cex_overhang);
    let cexBody = '<div class="big">' + esc(fmtZro(cx.total_zro)) + "</div>" + '<p class="muted">' + esc(fmtPct(cx.pct_circulating, 2, false) + t(" obehu na ", " of circulating supply on ") + fmtNum(cx.tracked_hot_wallets) + t(" peňaženkách búrz", " exchange wallets")) + "</p>";
    cexBody += sparkline(co.series, "");
    cexBody += row(t("Zmena oproti minulému behu", "Change since previous run"), esc(fmtPp(co.delta_vs_prev_pp, 3)), toneOf(co.delta_vs_prev_pp, true));
    cexBody += row(t("Zmena za 24 h", "Change in 24 h"), esc(co.delta_vs_24h_status === "available" ? fmtPp(co.delta_vs_24h_pp, 3) : t("zatiaľ nedostupná", "not yet available")), co.delta_vs_24h_status === "available" ? toneOf(co.delta_vs_24h_pp, true) : "muted");
    cexBody += row(t("Čistý tok v tomto behu", "Net flow this run"), esc(fmtZro(cx.net_flow_run, true)), toneOf(cx.net_flow_run, true));
    out += card(t("Zásoba ZRO na burzách", "ZRO supply on exchanges"), cexBody, { note: t("Prílev na burzy je riziko vyššej ponuky, nie potvrdený predaj.", "Exchange inflow is a supply risk, not a confirmed sale.") });

    const fb = obj(d.flow_breadth), br = obj(fb.breadth_holders), wq = obj(mi.whale_flow_quality);
    let wb = "";
    if (fb.status === "active") {
      wb += '<div class="big ' + toneOf(fb.net_whale_flow_24h) + '">' + esc(fmtZro(fb.net_whale_flow_24h, true)) + '</div><p class="muted">' + esc(t("čistý tok veľkých peňaženiek za 24 h (bez búrz)", "net large-wallet flow in 24 h (excluding exchanges)")) + "</p>";
      wb += row(t("Pribúda / ubúda", "Adding / reducing"), esc(fmtNum(br.accumulating) + " / " + fmtNum(br.distributing) + t(" peňaženiek z ", " wallets of ") + fmtNum(br.total)));
      if (isNum(wq.classified_abs_flow_pct)) wb += row(t("Ekonomicky vysvetlené", "Economically explained"), esc(fmtPct(wq.classified_abs_flow_pct, 0, false)), wq.classified_abs_flow_pct < 50 ? "warn" : "");
      if (isNum(wq.directional_classified_net_whale_flow_24h_zro)) wb += row(t("Podložené CEX transfermi", "Backed by CEX transfers"), esc(fmtZro(wq.directional_classified_net_whale_flow_24h_zro, true)), toneOf(wq.directional_classified_net_whale_flow_24h_zro));
      if (isNum(wq.unclassified_net_whale_flow_24h_zro)) wb += row(t("Neklasifikované (iba pásmo neistoty)", "Unclassified (uncertainty only)"), esc(fmtZro(wq.unclassified_net_whale_flow_24h_zro, true)), "muted");
      const top = arr(wq.top_movers).slice(0, 3);
      if (top.length) wb += '<ul class="list compact">' + top.map((m) => "<li>" + esc(m.label || String(m.address).slice(0, 10)) + ' <span class="' + toneOf(m.delta_zro) + '">' + esc(fmtZro(m.delta_zro, true)) + "</span></li>").join("") + "</ul>";
    } else wb = '<p class="muted">' + esc(t("Okno 24 h nie je úplné.", "The 24-hour window is incomplete.")) + "</p>";
    out += card(t("Veľké peňaženky", "Large wallets"), wb, { note: t("Zmena zostatku nie je potvrdený nákup ani predaj; môže ísť o presuny medzi vlastnými adresami.", "A balance change is not a confirmed buy or sale; it may be a transfer between own addresses.") });

    const se = obj(obj(d.price_outlook).seller_exhaustion);
    if (isNum(se.total_remaining_zro)) {
      let sb = '<div class="big">' + esc(fmtPct(se.total_pct_distributed, 1, false)) + '</div><p class="muted">' + esc(t("už odoslaných na burzy", "already sent to exchanges")) + "</p>";
      sb += row(t("Zostáva v kohorte", "Left in the cohort"), esc(fmtZro(se.total_remaining_zro)));
      sb += row(t("Najväčší predajca ešte má", "Largest seller still holds"), esc(fmtZro(se.main_seller_remaining_zro)));
      sb += row(t("Takmer vyčerpaných adries", "Nearly empty addresses"), esc(fmtNum(se.sellers_near_empty)));
      out += card(t("Opakovaní predajcovia", "Repeat sellers"), sb, { note: t("Adresy, ktoré opakovane posielali ZRO na burzy. Vklad nie je realizovaný predaj.", "Addresses that repeatedly sent ZRO to exchanges. A deposit is not a realised sale.") });
    }
    return out;
  }

  // ── 5. network and value capture ─────────────────────────────────────────
  function networkSection(d) {
    let out = "";
    const lz = obj(d.lz_network), m = obj(lz.messages), vol = obj(lz.volume_usd), ch = obj(lz.chains);
    if (isNum(m.total)) {
      let b = row(t("Správy 24 h / 30 dní", "Messages 24 h / 30 days"), esc(compact(m.h24) + " / " + compact(m.d30)));
      b += row(t("Objem 24 h / 30 dní", "Volume 24 h / 30 days"), esc(fmtUsd(vol.h24) + " / " + fmtUsd(vol.d30)));
      b += row(t("Spolu od spustenia", "Total since launch"), esc(compact(m.total) + t(" správ · ", " messages · ") + fmtUsd(vol.total)));
      b += row(t("Pripojené siete", "Connected chains"), esc(fmtNum(ch.mainnet) + " mainnet · " + fmtNum(ch.testnet) + " testnet"));
      out += card(t("Používanie LayerZero", "LayerZero usage"), b, { note: ch.from_cache ? t("Počty sietí sú z uloženého načítania ", "Chain counts come from a cached fetch of ") + fmtLocal(ch.last_fetch) + "." : null });
    }

    const fees = obj(d.lz_application_fees), w24 = obj(obj(fees.windows)["24h"]);
    if (fees.status && isNum(w24.known_usd)) {
      const chains = Object.keys(obj(fees.latest_chains)).length, errs = Object.keys(obj(fees.errors));
      let b = '<div class="big">' + esc(fmtUsd(w24.known_usd)) + '</div><p class="muted">' + esc(t("poplatky aplikácií za 24 h · ", "application fees in 24 h · ") + compact(w24.messages) + t(" správ", " messages")) + "</p>";
      b += row(t("Ocenené správy", "Priced messages"), esc(fmtPct(w24.priced_pct, 0, false)));
      b += row(t("Sledované siete", "Monitored chains"), esc(fmtNum(chains) + (errs.length ? t(" (chyba: ", " (error: ") + errs.join(", ") + ")" : "")), errs.length ? "warn" : "");
      b += row(t("Úplnosť okien", "Window completeness"), esc(w24.complete ? t("úplné", "complete") : t("zber prebieha, okná ešte nie sú úplné", "collection in progress, windows not yet complete")), w24.complete ? "" : "warn");
      out += card(t("Poplatky aplikácií LayerZero", "LayerZero application fees"), b, { note: t("Poplatky Executor + DVN odoslaných správ v USD. Nie je to príjem ZRO.", "Executor + DVN fees of sent messages in USD. This is not ZRO revenue.") });
    }

    const cw = obj(obj(d.price_outlook).catalyst_watch), rev = obj(cw.stargate_revenue_usd), bb = obj(obj(d.cex_aggregate).buyback), fp = obj(obj(d.price_outlook).float_pressure);
    if (isNum(rev.d30) || isNum(bb.mtd)) {
      let b = row(t("Príjmy Stargate 24 h / 7 d / 30 d", "Stargate revenue 24 h / 7 d / 30 d"), esc(fmtUsd(rev.d24) + " / " + fmtUsd(rev.d7) + " / " + fmtUsd(rev.d30)));
      b += row(t("Spätný odkup tento mesiac", "Buyback this month"), esc(fmtZro(bb.mtd)) + (isNum(fp.buyback_mtd_vs_ref_pct) ? ' <span class="muted">' + esc(fmtPct(fp.buyback_mtd_vs_ref_pct, 1) + t(" oproti bežnému mesiacu (", " versus a typical month (") + fmtZro(fp.buyback_monthly_reference_zro) + ")") + "</span>" : ""));
      b += row(t("Stav odkupu", "Buyback status"), esc(bb.event_status === "completed_this_month" ? t("tento mesiac už prebehol", "done this month") : humanCode(bb.event_status)));
      b += row(t("Zostatok treasury", "Treasury balance"), esc(fmtZro(bb.balance)));
      b += row("Fee switch", esc(cw.fee_switch_active ? t("aktívny", "active") : t("neaktívny", "inactive")), cw.fee_switch_active ? "good" : "muted");
      out += card(t("Stargate a spätný odkup ZRO", "Stargate and ZRO buyback"), b, { note: t("Odkup prebieha raz mesačne z príjmov Stargate. Fee switch by bol ďalší zdroj hodnoty pre ZRO, nie podmienka spustenia Zero.", "The buyback runs monthly from Stargate revenue. A fee switch would be another value source for ZRO, not a condition for the Zero launch.") });
    }

    const xs = obj(d.cross_chain_supply);
    if (xs.status) {
      const ok = xs.supply_invariant_status === "consistent";
      let b = row(t("Celková zásoba", "Total supply"), esc(fmtNum(xs.global_supply_zro, 0) + " ZRO"));
      b += row(t("Rozdiel oproti 1 mld.", "Difference from 1 billion"), esc(fmtSigned(xs.global_supply_delta_zro, 1) + " ZRO"), ok ? "" : "bad");
      const chains = obj(xs.chains);
      const supply = (c) => (isNum(c.total_supply_zro) ? c.total_supply_zro : c.supply_zro);
      const list = Object.keys(chains).map((k) => [k, obj(chains[k])]).filter(([, c]) => isNum(supply(c))).sort((a, b) => supply(b[1]) - supply(a[1]));
      if (list.length) b += '<ul class="list compact">' + list.map(([k, c]) => "<li>" + esc(k === "zero_native" ? t("Zero (natívna alokácia)", "Zero (native allocation)") : k.charAt(0).toUpperCase() + k.slice(1)) + ' <span class="' + (c.status === "ok" ? "muted" : "warn") + '">' + esc(fmtZro(supply(c))) + "</span></li>").join("") + "</ul>";
      out += card(t("Zásoba ZRO naprieč reťazcami", "ZRO supply across chains"), b, { badge: [ok ? t("sedí", "consistent") : t("nesedí", "inconsistent"), ok ? "good" : "bad"] });
    }

    const zs = obj(d.zero_staking);
    if (zs.status) {
      let b = row(t("Potvrdený staking za 24 h", "Confirmed staking in 24 h"), esc(fmtZro(zs.confirmed_staking_zro)));
      b += row(t("Stav zdrojov", "Source status"), esc(zs.status === "active" ? t("úplné", "complete") : t("čiastočné", "partial")), zs.status === "active" ? "" : "warn");
      out += card(t("Staking ZRO na Zero", "ZRO staking on Zero"), b);
    }

    const hc = obj(d.holder_composition), bk = obj(hc.buckets);
    const rows = Object.keys(bk).map((k) => [k, obj(bk[k])]).filter(([, v]) => isNum(v.pct)).sort((a, b) => b[1].pct - a[1].pct);
    if (rows.length) {
      const b = '<div class="bars">' + rows.map(([k, v]) => '<div class="bar"><span class="bar-k">' + esc(lbl(BUCKETS, k)) + '</span><span class="bar-t"><i style="width:' + Math.max(0, Math.min(100, v.pct)).toFixed(1) + '%"></i></span><span class="bar-v">' + esc(fmtPct(v.pct, 1, false)) + "</span></div>").join("") + "</div>";
      out += card(t("Kto drží sledovaných ", "Who holds the tracked ") + fmtZro(hc.total_tracked_zro), b, { cls: "wide", note: t("Iba sledované peňaženky vrátane zamknutých alokácií, nie celý obeh.", "Tracked wallets only, including locked allocations; not the full circulating supply.") });
    }
    return out;
  }

  // ── 6. details ────────────────────────────────────────────────────────────
  function details(d) {
    let out = "";
    const t1 = obj(d.tier1_integrity), br = arr(t1.breached).slice().sort((a, b) => (a.drift_pct || 0) - (b.drift_pct || 0));
    if (br.length) {
      out += "<details><summary>" + esc(t("Odchýlky Tier 1 (", "Tier 1 deviations (") + fmtNum(br.length) + t(") od stavu z ", ") from the baseline of ") + fmtLocal(t1.captured_at).split(" ").slice(0, LANG === "en" ? 1 : 3).join(" ")) + "</summary>"
        + '<table class="tbl"><thead><tr><th>' + esc(t("Entita", "Entity")) + "</th><th>" + esc(t("Zmena", "Change")) + "</th><th>" + esc(t("Trvá behov", "Runs")) + "</th></tr></thead><tbody>"
        + br.map((x) => "<tr><td>" + esc(x.entity) + '</td><td class="bad">' + esc(fmtPct(x.drift_pct, 1)) + "</td><td>" + esc(fmtNum(x.stable_count)) + "</td></tr>").join("")
        + '</tbody></table><p class="note">' + esc(t("Pokles oproti referenčnému stavu. Kam ZRO odišli, tracker neurčil; ekonomický dopad nie je overený.", "Decline versus the reference state. The tracker has not determined where the ZRO went; the economic impact is not verified.")) + "</p></details>";
    }
    const nm = obj(d.named_movers_rolling_24h), movers = arr(nm.reducing).concat(arr(nm.adding)).sort((a, b) => Math.abs(b.delta || 0) - Math.abs(a.delta || 0)).slice(0, 12);
    if (movers.length) {
      out += "<details><summary>" + esc(t("Najväčšie zmeny zostatkov za 24 h", "Largest balance changes in 24 h")) + "</summary>"
        + '<table class="tbl"><thead><tr><th>' + esc(t("Peňaženka", "Wallet")) + "</th><th>" + esc(t("Typ", "Type")) + "</th><th>" + esc(t("Zmena", "Change")) + "</th></tr></thead><tbody>"
        + movers.map((m) => "<tr><td>" + esc(m.label) + '<br><span class="muted mono-s">' + esc(String(m.address || "").slice(0, 6) + "…" + String(m.address || "").slice(-4)) + "</span></td><td>" + esc(m.category) + '</td><td class="' + toneOf(m.delta) + '">' + esc(fmtZro(m.delta, true)) + "</td></tr>").join("")
        + "</tbody></table></details>";
    }
    const alerts = arr(d.alerts_detail).filter((a) => a.direction !== "TIER1");
    if (alerts.length) {
      out += "<details><summary>" + esc(t("Upozornenia monitoringu (", "Monitoring alerts (") + fmtNum(alerts.length) + ")") + '</summary><ul class="list">'
        + alerts.map((a) => "<li>" + chip(a.severity, a.severity === "HIGH" || a.severity === "CRITICAL" ? "warn" : "") + " " + esc(a.label) + ' <span class="muted">' + esc((a.direction === "IN" ? t("prílev ", "inflow ") : a.direction === "OUT" ? t("odlev ", "outflow ") : "") + fmtZro(Math.abs(a.zro || 0))) + "</span></li>").join("")
        + "</ul></details>";
    }
    const ob = obj(obj(d.price_intelligence).order_books), venues = Object.keys(ob).filter((k) => obj(ob[k]).status === "active");
    if (venues.length) {
      out += "<details><summary>" + esc(t("Order booky (okamžitý stav)", "Order books (snapshot)")) + '</summary><table class="tbl"><thead><tr><th>' + esc(t("Burza", "Venue")) + "</th><th>Spread</th><th>" + esc(t("Nerovnováha ±2 %", "Imbalance ±2%")) + "</th></tr></thead><tbody>"
        + venues.map((k) => { const v = obj(ob[k]), im = obj(obj(v.depth)["2pct"]).imbalance; return "<tr><td>" + esc(k.toUpperCase()) + "</td><td>" + esc(fmtNum(v.spread_bps, 1) + " bps") + '</td><td class="' + toneOf(im) + '">' + esc(fmtSigned(im, 3)) + "</td></tr>"; }).join("")
        + '</tbody></table><p class="note">' + esc(t("Kladná nerovnováha = viac ponúk na nákup. Mení sa rýchlo.", "Positive imbalance = more bids. Changes quickly.")) + "</p></details>";
    }
    const acc = obj(d.accumulation_signal);
    if (acc.status) {
      out += "<details><summary>" + esc(t("Starší indikátor akumulácie V1 (iba porovnanie)", "Legacy accumulation indicator V1 (comparison only)")) + "</summary>"
        + row(t("Signál", "Signal"), esc(signalLabel(acc.signal))) + row(t("Pripravenosť na nákup", "Buy readiness"), esc(fmtNum(acc.buy_readiness_score, 1) + " / 100")) + row(t("Riziko redukcie", "Reduction risk"), esc(fmtNum(acc.sell_risk_score, 1) + " / 100"))
        + '<p class="note">' + esc(t("Nahradený rozhodovacím signálom v2 hore.", "Superseded by the decision signal v2 above.")) + "</p></details>";
    }
    out += "<details><summary>" + esc(t("Ako čítať tento prehľad", "How to read this overview")) + '</summary><p class="pre">' + esc(t(
      "Všetky hodnoty pochádzajú z digest.json, ktorý tracker publikuje po každom behu. Stránka nič neprepočítava ani nedopĺňa.\nPravdepodobnosť Zero launchu určuje analytik; automatické dôkazové skóre pokrýva iba strojovo merateľnú časť rámca a nie je to pravdepodobnosť.\nTrhové údaje sú kontext a launch posterior nemenia.\nChýbajúci údaj sa zobrazuje ako „—“ alebo „nedostupné“, nikdy ako nula.\nNie je to finančné poradenstvo.",
      "Every value comes from digest.json, which the tracker publishes after each run. This page does not recalculate or fill in anything.\nThe analyst sets the Zero launch probability; the automatic evidence score covers only the machine-measurable part of the framework and is not a probability.\nMarket data is context and does not move the launch posterior.\nMissing data shows as “—” or “unavailable”, never as zero.\nThis is not financial advice.")) + "</p></details>";
    return out;
  }

  // ── page ──────────────────────────────────────────────────────────────────
  function header(d, nowMs) {
    const m = obj(d.meta), fr = freshness(m.run_time_iso_utc, nowMs);
    return chip(fr.label, fr.tone) + chip(t("beh #", "run #") + (m.run_number == null ? "—" : m.run_number), "") + chip(fmtTime(m.run_time_iso_utc), "") + chip("v" + (m.tracker_version || "—"), "")
      + (isNum(m.wallets_ok) && isNum(m.wallets_total) ? chip(t("peňaženky ", "wallets ") + fmtNum(m.wallets_ok) + "/" + fmtNum(m.wallets_total), m.wallets_ok < m.wallets_total ? "warn" : "") : "");
  }

  function sections(d, nowMs) {
    return {
      status: header(d, nowMs),
      overview: decisionTile(d) + thesisTile(d) + priceTile(d),
      attention: attention(d, nowMs),
      thesis: thesisSection(d),
      market: marketSection(d),
      network: networkSection(d),
      details: details(d),
    };
  }

  function render(d, language, nowMs) {
    LANG = language === "en" ? "en" : "sk";
    return sections(d || {}, nowMs);
  }

  const api = { render, freshness: (iso, nowMs, language) => { LANG = language === "en" ? "en" : "sk"; return freshness(iso, nowMs); }, attentionItems: (d, nowMs, language) => { LANG = language === "en" ? "en" : "sk"; return attentionItems(d, nowMs); }, EXPECTED_RUN_INTERVAL_H, FRESH_MAX_AGE_H, DELAYED_MAX_AGE_H };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.ZroDashboard = api;
})(typeof window !== "undefined" ? window : globalThis);
