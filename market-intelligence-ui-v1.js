(() => {
  "use strict";

  const ADDON_ATTR = "data-market-intelligence-addon";
  const STYLE_ID = "market-intelligence-addon-style";

  const REGIMES = {
    sk: {
      LONG_FLUSH: "Výplach longov",
      SHORT_SQUEEZE: "Short squeeze",
      LEVERAGED_SELL_OFF: "Pákový výpredaj",
      LEVERAGED_RALLY: "Pákový rast",
      EARLY_RECOVERY: "Skoré zotavenie",
      ABSORPTION: "Absorpcia predajného tlaku",
      SPOT_SELLING: "Agresívny spotový predaj",
      SPOT_ACCUMULATION: "Spotová akumulácia",
      THIN_LIQUIDITY_DROP: "Pokles pri tenkej likvidite",
      LEVERAGE_BUILD_DURING_WEAKNESS: "Rast páky počas slabosti",
      LEVERAGE_BUILD_DURING_STRENGTH: "Rast páky počas sily",
      BALANCED_OR_INDETERMINATE: "Vyvážené / neurčené",
    },
    en: {
      LONG_FLUSH: "Long flush",
      SHORT_SQUEEZE: "Short squeeze",
      LEVERAGED_SELL_OFF: "Leveraged sell-off",
      LEVERAGED_RALLY: "Leveraged rally",
      EARLY_RECOVERY: "Early recovery",
      ABSORPTION: "Selling-pressure absorption",
      SPOT_SELLING: "Aggressive spot selling",
      SPOT_ACCUMULATION: "Spot accumulation",
      THIN_LIQUIDITY_DROP: "Thin-liquidity drop",
      LEVERAGE_BUILD_DURING_WEAKNESS: "Leverage build during weakness",
      LEVERAGE_BUILD_DURING_STRENGTH: "Leverage build during strength",
      BALANCED_OR_INDETERMINATE: "Balanced / indeterminate",
    },
  };

  const DRIVERS = {
    sk: {
      AGGRESSIVE_SPOT_BUYING: "Agresívne spotové nákupy",
      AGGRESSIVE_SPOT_SELLING: "Agresívny spotový predaj",
      LEVERAGE_BUILD: "Rast otvorenej páky",
      DELEVERAGING: "Pokles otvorenej páky",
      LONG_LIQUIDATION_PRESSURE: "Likvidácie longov",
      SHORT_LIQUIDATION_PRESSURE: "Likvidácie shortov",
      WHALE_BALANCE_ACCUMULATION: "Rast zostatkov veľkých peňaženiek",
      WHALE_BALANCE_DISTRIBUTION: "Pokles zostatkov veľkých peňaženiek",
      CEX_SUPPLY_BUILD: "Rast zásoby na CEX",
      CEX_SUPPLY_RELIEF: "Pokles zásoby na CEX",
      BID_SIDE_SUPPORT: "Podpora na bid strane",
      ASK_SIDE_PRESSURE: "Tlak na ask strane",
      THIN_LIQUIDITY_AMPLIFIER: "Tenká likvidita zosilňuje pohyb",
      RELATIVE_WEAKNESS: "Relatívna slabosť",
      RELATIVE_STRENGTH: "Relatívna sila",
      SELLER_OVERHANG_OPENING: "Otvára sa predajný previs",
      SELLER_OVERHANG_CLOSING: "Predajný previs sa zatvára",
    },
    en: {
      AGGRESSIVE_SPOT_BUYING: "Aggressive spot buying",
      AGGRESSIVE_SPOT_SELLING: "Aggressive spot selling",
      LEVERAGE_BUILD: "Leverage build",
      DELEVERAGING: "Deleveraging",
      LONG_LIQUIDATION_PRESSURE: "Long liquidation pressure",
      SHORT_LIQUIDATION_PRESSURE: "Short liquidation pressure",
      WHALE_BALANCE_ACCUMULATION: "Large-wallet balance accumulation",
      WHALE_BALANCE_DISTRIBUTION: "Large-wallet balance distribution",
      CEX_SUPPLY_BUILD: "CEX supply build",
      CEX_SUPPLY_RELIEF: "CEX supply relief",
      BID_SIDE_SUPPORT: "Bid-side support",
      ASK_SIDE_PRESSURE: "Ask-side pressure",
      THIN_LIQUIDITY_AMPLIFIER: "Thin-liquidity amplifier",
      RELATIVE_WEAKNESS: "Relative weakness",
      RELATIVE_STRENGTH: "Relative strength",
      SELLER_OVERHANG_OPENING: "Seller overhang opening",
      SELLER_OVERHANG_CLOSING: "Seller overhang closing",
    },
  };

  const QUALITY = {
    sk: {
      CEX_WITHDRAWAL_SUPPLY_RELIEF: "CEX odlev / supply relief",
      CEX_DEPOSIT_SUPPLY_RISK: "CEX vklad / supply risk",
      INTERNAL_RESHUFFLE: "Interný presun",
      MARKET_MAKER_REBALANCE: "Rebalans market makera",
      OTC_TRANSFER: "OTC označený presun",
      UNKNOWN_SOURCE: "Neurčený zdroj",
    },
    en: {
      CEX_WITHDRAWAL_SUPPLY_RELIEF: "CEX withdrawal / supply relief",
      CEX_DEPOSIT_SUPPLY_RISK: "CEX deposit / supply risk",
      INTERNAL_RESHUFFLE: "Internal reshuffle",
      MARKET_MAKER_REBALANCE: "Market-maker rebalance",
      OTC_TRANSFER: "OTC-labelled transfer",
      UNKNOWN_SOURCE: "Unknown source",
    },
  };

  const htmlLang = () => document.documentElement.lang === "en" ? "en" : "sk";
  const t = (sk, en) => htmlLang() === "en" ? en : sk;
  const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
  const finite = (value) => {
    if (value == null || typeof value === "boolean" || (typeof value === "string" && !value.trim())) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };
  const fmt = (value, digits = 2) => {
    const n = finite(value);
    if (n == null) return "—";
    return new Intl.NumberFormat(htmlLang() === "en" ? "en-US" : "sk-SK", {
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    }).format(n);
  };
  const signed = (value, digits = 2) => {
    const n = finite(value);
    return n == null ? "—" : `${n > 0 ? "+" : ""}${fmt(n, digits)}`;
  };
  const pct = (value, digits = 2) => finite(value) == null ? "—" : `${signed(value, digits)} %`;
  const usd = (value, digits = 0, signedValue = false) => {
    const n = finite(value);
    if (n == null) return "—";
    const prefix = signedValue && n > 0 ? "+" : "";
    return `${prefix}$${new Intl.NumberFormat(htmlLang() === "en" ? "en-US" : "sk-SK", {
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    }).format(n)}`;
  };
  const zro = (value) => finite(value) == null ? "—" : `${signed(value, 0)} ZRO`;
  const directionClass = (direction) => direction === "bullish" ? "bull" : direction === "bearish" ? "bear" : "muted";
  const valueClass = (value) => finite(value) == null || Number(value) === 0 ? "neu" : Number(value) > 0 ? "up" : "down";

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      [${ADDON_ATTR}]{display:contents}
      .mi-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap}
      .mi-regime{font-size:28px;font-weight:850;letter-spacing:-.02em;line-height:1.1}
      .mi-confidence{font-size:12px;color:var(--muted);margin-top:5px}
      .mi-driver{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 14px;padding:10px 0;border-top:1px dashed var(--border)}
      .mi-driver:first-child{border-top:0;padding-top:0}
      .mi-driver-name{font-size:12.5px;font-weight:700;min-width:0}
      .mi-driver-meta{font-size:10px;color:var(--faint);margin-top:2px;word-break:break-word}
      .mi-strength{font:700 12px ui-monospace,"SF Mono",Menlo,monospace;text-align:right}
      .mi-pills{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
      .mi-pill{font-size:10px;border:1px solid var(--border);border-radius:999px;padding:3px 7px;color:var(--muted);background:var(--surface2)}
      .mi-venue{padding:7px 0;border-top:1px dashed var(--border)}
      .mi-venue:first-child{border-top:0}
      .mi-venue b{font-size:11px;text-transform:uppercase;letter-spacing:.08em}
      .mi-status-ok{color:var(--bull)}
      .mi-status-warn{color:var(--warn)}
      .mi-status-bad{color:var(--bear)}
      @media (max-width:560px){.mi-regime{font-size:23px}.mi-driver{grid-template-columns:1fr}.mi-strength{text-align:left}}
    `;
    document.head.appendChild(style);
  }

  function kv(key, value) {
    return `<div class="kv"><span class="k">${esc(key)}</span><span class="v">${value}</span></div>`;
  }

  function card(cls, stripe, title, tagText, tagClass, body) {
    const node = document.createElement("div");
    node.className = `card${cls ? ` ${cls}` : ""}`;
    node.style.setProperty("--stripe", stripe);
    node.innerHTML = `<h3>${esc(title)}<span class="badge drv">PRICE INTELLIGENCE</span>${tagText ? `<span class="tag ${esc(tagClass || "muted")}">${esc(tagText)}</span>` : ""}</h3>${body}`;
    return node;
  }

  function divider() {
    const node = document.createElement("div");
    node.className = "divider";
    node.textContent = t("Prečo sa cena hýbe · Price Intelligence", "Why price is moving · Price Intelligence");
    return node;
  }

  function regimeLabel(code) {
    const lang = htmlLang();
    return (REGIMES[lang] && REGIMES[lang][code]) || code || t("Čaká na v2.10.0 digest", "Waiting for a v2.10.0 digest");
  }

  function driverLabel(code) {
    const lang = htmlLang();
    return (DRIVERS[lang] && DRIVERS[lang][code]) || String(code || "—").replaceAll("_", " ");
  }

  function qualityLabel(code) {
    const lang = htmlLang();
    return (QUALITY[lang] && QUALITY[lang][code]) || String(code || "—").replaceAll("_", " ");
  }

  function regimeCard(d) {
    const mi = d.market_interpretation || {};
    const regime = mi.price_regime || {};
    const active = mi.status === "active" && regime.regime;
    const direction = (() => {
      const name = regime.regime || "";
      if (["EARLY_RECOVERY", "SPOT_ACCUMULATION", "LEVERAGED_RALLY", "SHORT_SQUEEZE"].includes(name)) return "bull";
      if (["SPOT_SELLING", "LEVERAGED_SELL_OFF", "LONG_FLUSH", "LEVERAGE_BUILD_DURING_WEAKNESS"].includes(name)) return "bear";
      return "warn";
    })();
    const body = active
      ? `<div class="mi-head"><div><div class="mi-regime">${esc(regimeLabel(regime.regime))}</div><div class="mi-confidence">${t("dôvera", "confidence")} <span class="mono">${esc(regime.confidence_pct == null ? "—" : `${regime.confidence_pct}%`)}</span> · ${t("deskriptívny režim, nie kauzálny dôkaz", "descriptive regime, not causal proof")}</div></div><div class="mi-pills"><span class="mi-pill">engine ${esc(mi.engine_version || "2.10.0")}</span><span class="mi-pill">scoring impact: ${mi.scoring_impact === false ? "0" : "?"}</span><span class="mi-pill">posterior impact: ${mi.launch_posterior_impact === false ? "0" : "?"}</span></div></div>`
      : `<div class="mi-regime">${esc(regimeLabel(null))}</div><div class="note">${t("Aktuálny digest ešte neobsahuje market_interpretation. Telemetrické karty nižšie sa zobrazia z Price Intelligence v2.9.2; režim a ranked drivers sa doplnia automaticky po prvom v2.10.0 produkčnom behu.", "The current digest does not contain market_interpretation yet. Telemetry cards below use v2.9.2 Price Intelligence; the regime and ranked drivers will appear automatically after the first v2.10.0 production run.")}</div>`;
    return card("full", `var(--${direction === "bull" ? "bull" : direction === "bear" ? "bear" : "warn"})`, t("Price Regime", "Price Regime"), active ? regimeLabel(regime.regime) : t("čaká na dáta", "waiting for data"), active ? direction : "muted", body);
  }

  function driversCard(d) {
    const drivers = (((d.market_interpretation || {}).ranked_drivers) || []).slice(0, 4);
    const body = drivers.length ? drivers.map((item, i) => {
      const dir = item.direction || "neutral";
      const cls = directionClass(dir);
      return `<div class="mi-driver"><div><div class="mi-driver-name"><span class="s ${cls}">#${i + 1}</span> ${esc(driverLabel(item.code))}</div><div class="mi-driver-meta mono">${esc(item.code || "")} · ${esc(String(item.claim_type || "").replaceAll("_", " "))}</div></div><div class="mi-strength s ${cls}">${esc(item.strength == null ? "—" : `${fmt(item.strength, 1)}/100`)}</div></div>`;
    }).join("") : `<div class="note">${t("Ranked drivers čakajú na prvý v2.10.0 digest. Tracker bude zobrazovať maximálne štyri najsilnejšie vysvetlenia s oddelením pozorovaného dôkazu a interpretačného kontextu.", "Ranked drivers are waiting for the first v2.10.0 digest. The tracker will show at most four strongest explanations while separating observed evidence from interpretive context.")}</div>`;
    return card("wide", "var(--accent)", t("Najsilnejšie price drivers", "Top price drivers"), drivers.length ? `${drivers.length}/4` : t("čaká", "waiting"), drivers.length ? "acc" : "muted", body);
  }

  function cvdCard(d) {
    const windows = (((d.price_intelligence || {}).spot_execution || {}).binance || {}).windows || {};
    const row = (name) => {
      const w = windows[name] || {};
      const cvd = w.status === "active" ? finite(w.cvd_quote_usd) : null;
      const ratio = w.status === "active" ? finite(w.taker_buy_quote_ratio) : null;
      return kv(name.toUpperCase(), `<span class="mono ${valueClass(cvd)}">${usd(cvd, 0, true)}</span> <span class="ev">· taker buy ${ratio == null ? "—" : `${fmt(ratio * 100, 1)}%`}</span>`);
    };
    const sixWindow = windows["6h"] || {};
    const six = sixWindow.status === "active" ? finite(sixWindow.cvd_quote_usd) : null;
    return card("wide", "var(--accent)", t("Spot execution · CVD", "Spot execution · CVD"), six == null ? t("nedostupné", "unavailable") : six > 0 ? t("6h nákupný tlak", "6h buy pressure") : t("6h predajný tlak", "6h sell pressure"), six == null ? "muted" : six > 0 ? "bull" : "bear", `${row("2h")}${row("6h")}${row("24h")}<div class="caption">${t("CVD = taker buy quote − taker sell quote na Binance spot. Je to execution pressure, nie identita kupujúceho/predávajúceho.", "CVD = taker buy quote − taker sell quote on Binance spot. It measures execution pressure, not buyer/seller identity.")}</div>`);
  }

  function derivativesCard(d) {
    const pi = d.price_intelligence || {};
    const comp = pi.derivatives_composite || {};
    const venues = pi.derivatives_by_venue || {};
    const okx = venues.okx || {};
    const gate = venues.gate || {};
    const constituents = (comp.constituents || []).map((x) => `${esc(String(x.venue || "").toUpperCase())} ${pct(x.oi_change_24h_pct, 2)}`).join(" · ") || "—";
    const body = kv(t("Composite OI 24h", "Composite OI 24h"), `<span class="mono ${valueClass(comp.oi_change_24h_pct)}">${pct(comp.oi_change_24h_pct, 3)}</span>`)
      + kv(t("Composite OI USD", "Composite OI USD"), usd(comp.open_interest_usd_total, 0))
      + kv(t("venues", "venues"), constituents)
      + kv("OKX OI 2h / 6h / 24h", `<span class="mono">${pct(okx.oi_change_2h_pct, 2)} / ${pct(okx.oi_change_6h_pct, 2)} / ${pct(okx.oi_change_24h_pct, 2)}</span>`)
      + kv("Gate OI 2h / 6h / 24h", `<span class="mono">${pct(gate.oi_change_2h_pct, 2)} / ${pct(gate.oi_change_6h_pct, 2)} / ${pct(gate.oi_change_24h_pct, 2)}</span>`)
      + kv(t("Gate taker L/S 24h", "Gate taker L/S 24h"), `<span class="mono">${fmt(gate.taker_long_short_ratio, 3)}</span>`)
      + kv(t("PI pokrytie", "PI coverage"), finite((pi.coverage || {}).coverage_pct) == null ? "—" : `${fmt(pi.coverage.coverage_pct, 1)}%`)
      + `<div class="caption">${t("Composite je OI-USD vážený pohľad OKX + Gate. OI sám nepotvrdzuje smer long/short pozícií.", "The composite is an OI-USD-weighted OKX + Gate view. OI alone does not confirm long/short positioning direction.")}</div>`;
    return card("wide", "var(--warn)", t("Deriváty · multi-venue", "Derivatives · multi-venue"), comp.status === "active" ? t("composite aktívny", "composite active") : t("čiastočné", "partial"), comp.status === "active" ? "acc" : "warn", body);
  }

  function liquidationCard(d) {
    const gate = ((((d.price_intelligence || {}).derivatives_by_venue || {}).gate) || {});
    const liq = gate.liquidations || {};
    const ver = liq.verification || {};
    const cross = liq.public_order_crosscheck || {};
    const six = ((liq.windows || {})["6h"]) || {};
    const eligible = ver.regime_eligible === true && ["confirmed_zero", "confirmed_nonzero"].includes(ver.status);
    const statusText = {
      confirmed_zero: t("potvrdená nula", "confirmed zero"),
      confirmed_nonzero: t("potvrdená aktivita", "confirmed activity"),
      mismatch: t("nesúlad zdrojov", "source mismatch"),
      unavailable: t("nedostupné", "unavailable"),
    }[ver.status] || t("čaká na verifikáciu", "awaiting verification");
    const tagClass = ver.status === "mismatch" ? "bear" : eligible ? "acc" : "warn";
    const body = kv(t("verifikácia", "verification"), `<span class="${eligible ? "mi-status-ok" : ver.status === "mismatch" ? "mi-status-bad" : "mi-status-warn"}">${esc(statusText)}</span>`)
      + kv("regime_eligible", eligible ? `<span class="up">true</span>` : `<span class="neu">false</span>`)
      + kv(t("6h long / short liquidations", "6h long / short liquidations"), `<span class="mono">${usd(six.long_liquidations_usd, 0)} / ${usd(six.short_liquidations_usd, 0)}</span>`)
      + kv(t("liq_orders udalosti", "liq_orders events"), `<span class="mono">${esc(cross.event_count == null ? "—" : cross.event_count)}</span>`)
      + kv(t("segmenty", "segments"), `<span class="mono">${esc(cross.segments_complete == null ? "—" : cross.segments_complete)}/${esc(cross.segment_count == null ? "—" : cross.segment_count)}</span>`)
      + kv(t("rozdiel zdrojov", "source difference"), ver.absolute_diff_usd == null ? "—" : usd(ver.absolute_diff_usd, 2))
      + `<div class="caption">${t("Liquidation-driven režimy sa smú aktivovať iba pri nezávisle overenom Gate evidence. Mismatch alebo neúplné pokrytie failuje closed.", "Liquidation-driven regimes may activate only with independently verified Gate evidence. Mismatch or incomplete coverage fails closed.")}</div>`;
    return card("wide", "var(--warn)", t("Gate liquidations · cross-check", "Gate liquidations · cross-check"), statusText, tagClass, body);
  }

  function whaleQualityCard(d) {
    const quality = ((d.market_interpretation || {}).whale_flow_quality) || {};
    const classes = quality.by_quality_class || {};
    const classRows = Object.entries(classes).sort((a, b) => Math.abs(finite((b[1] || {}).gross_zro) || 0) - Math.abs(finite((a[1] || {}).gross_zro) || 0)).slice(0, 5).map(([key, value]) => `<div class="mi-venue"><b>${esc(qualityLabel(key))}</b><span class="mono" style="float:right">${zro((value || {}).net_zro)}</span><div class="ev">gross ${zro((value || {}).gross_zro)} · ${esc((value || {}).count == null ? "—" : (value || {}).count)} ${t("peňaženiek", "wallets")}</div></div>`).join("");
    const available = quality.status === "active" || quality.status === "partial";
    const body = available
      ? kv(t("pozorovaný whale flow 24h", "observed whale flow 24h"), `<span class="mono neu">${zro(quality.observed_net_whale_flow_24h_zro)}</span>`)
        + kv(t("breadth", "breadth"), `<span class="mono">${signed(quality.net_breadth, 0)}</span>`)
        + kv(t("ekonomicky klasifikovaný gross flow", "economically classified gross flow"), finite(quality.classified_abs_flow_pct) == null ? "—" : `${fmt(quality.classified_abs_flow_pct, 1)}%`)
        + classRows
        + `<div class="note">${t("Zmena zostatku veľkej peňaženky nie je automaticky spotový nákup. SPOT_BUY_CONFIRMED zostáva 0, kým neexistuje execution-identity bridge.", "A large-wallet balance change is not automatically a spot purchase. SPOT_BUY_CONFIRMED remains 0 until an execution-identity bridge exists.")}</div>`
      : `<div class="note">${t("Whale-flow quality sa doplní po prvom v2.10.0 digeste. Dovtedy používaj pôvodný rolling 24h flow iba ako nekauzálny balance kontext.", "Whale-flow quality will appear after the first v2.10.0 digest. Until then, use the legacy rolling-24h flow only as non-causal balance context.")}</div>`;
    return card("wide", "var(--accent)", t("Whale flow · ekonomická kvalita", "Whale flow · economic quality"), available ? `${fmt(quality.classified_abs_flow_pct, 0)}% ${t("klasifikované", "classified")}` : t("čaká", "waiting"), available ? "acc" : "muted", body);
  }

  function orderBookCard(d) {
    const books = ((d.price_intelligence || {}).order_books) || {};
    const rows = ["binance", "okx", "coinbase"].map((venue) => {
      const b = books[venue] || {};
      if (b.status !== "active") return `<div class="mi-venue"><b>${esc(venue.toUpperCase())}</b><span class="ev" style="float:right">${t("nedostupné", "unavailable")}</span></div>`;
      const imb = finite((((b.depth || {})["0.5pct"] || {}).imbalance));
      const slip = (b.slippage || {})["250k"] || {};
      return `<div class="mi-venue"><b>${esc(venue.toUpperCase())}</b><span class="mono ${valueClass(imb)}" style="float:right">imb ${signed(imb, 3)}</span><div class="ev">spread ${fmt(b.spread_bps, 1)} bps · $250k buy/sell ${fmt(slip.market_buy_bps, 0)} / ${fmt(slip.market_sell_bps, 0)} bps</div></div>`;
    }).join("");
    return card("wide", "var(--accent)", t("Order book · snapshot", "Order book · snapshot"), t("bodový stav", "point-in-time"), "muted", `${rows}<div class="caption">${t("Imbalance > 0 znamená viac viditeľnej bid likvidity v danom pásme; snapshot sa môže rýchlo meniť a nie je sám osebe kauzálnym driverom.", "Imbalance > 0 means more visible bid liquidity in the selected band; the snapshot can change quickly and is not a causal driver by itself.")}</div>`);
  }

  function marketDivider(grid) {
    return Array.from(grid.querySelectorAll(".divider")).find((node) => {
      const text = String(node.textContent || "").toLowerCase();
      return text.includes("trhový kontext") || text.includes("market context");
    }) || null;
  }

  function mount(digest) {
    const grid = document.getElementById("grid");
    if (!grid || !grid.children.length) return false;
    ensureStyles();
    const previous = grid.querySelector(`[${ADDON_ATTR}]`);
    if (previous) previous.remove();

    const wrapper = document.createElement("div");
    wrapper.setAttribute(ADDON_ATTR, "");
    wrapper.dataset.runId = (digest.meta || {}).run_id || "";
    wrapper.appendChild(divider());
    wrapper.appendChild(regimeCard(digest));
    wrapper.appendChild(driversCard(digest));
    wrapper.appendChild(cvdCard(digest));
    wrapper.appendChild(derivativesCard(digest));
    wrapper.appendChild(liquidationCard(digest));
    wrapper.appendChild(whaleQualityCard(digest));
    wrapper.appendChild(orderBookCard(digest));

    const anchor = marketDivider(grid);
    if (anchor) anchor.after(wrapper);
    else grid.prepend(wrapper);
    return true;
  }

  // The core dashboard owns the only fetch. Read the live shared snapshot at
  // render time, not a captured response that may belong to a different run.
  // Existing dashboard already owns the user-visible digest load error.
  const sharedDigest = () => typeof LAST_DIGEST !== "undefined" ? LAST_DIGEST : null;
  let mountQueued = false;
  function queueMount() {
    if (mountQueued || !sharedDigest()) return;
    mountQueued = true;
    requestAnimationFrame(() => {
      mountQueued = false;
      const digest = sharedDigest();
      if (digest) mount(digest);
    });
  }
  const grid = document.getElementById("grid");
  if (grid) new MutationObserver(() => {
    const digest=sharedDigest(), addon=grid.querySelector(`[${ADDON_ATTR}]`);
    if (digest && (!addon || addon.dataset.runId !== ((digest.meta || {}).run_id || ""))) queueMount();
  }).observe(grid, {childList:true});
  new MutationObserver(queueMount).observe(document.documentElement, {attributes:true,attributeFilter:["lang"]});
  queueMount();
})();
