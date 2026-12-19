/* Primary decision v2 UI. Uses the dashboard's already fetched LAST_DIGEST. */
(() => {
  "use strict";
  const ATTR = "data-decision-support-v2";
  const LABELS = {
    sk: {BUY:"BUY — nákupný signál",STRONG_BUY:"STRONG BUY — silný nákupný signál",SELL:"SELL — redukčný signál",STRONG_SELL:"STRONG SELL — silný redukčný signál",HOLD:"HOLD — bez smerového signálu",BUY_BLOCKED:"BUY BLOCKED — nákup zablokovaný",REVIEW_REQUIRED:"REVIEW REQUIRED — treba preverenie",CONFIRMATION_PENDING:"Čaká na potvrdenie ďalším behom",SIGNAL_UNAVAILABLE:"SIGNAL UNAVAILABLE — signál nedostupný"},
    en: {BUY:"BUY",STRONG_BUY:"STRONG BUY",SELL:"SELL",STRONG_SELL:"STRONG SELL",HOLD:"HOLD — no directional signal",BUY_BLOCKED:"BUY BLOCKED",REVIEW_REQUIRED:"REVIEW REQUIRED",CONFIRMATION_PENDING:"CONFIRMATION PENDING",SIGNAL_UNAVAILABLE:"SIGNAL UNAVAILABLE"}
  };
  const esc = (v) => String(v == null ? "—" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const numeric = v => typeof v === "number" && Number.isFinite(v);
  const num = v => numeric(v) ? v.toFixed(1) : "—";
  function utcTime(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return null;
    const parsed = Date.parse(value);
    if (!Number.isFinite(parsed)) return null;
    const normalized = new Date(parsed).toISOString();
    return normalized.slice(0,19) === value.slice(0,19) ? parsed : null;
  }
  function view(digest) {
    const d = digest || {}, meta = d.meta || {}, value = d.decision_support;
    if (!value || value.schema_version !== 2) return {signal:"SIGNAL_UNAVAILABLE", missing:true, reason:"PRIMARY_V2_NOT_PUBLISHED"};
    const currentTime=utcTime(meta.run_time_iso_utc), resultTime=utcTime(value.captured_at_iso_utc);
    const attempt=meta.github_workflow_run_attempt ?? 1, resultAttempt=value.run_attempt ?? 1;
    if (typeof value.run_id !== "string" || !value.run_id.trim() || value.run_id !== meta.run_id || currentTime === null || currentTime !== resultTime || !Number.isInteger(attempt) || attempt < 1 || attempt !== resultAttempt)
      return {signal:"SIGNAL_UNAVAILABLE", missing:true, reason:"PRIMARY_RUN_MISMATCH", error_reason:value.error_reason};
    // The tracker versions its decision policy (thresholds, confirmation rules) without
    // changing the published v2 structure. Any decision v2 policy is rendered as published;
    // a fixed list of policy IDs hid every primary signal after the tracker moved to newer
    // policies on 2026-10-24.
    const policy = value.policy_id;
    if (typeof policy !== "string" || !/^zro_decision_v2_[A-Za-z0-9_]+$/.test(policy))
      return {signal:"SIGNAL_UNAVAILABLE",missing:true,reason:"PRIMARY_POLICY_UNSUPPORTED",error_reason:value.error_reason};
    const known = Object.prototype.hasOwnProperty.call(LABELS.en, value.signal);
    return {...value, signal:known ? value.signal : "SIGNAL_UNAVAILABLE", missing:false};
  }
  function html(digest, language="sk") {
    const lang = language === "en" ? "en" : "sk", t = (sk,en) => lang === "sk" ? sk : en;
    const v = view(digest), label = s => LABELS[lang][s] || s || "—";
    let body = '<h3>'+t("ZRO — hlavný rozhodovací signál","ZRO — primary decision support")+'</h3>'
      + '<div class="signal-name">'+esc(label(v.signal))+'</div>';
    if (v.missing) return body + '<p>'+t("Tento digest neobsahuje použiteľný v2 signál pre daný beh. Legacy HOLD ho nenahrádza.","This digest has no usable v2 signal for this run. Legacy HOLD is not a substitute.")+'</p><code>'+esc(v.reason)+'</code>'+(v.error_reason ? '<p>'+esc(v.error_reason)+'</p>' : '');
    const row = (name,value) => '<div class="kv"><span class="k">'+esc(name)+'</span><span class="v">'+esc(value)+'</span></div>';
    body += row(t("Trhový kandidát pred blokátormi","Market candidate before guards"),label(v.raw_candidate_signal))
      + row(t("Potvrdený smer trhu","Confirmed market direction"),label(v.market_signal))
      + row(t("Vstupná vetva","Entry path"),v.entry_path || t("žiadna kvalifikovaná","none qualified"))
      + row(t("Potvrdenie akcie","Action confirmation"),String((v.action_confirmation||{}).streak ?? "—")+' / '+String((v.action_confirmation||{}).required_runs ?? "—"))
      + row(t("Čas dát UTC","Data timestamp UTC"),v.captured_at_iso_utc)
      + row(t("Verzia pravidiel","Policy version"),v.policy_id);
    const scores = v.scores || {};
    body += '<div style="overflow-x:auto"><table><thead><tr><th>'+t("Ukazovateľ","Metric")+'</th><th>'+t("Skóre / rozsah","Score / bounds")+'</th><th>'+t("Pokrytie vstupov","Input coverage")+'</th></tr></thead><tbody>';
    for (const [key,title] of [["dip_readiness",t("Pripravenosť: nákup pri poklese","Readiness: dip entry")],["trend_readiness",t("Pripravenosť: rastový trend","Readiness: trend entry")],["market_sell_risk",t("Trhové Sell Risk bez historickej Tier-1 penalizácie","Market Sell Risk excluding historical Tier-1 penalty")]]) {
      const s = scores[key] || {};
      const value = numeric(s.score) ? num(s.score) : (numeric(s.lower) && numeric(s.upper) ? num(s.lower)+'–'+num(s.upper) : "—");
      body += '<tr><td>'+esc(title)+'</td><td>'+esc(value)+'</td><td>'+esc(num(s.coverage_pct))+'%</td></tr>';
    }
    body += '</tbody></table></div>';
    const g = v.guardrails || {}, blockers = Array.isArray(g.buy_blockers) ? g.buy_blockers : [];
    const gaps = Array.isArray(v.data_gaps) ? v.data_gaps : [];
    body += row(t("Zvýšenie expozície","Increasing exposure"),g.buy_allowed === true ? t("povolené pravidlami, nie pokyn na obchod","eligible under policy, not a trade instruction") : t("zablokované / neoverené","blocked / unverified"));
    if (blockers.length) body += '<p><b>'+t("Blokátory nákupu","Entry blockers")+'</b></p><ul>'+blockers.map(x=>'<li><code>'+esc(x)+'</code></li>').join('')+'</ul>';
    if (gaps.length) body += '<p><b>'+t("Chýbajúce údaje","Missing data")+'</b></p><ul>'+gaps.map(x=>'<li><code>'+esc(x)+'</code></li>').join('')+'</ul>';
    const uncertain = Array.isArray(v.evidence_uncertainties) ? v.evidence_uncertainties : [];
    if (uncertain.length) body += '<p><b>'+t("Neistota dôkazov (rozširuje rozsah skóre)","Evidence uncertainty (widens score bounds)")+'</b></p><ul>'+uncertain.map(x=>'<li><code>'+esc(x)+'</code></li>').join('')+'</ul>';
    if (v.error_reason) body += '<p>'+esc(v.error_reason)+'</p>';
    const cex = (v.observations||{}).cex_measurement || {};
    body += row(t("Skutočné CEX okno","Actual CEX window"),numeric(cex.actual_window_hours) ? cex.actual_window_hours.toFixed(2)+' h' : "—")
      + '<p class="caption">'+t("HOLD, blokovaný nákup, review a nedostupnosť sú odlišné stavy. Skóre sú heuristiky, nie pravdepodobnosti ani dokázaný výnos. Veľkosť obchodu nie je kalibrovaná. Launch posterior sa týmto nemení.","HOLD, blocked entry, review and unavailable data are distinct states. Scores are heuristics, not probabilities or proven returns. Position sizing is not calibrated. The launch posterior is unchanged.")+'</p>';
    return body;
  }
  const api = {view, html, utcTime};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;
  window.ZroDecisionSupportUI = api;
  const grid = document.getElementById("grid");
  if (!grid) return;
  let queued = false;
  function mount() {
    const digest = typeof LAST_DIGEST !== "undefined" ? LAST_DIGEST : null;
    if (!digest || !grid.children.length) return;
    const lang = document.documentElement.lang === "en" ? "en" : "sk";
    const prior = grid.querySelector('['+ATTR+']'); if (prior) prior.remove();
    const box = document.createElement("section"); box.className = "card full"; box.setAttribute(ATTR, "");box.dataset.runId=(digest.meta||{}).run_id||"";
    box.setAttribute("aria-label",lang === "sk" ? "Hlavný rozhodovací signál" : "Primary decision support");
    box.style.setProperty("--stripe", "var(--accent)");box.innerHTML = html(digest,lang);grid.prepend(box);
    const legacy = grid.querySelector(".accumulation-card");
    if (legacy && !legacy.hasAttribute("data-legacy-comparison")) {
      legacy.setAttribute("data-legacy-comparison","");
      const note = document.createElement("p");note.className="caption";
      note.textContent=lang === "sk" ? "LEGACY V1 — iba porovnanie. Toto nie je hlavný rozhodovací signál." : "LEGACY V1 — comparison only. This is not the primary decision signal.";
      legacy.prepend(note);
    }
    // Do not present the analyst's stored HOLD as a market recommendation.
    const verdict=document.getElementById("verdict"),p=(digest.posterior||{}),approved=p.analyst_posterior||p;
    if (verdict) verdict.textContent="Zero launch · "+(numeric(approved.value) ? num(approved.value)+"%" : "—");
  }
  function queue() {if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;mount();});}
  new MutationObserver(()=>{const box=grid.querySelector('['+ATTR+']');const digest=typeof LAST_DIGEST !== 'undefined' ? LAST_DIGEST : null;if(!box || (digest && box.dataset.runId!==(digest.meta||{}).run_id))queue();}).observe(grid,{childList:true});
  new MutationObserver(queue).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  queue();
})();
