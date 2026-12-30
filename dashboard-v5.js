/* ZRO Monitor v5 — presentation only: charts first, explanations in the "i" boxes.
 *
 * Renders digest.json published by Z3r0DayLabs/ZRO_monitoring. Nothing here scores,
 * classifies or forecasts: every number shown comes from the digest. Missing inputs are
 * shown as missing or the card is left out, never shown as zero.
 *
 * Text lives in the STRINGS table below. English is the default and the fallback for every
 * key. Another language is added by publishing i18n/<code>.json with the same keys and
 * listing it in LANGUAGES (see README: "Languages").
 */
(function (root) {
  "use strict";

  // Spacing of production runs. The schedule is defined only in Z3r0DayLabs/ZRO_monitoring
  // .github/workflows/zro-tracker.yml; every production run publishes it next to digest.json as
  // schedule.json (scripts/tracker_schedule.py) and app.js passes it to setSchedule(). There is no
  // built-in interval: without a valid schedule.json the freshness chip says the schedule is unknown.
  const SCHEDULE_SCHEMA = "zro_tracker_schedule_v1";
  let runIntervalH = null;
  let scheduleInfo = null;
  // A run up to an hour late still counts as on time: GitHub queues scheduled runs, and the
  // catch-up check starts a dropped slot's run 30 minutes later.
  const SCHEDULE_TOLERANCE_H = 1;
  // Chains of the LayerZero application-fee reader (ZRO_monitoring zro_lz_sources.py NETWORKS).
  const CHAIN_NAMES = { ethereum: "Ethereum", arbitrum: "Arbitrum", optimism: "Optimism", base: "Base",
    polygon: "Polygon", avalanche: "Avalanche", bsc: "BNB Smart Chain" };
  function freshMaxAgeH() { return runIntervalH == null ? null : runIntervalH + SCHEDULE_TOLERANCE_H; }
  function delayedMaxAgeH() { return runIntervalH == null ? null : 2 * runIntervalH + SCHEDULE_TOLERANCE_H; }
  function setSchedule(info) {
    const ok = !!info && typeof info === "object" && info.schema === SCHEDULE_SCHEMA
      && typeof info.interval_hours === "number" && Number.isFinite(info.interval_hours)
      && info.interval_hours > 0 && info.interval_hours <= 24;
    scheduleInfo = ok ? info : null;
    runIntervalH = ok ? info.interval_hours : null;
    return ok;
  }
  function intervalVars() {
    return runIntervalH == null ? { h: "?", span12: "?" } : { h: runIntervalH, span12: fmtNum(12 * runIntervalH / 24) };
  }
  // Decision v2 selection rule (Z3r0DayLabs/ZRO_monitoring zro_decision_v2.py): BUY needs
  // readiness lower >= 60 with risk upper < 40; SELL needs risk lower >= 60.
  const BUY_THRESHOLD = 60;
  const SELL_THRESHOLD = 60;
  // An open-interest move this large in 24 h is highlighted; smaller moves stay plain text.
  const OI_EXTREME_PCT = 20;
  const TOTAL_SUPPLY_ZRO = 1e9;

  // Languages offered in the switcher. English is first and always complete; the rest follow
  // Ethnologue 2026 (total speakers). Each non-English entry needs i18n/<code>.json with every
  // STRINGS key (tests check this). "html" is the page's lang attribute when it differs from code.
  const LANGUAGES = [
    { code: "en", name: "English", locale: "en-US" },
    { code: "zh", name: "中文（简体）", locale: "zh-CN", html: "zh-Hans" },
    { code: "es", name: "Español", locale: "es-419" },
    { code: "fr", name: "Français", locale: "fr-FR" },
    { code: "pt", name: "Português (Brasil)", locale: "pt-BR", html: "pt-BR" },
    { code: "id", name: "Bahasa Indonesia", locale: "id-ID" },
    { code: "ru", name: "Русский", locale: "ru-RU" },
    { code: "de", name: "Deutsch", locale: "de-DE" },
    { code: "ja", name: "日本語", locale: "ja-JP" },
    { code: "vi", name: "Tiếng Việt", locale: "vi-VN" },
    { code: "tr", name: "Türkçe", locale: "tr-TR" },
    { code: "ko", name: "한국어", locale: "ko-KR" },
    { code: "it", name: "Italiano", locale: "it-IT" },
    { code: "cs", name: "Čeština", locale: "cs-CZ" },
    { code: "sk", name: "Slovenčina", locale: "sk-SK" },
  ];

  const decisionApi = (typeof module !== "undefined" && module.exports)
    ? require("./decision-support.js")
    : root.ZroDecisionSupportUI;

  // ── text ──────────────────────────────────────────────────────────────────
  const STRINGS = {
    app_sub: "Supply · demand · decision",
    lang_label: "Language",
    theme_label: "Theme",
    theme_dark: "Dark",
    theme_light: "Light",
    load_error: "Unable to load digest.json ({error}).",
    fresh: "fresh · {age}",
    delayed: "delayed · {age}",
    stale: "stale · {age}",
    run_time_unknown: "run time unknown",
    schedule_unknown: "schedule unknown · {age}",
    run_time_future: "run time is in the future",
    wallets: "wallets {ok}/{total}",
    missing_inputs: "missing: {list}",
    sec_attention: "Needs attention",
    sec_now: "Now",
    sec_dates: "Key dates",
    sec_supply: "Selling pressure",
    sec_value: "Demand and value",
    sec_market: "Market · context, no proven predictive value",
    sec_coverage: "Data completeness",
    sec_events: "Events · last 7\u00a0days",
    sec_details: "Details",
    grp_signal: "Signal in detail and test forecasts",
    grp_exchanges: "Exchanges and sellers",
    grp_holders: "Large wallets and holders",
    grp_trading: "Trading",
    att_stale: "Data is not current: the last run was {age} ago. Check the tracker's run history.",
    att_supply: "The cross-chain ZRO supply check does not reconcile: {status}.",
    att_unlock_calendar: "The unlock calendar needs a review ({reason}); buying stays blocked until someone verifies the next tranche.",
    att_signal_missing: "The decision signal is not usable for this run: {reason}.",
    att_history: "The decision history could not be loaded or saved: {reason}.",
    att_cov_holder: "New large wallets the tracker does not follow: {n}, together {zro}. Details under Data completeness.",
    att_cov_supply: "The circulating supply figure jumped by {pct} between two runs ({date}): from {from} to {to}.",
    att_cov_input: "Completeness was not checked in this run: {list}.",
    att_cov_ref: "A manual measurement is out of date: {list}.",
    att_cov_none: "The data completeness check did not run.",
    att_cov_transfer: "{zro} moved from {from} to {to}, a wallet the tracker does not follow.",
    att_cov_split: "{zro} moved in parts from followed wallets to wallets the tracker does not follow. Receiving wallets: {n}, period: {h}\u00a0h.",
    att_cov_source: "No open interest from {list} in the last runs, although the tracker usually has it.",
    att_cov_constant: "Inputs that have not changed for unusually long and may be broken: {list}.",
    att_ew_test: "Test transfer of {zro} from a wallet probably of FTX/Alameda ({date}). A larger move may follow.",
    att_ew_moved: "{zro} left wallets probably of FTX/Alameda ({date}). On exchanges so far: {arrived}. That is a possible sale, not a proven one.",
    att_ww_test: "Test transfer of {zro} from wallet {wallet}, owner unknown ({date}). A larger move may follow.",
    att_ww_moved: "{zro} left wallet {wallet}, owner unknown ({date}). On exchanges so far: {arrived}. That is a possible sale, not a proven one.",
    sig_title: "Decision signal",
    sig_missing: "Missing inputs",
    sig_ready: "Buy readiness ({path})",
    sig_risk: "Sell risk",
    sig_threshold: "threshold {n}",
    sig_reduce_from: "reduce from {n}",
    sig_history: "Last {d}\u00a0days: {list}",
    sig_history_none: "Signal history is not published yet.",
    sig_outcomes_wait: "Price outcomes after each signal: collecting (first 7-day results after {date}).",
    path_trend: "trend",
    path_dip: "dip",
    un_next: "Next unlock",
    un_today: "Unlock today",
    un_latest: "Latest unlock",
    un_in_h: "in {n}\u00a0h",
    un_in_d: "in {n}\u00a0days",
    un_ago_h: "{n}\u00a0h ago",
    un_share: "{pct} of circulating supply",
    un_range: "Sources differ: {low} to {high}",
    un_stake: "Zero staking lock ends",
    un_foundation: "Foundation, unscheduled",
    un_terms_unknown: "{zro}, terms unknown",
    un_foundation_free: "Foundation, unlocked",
    un_foundation_staked: "{zro}, {staked} of it staked",
    un_unavailable: "Unlock calendar unavailable: {reason}.",
    un_complete: "Monthly vesting is complete. Supply now changes through staking issuance and burns.",
    un_reviewed: "Calendar reviewed {date}",
    pr_title: "ZRO price",
    pr_7d30d: "7\u00a0d / 30\u00a0d",
    pr_not_collected: "not collected yet",
    pr_above_low: "{pct} above the low",
    pr_vs: "vs BTC / ETH, 24\u00a0h",
    pr_chart: "Daily price of ZRO from {from} to {to}: {start} to {end} ({zro}). BTC over the same time: {btc}.",
    pr_btc: "BTC {pct}, drawn from the same start",
    pr_unlock: "monthly unlock",
    pr_moves: "followed wallets sent ZRO to exchanges",
    pr_move: "{zro} reached exchanges",
    pr_no_chart: "The daily prices could not be read in this run.",
    pr_band: "80\u00a0% range for {day}, test forecast",
    dp_undated: "Not dated",
    dp_after: "After {date}",
    dp_month: "{date}",
    cex_title: "ZRO on exchanges",
    ex_total: "in known exchange wallets on {n} chains",
    cex_sub: "{pct} of circulating · {n} wallets",
    cex_trend: "7\u00a0d / 30\u00a0d",
    cex_24h: "24\u00a0h",
    cex_flow: "Last run",
    cex_wait: "not yet",
    collecting: "collecting",
    t1_title: "Tier 1 outflows · 7\u00a0d",
    t1_cex: "Exchange",
    t1_dex: "DEX",
    t1_internal: "Internal transfers",
    t1_bridge: "Bridge to another chain",
    t1_custody: "Custody",
    t1_unresolved: "Unknown",
    t1_30d: "Last 30\u00a0days: {zro} in {n} transfers.",
    t1_rule: "Arrived on exchanges in 7\u00a0days: {zro}. Buying is blocked from {limit}.",
    t1_rule_dex: "Arrived on exchanges and DEX in 7\u00a0days: {zro}. Buying is blocked from {limit}.",
    t1_unavailable: "Tier 1 outflow data is unavailable in this run ({status}).",
    nc_title: "New LayerZero clients in preparation", nc_note: "Technical trace, not an announcement of a partnership.",
    nc_none: "No candidate with a verified issuer yet.", nc_gap: "Some Ethereum blocks have not been read yet. A new client or a first transfer may be missing here.",
    nc_token: "Token", nc_stage: "Stage", nc_deployed: "Contract deployed", nc_verifiers: "Verifiers", nc_networks: "Networks", nc_transfer: "First transfer", nc_announced: "Announced",
    nc_watch: "in preparation", nc_strong: "strong trace", nc_weaker: "weaker trace", nc_live: "in use", nc_issuer: "Issuer: {name}, address checked {date}",
    nc_out: "to {network}", nc_in: "from {network}", nc_no_transfer: "none seen yet", nc_not_known: "not known",
    fw_title: "Followed large wallets",
    ew_held: "still in the wallets",
    ew_left: "About {n} times the last move.",
    ew_no_balance: "The balance could not be read in this run.",
    ew_last: "Last move · {date}",
    ew_test: "test transfer",
    ew_moved: "not on an exchange yet",
    ew_arrived: "{pct} on exchanges",
    ew_other_ex: "Other exchanges ({n})",
    ew_returned: "Back in the wallets",
    ew_open: "Not seen on an exchange",
    ew_via: "Route through {list}.",
    ew_est: "The split by exchange is an estimate.",
    ew_list: "Latest moves and the share that reached exchanges",
    ew_prime: "{dates}: went to Coinbase Prime, which also stores tokens for its clients. A sale is less certain there.",
    ew_none: "No move has been seen yet.",
    ew_unavailable: "This data is unavailable in this run.",
    ew_gap: "Some transfers from the wallets probably of FTX/Alameda could not be read. A new move may be missing here.",
    ww_from_fund: "ZRO from a LayerZero fund",
    ww_from_genesis: "ZRO from LayerZero's initial token distribution",
    ww_held: "still in the wallet",
    ww_received: "Last received: {zro} · {date}",
    ww_gap: "Some transfers from the two large wallets with an unknown owner could not be read. A new move may be missing here.",
    rs_title: "Repeat sellers",
    wh_title: "Large wallets · 24\u00a0h",
    wh_range: "0\u00a0to\u00a0{zro}",
    wh_explained: "{pct} of the flow is economically explained.",
    wh_incomplete: "The 24-hour window is incomplete.",
    bal_title: "{month} · estimate",
    bal_offset: "Buybacks and burns offset about {pct} of new supply",
    bal_no_source: "no data source yet",
    at_title: "ATLAS",
    at_vol30: "volume · 30\u00a0d",
    at_vs_week: "vs previous week",
    at_oi: "open interest",
    at_traders: "traders 24\u00a0h",
    at_burn: "Burn, 30\u00a0d (upper bound)",
    at_unavailable: "ATLAS data unavailable in this run ({reason}).",
    ze_title: "Where ZRO sits",
    ze_24h: "Zero, 24\u00a0h",
    ze_trend: "Zero, 7\u00a0d / 30\u00a0d",
    ze_lock: "Stake locked until",
    lz_title: "LayerZero and Stargate",
    lz_messages: "messages · 30\u00a0d",
    lz_volume: "volume · 30\u00a0d",
    lz_revenue: "Stargate revenue per day",
    lz_buyback: "Stargate buyback this month",
    lz_buyback_v: "{zro} ({pct} vs a typical month)",
    lz_fees: "App fees, 24\u00a0h",
    lz_fees_wait: "being collected, windows incomplete",
    lz_fees_failing: "incomplete, source failing: {chains}",
    lz_fees_excl: "without {chains}",
    trend_softening: "softening",
    trend_stable: "stable",
    trend_rising: "rising",
    mk_lev: "Leverage · OKX + Gate",
    mk_oi: "OI {pct} in 24\u00a0h",
    mk_oi_sub: "{usd} open interest · funding {funding}",
    mk_cvd: "Spot flow · Binance · 24\u00a0h",
    mk_regime: "Regime",
    mk_unavailable: "unavailable",
    ev_high: "high",
    sev_high: "high",
    sev_critical: "critical",
    sev_medium: "medium",
    sev_low: "low",
    dir_positive: "positive",
    dir_negative: "negative",
    dir_mixed: "mixed",
    d_movers: "Movements above threshold, 24\u00a0h ({n})",
    d_wallet: "Wallet",
    d_kind: "Kind",
    d_change: "Change",
    d_balance: "balance change",
    d_exchange: "exchange wallet",
    d_exchange_note: "Exchanges often move ZRO between their own wallets, so these rows carry no alert. What an exchange really gained or lost is in the card “{card}”.",
    d_alert: "alert · {severity}",
    d_new_sellers: "Addresses newly seen sending to exchanges",
    d_to_cex: "{zro} to exchanges in {n} transfers",
    d_t1: "Tier 1 deviations from the {date} baseline ({n} entities)",
    d_entity: "Entity",
    d_runs: "Runs",
    d_t1_note: "A decline versus the baseline is not a sale. Where the ZRO went is in the Tier 1 outflow card.",
    d_holders: "Holder structure and cross-chain supply ({status})",
    d_reconciles: "reconciles: {total}",
    d_not_reconciled: "does not reconcile",
    d_holders_note: "Tracked wallets only, including locked allocations; not the full circulating supply.",
    d_zero: "Zero: Tier 1 and exchange balances ({status})",
    d_zero_partial: "partial, {read} of {total} addresses",
    d_zero_complete: "{read} addresses",
    d_zero_note: "A zero balance on Zero is not proof: a contract may not exist there. An incomplete read is not zero.",
    d_zero_mv: "Balance changes on Zero, last 7 days",
    d_zero_mv_since: "Tracked since {date}, so the 7 days are not complete yet.",
    d_zero_mv_none: "No change of 1 ZRO or more.",
    d_zero_mv_note: "Difference of balances between two runs. Single transfers are not visible.",
    d_akita: "Akita progress",
    d_commits: "Commits in 7\u00a0days (reference)",
    d_last_commit: "Last commit",
    d_days_ago: "{n}\u00a0days ago",
    foot_data: "Data: digest.json from the ZRO Tracker, updated about every {h}\u00a0h. Not financial advice.",
    foot_raw: "Raw digest.json",
    sec_balance: "Supply vs demand this month",
    run_at: "Run #{n} · {time}",
    missing_one: "{n} input missing",
    missing_many: "{n} inputs missing",
    sig_direction: "Market direction",
    sig_buying: "Buying",
    sig_buying_blocked: "Blocked",
    sig_buying_open: "Not blocked",
    sig_published_pill: "published signal: {signal}",
    sig_candidate_pill: "before guards: {signal}",
    sig_confirm_pill: "confirmation {streak}/{required}",
    sig_blocked_by: "Buying blocked by",
    sig_strip: "Last {d}\u00a0days · {n} runs",
    un_ring_cap: "of circulating",
    un_tranches: "Monthly tranches until {date} ({n} incl. this one)",
    pr_btc_runs: "ZRO/BTC · last {n} runs",
    bal_added: "Added",
    bal_removed: "Removed",
    bal_net_up: "net ZRO to the market",
    bal_net_down: "net ZRO taken off the market",
    t1_where: "where it went",
    t1_none: "no outflows in 7\u00a0days",
    rs_held: "still held",
    rs_ring: "{pct} of their original holdings already sent to exchanges",
    rs_line: "{pct} already sent to exchanges · {n} nearly empty · largest holds {zro}",
    rs_holding: "Sellers with a balance: {n}. The largest holds {zro}.",
    rs_empty: "Empty addresses: {n}. They only pass ZRO on to an exchange, so nothing is left to sell.",
    wh_axis: "Net flow, ZRO",
    wh_line: "Backed by exchange transfers {backed} · unexplained band {band}",
    wh_growing: "▲ {n} growing",
    wh_shrinking: "▼ {n} shrinking",
    wh_of: "of {n}",
    avg_30d: "30\u00a0d avg",
    avg_7d: "7\u00a0d avg",
    last_24h: "last 24\u00a0h",
    at_per_day: "Volume per day",
    at_markets: "markets",
    at_via: "via {source}",
    ze_others: "{n} other chains",
    ze_total: "total",
    mk_extreme: "{pct} extreme",
    mk_oi_gauge: "Open interest change {pct} in 24\u00a0h, on a scale of ±{limit}",
    mk_split: "Buyers {buy}, sellers {sell} of traded volume",
    mk_buyers: "buyers {pct}",
    mk_sellers: "sellers {pct}",
    mk_traded: "{usd} traded",
    mk_ring: "{h}: continued in {pct} of {n} cases",
    mk_ring_cap: "{h} · n\u00a0{n}",
    mk_hit_cap: "How often the price kept moving the same way, and after how long it was read · cases without a clear move are left out · tick = coin flip (50\u00a0%)",
    dt_tranche: "monthly vesting tranche",
    dt_ticks: "Ticks: monthly vesting tranches ({n} incl. this one, until {date})",
    dt_monthly_when: "Monthly until {date}",
    dt_monthly_what: "Vesting tranches ({n} incl. this one)",
    dt_zero: "On Zero now: {zro}, staked and unstaked together",
    ev_more: "{n} more",
    ev_mixed: "mixed or not rated",
    dir_unrated: "not rated",
    d_sig: "Price after each signal (since {date})",
    d_signal: "Signal",
    d_med7: "Median 7\u00a0d",
    d_med30: "Median 30\u00a0d",
    d_holders_title: "Holder structure and cross-chain supply",
    foot_version: "Tracker v{v}",
    d_sig_i_what: "The median ZRO price change 7 and 30\u00a0days after each published signal, and how many runs each figure rests on (n).",
    d_sig_i_src: "The tracker's decision log: the ZRO price recorded with each signal compared with the record closest to 7 and 30\u00a0days later (within 12\u00a0h).",
    d_sig_i_note: "Consecutive runs often repeat the same signal, so the cases are not independent and n overstates the evidence.",
    // ── "i" info boxes: what a card shows, where the data comes from, how often it updates ──
    info_label: "About “{title}”: what it shows and where the data comes from",
    info_what: "Shows",
    info_src: "Source",
    info_upd: "Updated",
    info_note: "Keep in mind",
    info_upd_run: "Every tracker run, about every {h}\u00a0h.",
    sig_i_what: "The tracker's rule-based signal: buy, hold or reduce. Two scores drive it: buy readiness (trend or dip path; buying needs 60 or more and low sell risk) and sell risk (reduce from 60); the bars show each score or score range against its threshold. Guards, such as an unlock in the next hours, can block buying, so the card shows the market direction and the state of buying separately. The strip shows how often each signal appeared in the last 30\u00a0days; the price change after each signal is under Details.",
    sig_i_src: "Decision engine zro_decision_v2 in the ZRO Tracker. Inputs: ZRO price and ZRO/BTC, spot buying and selling, large-wallet flows, exchange balances, open interest and funding, unlocks against buybacks, and the unlock calendar. History from the tracker's decision log.",
    sig_i_note: "Heuristic rules, not backtested. A score shown as a range means some inputs are uncertain.",
    vote_title: "Test signal: vote of 5 indicators",
    vote_badge: "test",
    vote_rule: "{need} of 5",
    vote_since: "since {date} ({n}\u00a0d), price {pct}",
    vote_neutral: "neutral",
    vote_strip: "Votes per day, last {d}\u00a0days: up = majority for buying, down = for reducing",
    vote_strip_label: "Last {d}\u00a0days: majority for buying on {buy}\u00a0days, for reducing on {sell}\u00a0days",
    vote_after: "Average price change in the 7\u00a0days after each signal",
    vote_all_days: "all days",
    vote_period_test: "{need} of 5, test",
    vote_period_year: "{need} of 5, last 365\u00a0days",
    vote_wait: "The test runs since {date}. Its first 7-day results come after {first}.",
    vote_unavailable: "Daily prices are unavailable, so there is no vote.",
    vote_i_what: "Five common price indicators each vote for buying or reducing: MACD, the 20 and 50-day averages, a 20-day breakout (Donchian), RSI and the surplus of buyers (CVD). Two rules are compared: at least 3 of 5 votes, and at least 4 of 5, where a 3:2 split means hold. The table shows how the price moved in the 7\u00a0days after each signal; a useful signal differs clearly from the “all days” column.",
    vote_i_src: "Daily ZRO/USDT candles from Binance Spot, calculated by the ZRO Tracker (zro_indicator_vote_v1) with the usual textbook settings.",
    vote_i_upd: "Once a day, after the UTC day closes.",
    vote_i_note: "This is a test. The decision signal does not use it. On ZRO prices since August 2024 the vote softened declines but did not predict rises. The last 365\u00a0days are past data, only the test rows are a fair check. Neighbouring days overlap, so n overstates the evidence.",
    un_i_what: "The next or most recent scheduled ZRO vesting unlock: amount, time, its share of circulating supply (the ring) and the range reported by other trackers. The strip shows the remaining monthly tranches.",
    un_i_src: "Unlock calendar in the tracker repository (unlock_schedule_v1.json), reviewed by hand. The amount is calculated from LayerZero's official totals: (1,000M − 250M) / 24\u00a0months. The time is as reported by DefiLlama.",
    un_i_upd: "When the calendar is reviewed (date at the bottom); the countdown updates every run.",
    un_i_note: "LayerZero does not publish the amount of each tranche. The lower DefiLlama figure leaves out the Foundation's share.",
    pr_i_what: "ZRO price in USD and its change over 24\u00a0h, 7\u00a0d and 30\u00a0d. The chart shows daily closing prices of the last three months and the price of this run as the last point. The BTC line starts at the same height as ZRO, so the gap shows how much better or worse ZRO did. Dashed lines mark the monthly unlocks, dots the days when ZRO from the followed wallets (probably FTX/Alameda and the two with an unknown owner) went to exchanges. Below: the range where the 7-day test forecast expects the price in 8 of 10 cases, the ZRO/BTC ratio in satoshi and how far it is above its low of the last 12 runs, and ZRO's 24\u00a0h change minus that of BTC and ETH in percentage points.",
    pr_i_src: "Current price and changes: CoinGecko public API. Daily closing prices of ZRO and BTC: Binance. Unlocks from the unlock calendar, transfers from the cards of the followed wallets.",
    fc_title: "Price forecast: Claude signal",
    fc_signal: "Claude signal",
    fc_chance: "chance of a rise in {h}: {pct}",
    fc_made: "from the closing price of {day}: {price}",
    fc_verdict: "This is a test, not advice. On past data neither the exact price nor the direction was better than a simple guess. Only the 80\u00a0% range for 24\u00a0h and 7\u00a0d held.",
    fc_when: "Closing price on",
    fc_price: "Forecast",
    fc_range: "80\u00a0% range",
    fc_up: "Chance of a rise",
    fc_pick: "Forecast and real price. How far ahead:",
    fc_real: "Real price",
    fc_line: "Forecast made {h} before",
    fc_chart: "Real price and the forecast made {h} before, from {from} to {to}. Last real price {real}, forecast for {day}: {price}",
    fc_tip_real: "real price {price}",
    fc_tip: "forecast {price}, range {low} to {high}",
    fc_live: "Dotted line, {day}: from here on, every forecast was saved before the real price was known. The older ones were calculated later, each only from data known at that time.",
    fc_days: "Last {n} days in numbers",
    fc_day: "Day",
    fc_diff: "Forecast against reality",
    fc_acc: "How accurate the forecasts were",
    fc_err: "Average error",
    fc_same: "Error of the guess “no change”",
    fc_dir: "Direction right",
    fc_down: "Always guessing “down”",
    fc_in: "Real price in the range",
    fc_n: "Number of forecasts",
    fc_past: "Past data",
    fc_test: "Test",
    fc_wait: "The test has no result yet. The first one comes after {first}.",
    fc_first: "The test has not started yet. The first forecast is made after midnight UTC.",
    fc_stale: "A new forecast could not be made. This is the last one, from {day}.",
    fc_unavailable: "The forecast is unavailable in this run.",
    fc_i_what: "A forecast of the ZRO price for 24\u00a0h, 7\u00a0d and 30\u00a0d ahead: the exact price, the range where the price should end in 8 of 10 cases, and the chance that it will be higher than now. The signal follows the 7-day chance: buy from 55\u00a0%, reduce up to 45\u00a0%, otherwise hold. The chart compares the forecasts with the real price.",
    fc_i_src: "A model built by Claude from daily prices and volumes of about 650 tokens on Binance since 2020 (zro_price_forecast_v1). It reads prices, volumes, BTC, the rest of the market and the funding rate.",
    fc_i_upd: "Once a day, after the UTC day closes. A saved forecast is never changed.",
    fc_i_note: "The decision signal does not use it. The model does not know news and did not foresee the fall of early December 2026. Forecasts for neighbouring days overlap, so a fair result needs months. The 30-day range was a little too narrow on past data.",
    dt_i_what: "Upcoming dates that can change ZRO supply or value, such as the stake unlock, governance votes and the end of vesting. Ticks on the line mark the monthly vesting tranches; a dashed band means “after this date”, with no date set. The date of the stake unlock also names all ZRO on Zero, because the tracker does not know how much of it is staked.",
    dt_i_src: "Curated list in the tracker repository (dashboard_key_dates_v1.json); monthly tranches from the unlock calendar. Each label links its source. The amount on Zero is read from that chain in every run.",
    dt_i_upd: "When the list is edited; dates that have passed drop out by themselves.",
    cex_i_what: "ZRO held on tracked exchange wallets on Ethereum and its share of circulating supply; the change over 7 and 30\u00a0days, over 24\u00a0h (percentage points of circulating supply) and since the previous run. How much ZRO was added to or left the tracked wallets of each exchange in the last 24 h. ZRO that known exchange wallets hold outside Ethereum and the share of all ZRO on that chain.",
    cex_i_src: "Balances read on-chain through Ethereum RPC; exchange wallets from the tracker's address lists; circulating supply from CoinGecko. Trends compare with the tracker's history for the same set of wallets. Transfers to and from the exchange wallets the tracker follows on Ethereum. Balances of tracked wallets on six chains, read directly from the blockchains in every run.",
    cex_i_note: "The share of circulating supply and the change by exchange cover Ethereum only; exchange balances on Zero are not included. Transfers between two exchanges show as a fall on one and a rise on the other. Wallets without a public label can be missing.",
    t1_i_what: "Where ZRO leaving Tier 1 holders (the largest holders the tracker follows, including custody wallets) went in the last 7\u00a0days: an exchange, a DEX, another Tier 1 address, a bridge to another chain, custody, or unknown.",
    t1_i_src: "Ethereum ZRO transfers from the tracker's transfer ledger (Etherscan), followed forward transfer by transfer, first in first out, up to a hop limit.",
    t1_i_note: "Outflow to exchanges and DEX in 7\u00a0days blocks buying from the tracker's limit but does not add to sell risk; outflow with an unknown destination only widens the risk range. “Bridge” means the tokens left Ethereum; the target chain is not known. “Unknown” is not a sale.",
    fw_i_what: "ZRO left in three Ethereum wallets that most likely belong to the bankruptcy estate of FTX/Alameda, their last move, where the tokens went and how much reached exchanges. Two large Ethereum wallets whose ZRO came from LayerZero: how much they hold, what they last received, their last move and how much of it reached exchanges.",
    fw_i_src: "Balances are read on-chain in every run. Every ZRO transfer out of the wallets is followed through the tracker's transfer ledger (Etherscan) until it reaches an exchange. Moves before 30 Dec 2026 were calculated afterwards from the same on-chain data.",
    fw_i_note: "The owner FTX/Alameda is inferred from the transfers, not confirmed. For the other two wallets only the origin of the ZRO is verified, their owner is not known. A transfer to an exchange is a possible sale, not a proven one. Behind a market maker such as Wintermute the tokens mix with others, so the split is an estimate (FIFO). This card does not enter the decision signal; the main FTX/Alameda wallet is also a Tier 1 holder, so its outflows already count there.",
    nc_i_what: "Tokens whose issuer registered a contract with LayerZero on Ethereum: when it was deployed, which verifiers must confirm each message, the networks it is set up for and the first transfer. Only tokens whose address was found on the issuer's own page are listed. “Weaker trace” means that the verifiers only repeat the default setting of LayerZero, which says little about the issuer's intent.",
    nc_i_src: "Events of the LayerZero contracts on Ethereum (EndpointV2 and SendUln302), accepted only when two independent nodes agree; names of verifiers and networks from LayerZero metadata; transfers from LayerZero Scan. The issuer's page and the announcement are checked by hand.",
    nc_i_note: "A registered contract does not prove a partnership, and anyone can choose the name of a token. The rule was derived from clients that were already known, so its hit rate is not known yet. An effect on the ZRO price has not been shown, and the decision signal does not use this card. Clients without a contract on Ethereum are missing.",
    rs_i_what: "ZRO still held by addresses that have sent ZRO to exchanges, the share of their original holdings they have already moved, and the largest remaining balance. Addresses that have moved 95\u00a0% or more are counted apart.",
    rs_i_src: "Addresses the tracker detected sending ZRO to exchange wallets on Ethereum (10,000 ZRO or more in total); their balances are read on-chain every run.",
    rs_i_note: "A deposit to an exchange is not a realised sale. A check on 27 Dec 2026 found that the empty addresses are mostly personal deposit addresses of exchange customers, often filled from another exchange.",
    wh_i_what: "Net balance change of the tracked large wallets on Ethereum over 24\u00a0h. The solid bar is flow backed by classified exchange transfers (including a forward to an exchange one hop later); flow without such evidence is the hatched uncertainty band. Below: how many wallets grew and shrank.",
    wh_i_src: "Tracker watchlist and its Ethereum transfer ledger (Etherscan), with counterparty classification.",
    wh_i_note: "A balance change is not a confirmed buy or sale.",
    cov_title: "How much of each input the tracker sees",
    cov_large: "{n} largest wallets",
    cov_large_sub: "Not followed: {u} of {n}, {zro}",
    cov_exchanges: "ZRO on exchanges",
    cov_exchanges_sub: "Ethereum only. On other chains: {zro} (measured {date})",
    cov_exchanges_all: "Ethereum: {eth}. Other chains: {zro}.",
    cov_exchanges_unknown: "Missing: {n} exchanges that trade ZRO and have no known wallet (checked {date})",
    cov_oi: "Open interest",
    cov_oi_sub: "Only {venues}. {n} large exchanges together: {usd} (measured {date})",
    cov_oi_read: "Exchanges read: {k} of {n} large ones, which hold {usd} together. Smaller ones are not counted.",
    cov_cvd: "Spot buying and selling",
    cov_cvd_sub: "Only {venue}. Whole market: {usd} in 24\u00a0h",
    cov_cvd_read: "Exchanges read: {k}. Whole market as reported by exchanges: {usd} in 24\u00a0h",
    cov_supply: "Circulating supply",
    cov_supply_sub: "As reported by CoinGecko. Unlocked by LayerZero's schedule: {zro}",
    cov_not_checked: "not checked",
    cov_list: "Largest wallets the tracker does not follow",
    cov_list_none: "The tracker follows all of the {n} largest wallets.",
    cov_from: "Mostly from",
    cov_new: "new",
    cov_wider: "Checked by hand on {date}: {u} of the {n} largest wallets on Ethereum are not followed. They hold {zro}, {pct} of the ZRO there.",
    cov_empty: "Wallets on the tracker's lists without any ZRO: {e} of {n}.",
    cov_transfers: "Large transfers",
    cov_moves: "Large transfers in the last {h}\u00a0h: wallets that are not followed received {zro} from followed wallets and kept it. Receiving wallets: {n}, each at least {min}.",
    cov_oi_changes: "Changes in the exchanges used, last {n} runs: {k}",
    cov_weak: "What currently adds no information",
    cov_same: "{name}: the same value in the last {n} runs",
    cov_no_value: "{name}: no value in the last {n} runs",
    cov_buy_block: "Buying was blocked in each of the last {n} runs.",
    cov_rule_tier1: "“{sig}” right after a Tier 1 outflow: this rule cannot fire in the current version.",
    cov_tier1_panel: "Tier 1 score in the older signal panel",
    cov_tier1_range: "Tier 1 outflow in the sell risk",
    cov_i_what: "What share of the whole market the tracker reads for each input; for the largest wallets it is the share of the ZRO they hold. The rest is missing from the signal. The table lists the largest wallets on Ethereum that are on none of the tracker's lists; a new one with 2M\u00a0ZRO or more is reported under Needs attention for 7\u00a0days.",
    cov_i_src: "Largest wallets from Ethplorer, trading volume from Binance and CoinGecko. Values with a date were measured on that day, some of them once a week from independent sources, and expire after 10\u00a0days.",
    cov_i_note: "The decision signal does not use this card. The owners of the listed wallets are not known; they can be exchanges, custodians or investors.",
    wm_oi_title: "Open interest by exchange",
    wm_oi_sub: "{n} exchanges together. The signal reads {venues}, {pct} of it.",
    wm_oi_all: "{n} exchanges together. The signal reads all of them.",
    wm_oi_one: "{venue} alone decides whether the total counts as rising, falling or hardly changed. Exchanges report these figures themselves, so a signal counts only if it also holds without that exchange.",
    wm_oi_both: "{without} without {venue}, {pct} with it",
    wm_sig_all: "The signal reads all of them.",
    wm_sig_some: "The signal reads {venues}.",
    wm_sig_none: "The signal could not use this input in this run.",
    wm_fl_title: "Spot buying and selling by exchange",
    wm_fl_sub: "Bought minus sold in the last 24\u00a0h on {n} exchanges, which carry {pct} of the reported volume.",
    wm_day: "{venue} publishes only finished days. {date}: {net}, traded {zro}.",
    wm_missing: "Not read in this run: {venues}",
    wm_ex: "Exchange",
    wm_traded: "Traded",
    wm_net: "Bought minus sold",
    dp_title: "Market depth",
    dp_usual: "{pct} vs the usual {usd}",
    dp_collecting: "usual size not known yet",
    dp_sub: "waiting to buy at most {r} below the price, on {n} exchanges together.",
    dp_buy: "buy {usd}",
    dp_sell: "sell {usd}",
    dp_split: "Buy orders {buy}, sell orders {sell}",
    dp_col_buy: "Buy orders",
    dp_col_sell: "Sell orders",
    dp_col_loss: "Loss on a {usd} sale",
    oc_title: "Exchange ZRO on other chains",
    oc_sub: "On {n} chains besides Ethereum. The signal does not count it.",
    oc_sub_in: "On {n} chains besides Ethereum. The signal counts how much it changes.",
    oc_chain: "Chain",
    oc_held: "On exchanges",
    oc_share: "Share of ZRO there",
    wm_oi_i_what: "The value of open ZRO futures on each exchange in USD and its change in 24\u00a0h. Each contract is counted once. The change of the total compares only exchanges read both now and 24\u00a0h ago.",
    wm_oi_i_src: "Public interfaces of the exchanges. Binance and Bybit block the region the tracker runs in, so their values come from CoinGecko.",
    wm_oi_i_note: "The card says which exchanges the signal read in this run. Open interest does not show who is buying or selling.",
    wm_fl_i_what: "How much ZRO was bought at the sellers' prices minus how much was sold at the buyers' prices, for each exchange over the last 24\u00a0h.",
    wm_fl_i_src: "Public trade lists of the exchanges; for OKX hourly sums of all its ZRO pairs.",
    wm_fl_i_note: "The card says which exchanges the signal read in this run. Exchanges without a complete public trade list are missing, and the total volume they are compared with is what exchanges report themselves.",
    dp_i_what: "Orders waiting on the exchanges at most 2\u00a0% below and above the current price, in USD. The fewer buy orders there are, the more a larger sale pushes the price down. The last column shows how much less than the current price a single sale brings on average on that exchange; a dash means the orders would not be enough for it.",
    dp_i_src: "Public order books of Binance (ZRO/USDT), OKX (ZRO/USDT) and Coinbase (ZRO/USD), read once in every run. The usual size is the median of the runs of the last 7\u00a0days on the same exchanges.",
    dp_i_note: "A snapshot of one moment. Traders can withdraw orders at any time, so the card does not predict the price. The signal does not use it. Other exchanges are not included.",
    bal_i_what: "An estimate of ZRO added to the market this month (vesting unlock, Zero staking issuance) and taken off it (Stargate buyback, ATLAS fee burn, interop fee burns), both bars on one scale, and the net change. A range counts at its midpoint.",
    bal_i_src: "Unlock: the unlock calendar. Staking issuance: 1\u00a0% a year target on an assumed 1\u00a0B base. Buyback: change of the LayerZero buyback wallet observed this month. ATLAS burn: the upper bound from the ATLAS card. Each row shows its basis.",
    bal_i_note: "An estimate, not an audited supply figure. Bought-back ZRO is held, not burned.",
    at_i_what: "Trading on ATLAS, LayerZero's exchange backend on Zero (live since 30\u00a0Nov 2026): volume over 30\u00a0days, 7\u00a0days and 24\u00a0h, current open interest, traders in the last 24\u00a0h and number of markets, and an upper bound for ZRO burned from fees.",
    at_i_src: "ATLAS public market API (atlas.getPlatformStats at api.atlas.layerzero.network); DefiLlama if the API fails.",
    at_i_note: "Burn upper bound = 30-day volume × 0.06\u00a0% base fee × 26–60\u00a0% burn share, at today's ZRO price. Fee discounts are ignored and the burn address is not published, so the real burn is lower or unknown. The weekly trend appears after 7\u00a0days of history.",
    ze_i_what: "Where the 1\u00a0billion ZRO sit: on Ethereum, on the Zero chain (the genesis allocation minus what the bridge reserve still holds) and on all other chains together; the change on Zero over 24\u00a0h, 7 and 30\u00a0days; and when the Zero stake lock ends.",
    ze_i_src: "Chain supplies from LayerZero's official OFT contract list, read through public RPCs; Zero from the reserve contract through LayerZero's public Zero RPC (chain 33002). Stake-lock date from the unlock calendar.",
    ze_i_note: "Issuance and burns on Zero are not included. The whale and exchange cards cover Ethereum; balances of Tier 1 and exchange addresses on Zero are under Details.",
    lz_i_what: "LayerZero network activity over 30\u00a0days (messages and transfer volume), Stargate revenue per day (30-day and 7-day averages and the last 24\u00a0h) with its trend, and fees apps paid for LayerZero messages over the last 24\u00a0h.",
    lz_i_src: "Messages and volume: LayerZero Scan API. Stargate revenue: DefiLlama (fees, stargate-v2). App fees: LayerZero V2 send events on Ethereum, Arbitrum, Base, Optimism, Polygon and Avalanche, read through public RPCs (Executor and DVN fees in USD). BNB Chain is not included: its public RPC without an API key returns logs for only about the last hour.",
    lz_i_note: "Activity is context for ZRO demand; it does not reach ZRO holders while the fee switch is off. App fees are incomplete when a chain fails.",
    mk_lev_i_what: "Open interest in ZRO perpetual futures: its 24\u00a0h change weighted by size (the dot, on a scale of ±20\u00a0%; a change of 20\u00a0% or more is highlighted), total open interest in USD, and the latest funding rate.",
    mk_lev_i_src: "OKX and Gate public futures APIs; venues whose data fail validation (currently Binance and Coinbase) are left out. Funding from the first venue with data, in the order Binance, Bybit, OKX.",
    mk_lev_i_note: "Not the whole market.",
    mk_cvd_i_what: "Spot buying minus selling on Binance ZRO/USDT over the last 24\u00a0h, in USD (taker buys minus taker sells), the buyers' and sellers' shares of traded volume, and the traded volume.",
    mk_cvd_i_src: "Binance public market data, 5-minute candles.",
    mk_cvd_i_note: "One exchange only. Taker flow shows who crossed the spread, not who ends up holding.",
    mk_reg_i_what: "A label for the current market state (for example spot selling, absorption or a leveraged rally) and, in the rings, how often past labels were followed by price moving the same way. The time under a ring is the median time until a later run read the price, because runs come every {h}\u00a0h. Cases without a clear move are not counted. The tick marks 50\u00a0%, a coin flip.",
    mk_reg_i_src: "Tracker rules on the 24\u00a0h price change, open interest, Binance spot flow over 2, 6 and 24\u00a0h, Gate liquidations and, for some labels, large-wallet flow and bid and ask depth. Hit rate from the tracker's evaluation log.",
    mk_reg_i_note: "A hit rate near or below 50\u00a0% means the label has no proven predictive value.",
    ev_i_what: "LayerZero and competitor news from the last 7\u00a0days (up to 10 items). The dot shows the recorded impact on ZRO (green positive, red negative, grey mixed or not rated); the tags show high impact and the area it concerns.",
    ev_i_src: "The tracker's intelligence register: curated records, each linked to its primary source and validated before publishing.",
    ev_i_upd: "When a record is added; the 7-day window moves every run.",
    ev_i_note: "Impact is an assessment of direction and size, not a price forecast.",
    d_mov_i_what: "Named wallets whose balance changed by 25,000 ZRO or more in the last 24\u00a0h, alerts the tracker raised on watchlist wallets, and addresses seen sending ZRO to exchanges.",
    d_mov_i_src: "Tracker watchlist, on-chain balances and the Ethereum transfer ledger (Etherscan).",
    d_t1_i_what: "Tier 1 entities whose balance is below their snapshot of {date}: the change and for how many runs it has held.",
    d_t1_i_src: "On-chain balances of Tier 1 addresses compared with the stored snapshot.",
    d_hold_i_what: "Tracked wallets grouped by type (institutions and custody, large private wallets, exchanges, market makers, treasuries) by share of the ZRO they hold, and ZRO supply per chain. The check confirms that all chains add up to 1\u00a0billion.",
    d_hold_i_src: "Wallet types from on-chain contract code; chain supplies from LayerZero's official OFT contract list, read through public RPCs, and the Zero reserve contract.",
    d_zero_i_what: "Native ZRO on Zero held by tracked Tier 1 and exchange addresses.",
    d_zero_i_src: "LayerZero's public Zero RPC; addresses from the tracker's watchlist, up to 500 per run.",
    d_ak_i_what: "Commits in the last 7\u00a0days to LayerZero-Labs/akita (the proving core of Zero) against its usual level, and days since the last commit.",
    d_ak_i_src: "GitHub API, fetched once a day.",
    // ── labels for codes in the digest (looked up with label(prefix, code)) ──
    sig_name_buy: "Buy",
    sig_name_strong_buy: "Strong buy",
    sig_name_sell: "Reduce",
    sig_name_strong_sell: "Strong reduce",
    sig_name_hold: "Hold",
    sig_name_buy_blocked: "Buy blocked",
    sig_name_review_required: "Review required",
    sig_name_confirmation_pending: "Awaiting confirmation",
    sig_name_signal_unavailable: "Unavailable",
    sig_short_buy: "buy",
    sig_short_strong_buy: "strong buy",
    sig_short_sell: "reduce",
    sig_short_strong_sell: "strong reduce",
    sig_short_hold: "hold",
    sig_short_buy_blocked: "blocked",
    sig_short_review_required: "review",
    sig_short_confirmation_pending: "awaiting",
    sig_short_signal_unavailable: "unavailable",
    reason_cex_overhang_unavailable: "the 24-hour exchange balance comparison is missing",
    reason_float_pressure_unavailable: "the float pressure estimate is missing",
    reason_previous_price_comparison_unavailable: "no price comparison with a run 3.5–24.5 h earlier",
    reason_primary_v2_not_published: "the digest has no decision signal",
    reason_primary_run_mismatch: "the signal does not belong to this run",
    reason_primary_policy_unsupported: "unknown decision policy version",
    reason_no_directional_candidate: "no directional market candidate",
    reason_decision_history_invalid: "the decision history is invalid",
    reason_decision_history_load_failed: "the decision history could not be loaded",
    reason_decision_history_write_failed: "the decision history could not be saved",
    reason_decision_evaluation_failed: "the decision evaluation failed",
    reason_tier1_negative_breach_requires_review: "unresolved Tier 1 outflows (automated review, phase 2)",
    reason_tier1_confirmed_cex_outflow: "Tier 1 outflow to exchanges and DEX in 7\u00a0days is above the limit",
    reason_tier1_flow_unavailable: "the Tier 1 outflow register is unavailable",
    reason_tier1_telemetry_or_persistence_incomplete: "incomplete Tier 1 data",
    reason_review_register_unavailable: "the review register is unavailable",
    reason_tier1_breach_count_unavailable: "the Tier 1 breach count is unavailable",
    reason_tier1_breach_details_require_review: "incomplete Tier 1 breach details",
    reason_crosschain_supply_or_persistence_incomplete: "incomplete cross-chain supply data",
    reason_supply_invariant_not_consistent: "cross-chain supply does not reconcile",
    reason_near_term_known_amount_unlock: "a known unlock within 3 days",
    reason_near_term_unlock_amount_unknown: "an unlock of unknown size within 3 days",
    reason_unlock_calendar_unavailable: "the unlock calendar is unavailable",
    reason_schedule_review_overdue: "review overdue",
    reason_schedule_unavailable: "schedule unavailable",
    blk_tier1_negative_breach_requires_review: "Tier 1 outflows",
    blk_tier1_confirmed_cex_outflow: "Tier 1 to exchanges",
    blk_tier1_flow_unavailable: "Tier 1 register",
    blk_tier1_telemetry_or_persistence_incomplete: "Tier 1 data",
    blk_near_term_unlock_amount_unknown: "unlock, size unknown",
    blk_unlock_calendar_unavailable: "unlock calendar",
    blk_supply_invariant_not_consistent: "supply check",
    miss_cex_overhang_unavailable: "24\u00a0h exchange comparison",
    miss_float_pressure_unavailable: "float pressure",
    miss_previous_price_comparison_unavailable: "earlier price",
    regime_long_flush: "Long flush",
    regime_short_squeeze: "Short squeeze",
    regime_leveraged_sell_off: "Leveraged sell-off",
    regime_leveraged_rally: "Leveraged rally",
    regime_early_recovery: "Early recovery",
    regime_absorption: "Selling-pressure absorption",
    regime_spot_selling: "Aggressive spot selling",
    regime_spot_accumulation: "Spot accumulation",
    regime_thin_liquidity_drop: "Thin-liquidity drop",
    regime_leverage_build_during_weakness: "Leverage build during weakness",
    regime_leverage_build_during_strength: "Leverage build during strength",
    regime_balanced_or_indeterminate: "Balanced / indeterminate",
    bucket_eoa_whale: "Large private wallets",
    bucket_institutions: "Institutions (custody, multisig)",
    bucket_cex: "Exchanges",
    bucket_protocol_treasury: "Protocol and treasury",
    bucket_market_maker: "Market makers",
    bucket_other_contract: "Other contracts",
    zgroup_cex: "Exchanges",
    zgroup_tier1_bitgo: "Tier 1, BitGo custody",
    zgroup_tier1_cluster: "Tier 1, other wallets",
    zgroup_bridge_beneficiary: "Receivers of confirmed bridge transfers",
    balitem_unlock: "Unlock",
    balitem_staking_issuance: "Zero staking issuance",
    balitem_stargate_buyback: "Stargate buyback (not burned)",
    balitem_atlas_burn: "Burn from ATLAS fees",
    balitem_interop_burn: "Interop Zone fee burn",
    area_value: "ZRO value",
    area_competition: "Competition",
    area_zero: "Zero",
    area_security: "Security",
    area_adoption: "Adoption",
    area_product: "Product",
    blk_unlock_when: "unlock {when}",
    unit_h: "{n}\u00a0h",
    unit_pp: "{v}\u00a0pp",
    per_24h: "24\u00a0h",
    per_7d: "7\u00a0d",
    per_30d: "30\u00a0d",
    rk_title: "Sell risk: what it consists of",
    rk_parts: "Points by input in the last run",
    rk_course: "Course of the sell risk over {d} days",
    rk_line: "Line: from {n} the signal says reduce",
    rk_chart: "Sell risk over {d} days: lowest {low}, highest {high}, now {now}",
    rk_price: "Price fall",
    rk_spot: "Spot selling",
    rk_holders: "Whales and exchanges",
    rk_leverage: "Leverage",
    rk_supply: "New supply",
    rk_tier1: "Tier 1 outflows",
    rk_range: "A range means that the tracker does not know the exact value of an input.",
    rk_i_what: "The inputs that add points to the sell risk of the decision signal, each with its maximum, and how the total developed. The band is the range between the lowest and the highest possible value.",
    rk_i_src: "The tracker's decision module and its history of decisions.",
    rk_i_note: "The points show what the signal reacts to, not a probability that the price will fall. The total is capped at 100. The rules of the signal changed during the period, so older values are not fully comparable.",
    un_left: "Still to be unlocked",
    un_left_v: "{zro} · {pct} of circulating",
    un_parts: "Who gets each monthly tranche",
    unp_strategic_partners: "Strategic partners",
    unp_core_contributors: "Core contributors",
    unp_layerzero_foundation: "Foundation",
    xc_title: "Exchange balances · 24 h change",
    xc_sub: "More ZRO on an exchange means it can be sold there, not that it was sold.",
    xc_other: "Other exchanges",
    mv_title: "Largest wallet moves · 24 h",
    mv_sub: "Wallets that do not belong to exchanges.",
    mv_to_cex: "to exchanges",
    mv_from_cex: "from exchanges",
    mv_mixed: "several directions",
    mv_unknown: "direction unknown",
    mv_probably: "Probably {name}",
    mv_unnamed: "Owner unknown",
    mv_none: "No wallet moved 25,000 ZRO or more.",
    mv_i_what: "The wallets outside exchanges whose balance changed most in the last 24 h, and where the ZRO went or came from.",
    mv_i_src: "Balances and transfers on Ethereum; names from public labels and from the tracker's own wallet review.",
    mv_i_note: "A transfer to an exchange is not proof of a sale. A market maker such as Wintermute moves ZRO for its clients too.",
    ho_title: "Who holds ZRO on Ethereum",
    ho_layerzero: "LayerZero",
    ho_strategic_partner: "Strategic partners",
    ho_contributor_or_grant: "Contributors and early grants",
    ho_layerzero_fund_recipient: "Recipients from LayerZero funds",
    ho_coinbase_prime_client: "Coinbase Prime clients",
    ho_buyers: "Buyers through exchanges and DEX",
    ho_ftx_alameda: "Probably FTX/Alameda",
    ho_exchanges: "Exchanges",
    ho_other_known: "Market makers, custody, unclear",
    ho_rest: "Everyone else",
    ho_sub: "Identified wallets: {n}. The groups say where the ZRO came from, the owners are mostly not known.",
    ho_grow: "A group also grows when the tracker identifies more wallets, so growth does not prove buying.",
    ho_vest: "Recipients of monthly unlocks",
    ho_vest_line: "{n} known wallets receive {zro} a month.",
    ho_vest_wait: "Have not sent on the latest monthly share: {n} (together {zro}).",
    ho_vest_ring: "{pct} of the wallets have sent on the latest monthly share",
    ho_vest_cap: "sent it on",
    ho_i_what: "All ZRO on Ethereum split by who holds it: exchanges, identified large wallets by origin, and the rest. On the right, the wallets that receive monthly unlocks and whether they sent on the latest share.",
    ho_i_src: "Balances on Ethereum; groups from the tracker's reviewed list of large wallets, checked every week.",
    ho_i_note: "An origin is not an owner. ZRO on Zero and other chains is not included. A share that was sent on is not a proven sale.",
    lz_vs: "Last 24 h against the 30-day average",
    lz_vs_msg: "Messages",
    lz_vs_vol: "Volume",
    pay_title: "Who pays for LayerZero messages · 7 d",
    pay_sub: "fees in total · chains: {n}",
    pay_other: "Others",
    pay_partial: "incomplete",
    pay_partial_note: "Loaded {k} of {n} parts of the period. The total is therefore a lower bound and the shares are approximate.",
    pay_i_what: "The applications that paid the most for LayerZero messages in the last 7 days and their share of all fees read.",
    pay_i_src: "LayerZero V2 send events on Ethereum, Arbitrum, Base, Optimism, Polygon and Avalanche, read through public RPC.",
    pay_i_note: "The fees go to the operators that deliver the messages, not to ZRO holders. BNB Chain is not included.",
    wm_funding: "Funding rate",
    wm_window: "Net in {h}",
    mc_title: "Market context",
    mc_badge: "estimate",
    mc_head: "in {h} · specific to ZRO: {pp}",
    mc_tile: "specific to ZRO {pp} (estimate)",
    mc_usual: "That part is {x} times its usual size for this period.",
    mc_btc: "Matches BTC",
    mc_nq: "Added by Nasdaq 100",
    mc_own: "Specific to ZRO",
    mc_period: "Period",
    mc_changes: "Price change over the same period",
    mc_parts: "Estimated parts of the ZRO change in percentage points",
    mc_beta: "Beta BTC / Nasdaq",
    mc_closed: "market closed",
    mc_missing: "missing",
    mc_shut: "Nasdaq 100 futures do not trade right now ({why}). Last price: {date}.",
    mc_why_weekend: "weekend",
    mc_why_holiday: "holiday",
    mc_why_daily_break: "daily break",
    mc_perp: "In this run the Nasdaq 100 price comes from a perpetual contract on Hyperliquid, because the futures could not be read.",
    mc_note: "Estimate from hourly moves in the 28 days before each period. It does not prove a cause. All periods end at {date}.",
    mc_events: "Events with an exact time",
    mc_ev_after: "After the start of the {h} move, so it did not start it.",
    mc_ev_before: "Before the start of the {h} move. That alone does not prove a cause.",
    mc_ev_unclear: "It is unclear whether it came before or after the start of the {h} move.",
    mc_ev_none: "No event with an exact time in the last 30 days.",
    mc_ev_unread: "Not all event sources could be read in this run.",
    mc_i_what: "How ZRO, BTC and Nasdaq 100 futures moved over the same periods, and how much of the ZRO move matches BTC, how much the Nasdaq 100 adds and what is left for ZRO alone. The three parts add up to the ZRO change. Beta says by how many percent ZRO usually moved when the other price moved by 1%. R² says what share of the ZRO moves the calculation explains.",
    mc_i_src: "ZRO and BTC from Binance, Nasdaq 100 futures from Yahoo Finance, which is not an official interface. Releases of the Federal Reserve and the US statistics office come from their own feeds; geopolitical events are added by hand.",
    mc_i_note: "The signal does not use this card. The part specific to ZRO also contains moves shared by all smaller coins. An event that nobody added is missing from the list.",
  };

  const SIGNAL_TONE = { BUY: "good", STRONG_BUY: "good", SELL: "bad", STRONG_SELL: "bad", HOLD: "neutral", BUY_BLOCKED: "warn",
    REVIEW_REQUIRED: "warn", CONFIRMATION_PENDING: "neutral", SIGNAL_UNAVAILABLE: "muted" };
  // Event register types (ZRO_monitoring intelligence/README.md) and their area label key (area_*), in display priority order.
  const EVENT_AREAS = [["VALUE_CAPTURE", "value"], ["TOKENOMICS", "value"], ["COMPETITOR_WIN", "competition"],
    ["COMPETITOR_LOSS", "competition"], ["MIGRATION_OUT", "competition"], ["CUSTOMER_LOSS", "competition"],
    ["ZERO_LAUNCH_EVIDENCE", "zero"], ["SECURITY_NEGATIVE", "security"], ["SECURITY_POSITIVE", "security"],
    ["CUSTOMER_WIN", "adoption"], ["PARTNERSHIP", "adoption"], ["PRODUCT_DEPRECATION", "product"]];
  // Chain names are proper nouns and stay as they are in every language.
  const CHAINS = { ethereum: "Ethereum", zero_native: "Zero", arbitrum: "Arbitrum", bsc: "BNB Chain", base: "Base", optimism: "Optimism",
    polygon: "Polygon", avalanche: "Avalanche", solana: "Solana" };

  // ── helpers ───────────────────────────────────────────────────────────────
  let LANG = "en";
  let DICT = {};
  const isNum = (v) => typeof v === "number" && Number.isFinite(v);
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const arr = (v) => (Array.isArray(v) ? v : []);
  const esc = (v) => String(v == null ? "—" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const locale = () => (LANGUAGES.find((l) => l.code === LANG) || LANGUAGES[0]).locale;
  function t(key, vars) {
    let s = Object.prototype.hasOwnProperty.call(DICT, key) ? DICT[key] : STRINGS[key];
    if (s == null) s = key;
    if (!vars) return String(s);
    return String(s).replace(/\{(\w+)\}/g, (m, k) => (!Object.prototype.hasOwnProperty.call(vars, k) ? m : vars[k] == null ? "—" : String(vars[k])));
  }
  const humanCode = (code) => String(code || "—").toLowerCase().replace(/_/g, " ");
  // Translated label for a digest code, or null when the code has no label.
  const label = (prefix, code) => {
    const k = prefix + String(code == null ? "" : code).toLowerCase();
    return Object.prototype.hasOwnProperty.call(STRINGS, k) ? t(k) : null;
  };
  // Inputs the decision could not read in a run, by the names their cards use.
  const GAP_NAMES = { OI: "cov_oi", FUNDING: "wm_funding", ROLLING_WHALE_FLOW: "rk_holders", ROLLING_BREADTH: "rk_holders" };
  const gapName = (code) => {
    const input = String(code || "").replace(/_UNAVAILABLE$/, ""), hours = /^CVD_(\d+)H$/.exec(input);
    return input === code ? "" : hours ? t("cov_cvd") + " · " + t("unit_h", { n: hours[1] }) : GAP_NAMES[input] ? t(GAP_NAMES[input]) : "";
  };
  const reason = (code) => label("reason_", code) || gapName(code) || humanCode(code);
  const sigShort = (code) => label("sig_short_", code) || humanCode(code);
  const sentence = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const signalLabel = (s) => label("sig_name_", s) || humanCode(s);
  const safeUrl = (u) => (typeof u === "string" && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : null);

  function fmtNum(v, digits) {
    if (!isNum(v)) return "—";
    const d = digits == null ? 0 : digits;
    return new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  }
  function compact(v, signed) {
    if (!isNum(v)) return "—";
    const body = Math.abs(v) < 1000
      ? new Intl.NumberFormat(locale(), { maximumFractionDigits: Math.abs(v) >= 100 || v === 0 ? 0 : 2 }).format(Math.abs(v))
      : new Intl.NumberFormat(locale(), { notation: "compact", maximumSignificantDigits: Math.abs(v) >= 1e7 ? 4 : 3 }).format(Math.abs(v));
    return (v < 0 ? "−" : signed && v > 0 ? "+" : "") + body;
  }
  const fmtZro = (v, signed) => (isNum(v) ? compact(v, signed) + "\u00a0ZRO" : "—");
  // USD in the viewer's language: symbol position and spacing from Intl, "$" as the symbol.
  function fmtUsd(v, signed) {
    if (!isNum(v)) return "—";
    const a = Math.abs(v);
    const o = a < 1000 ? { maximumFractionDigits: a >= 100 || v === 0 ? 0 : 2 } : { notation: "compact", maximumSignificantDigits: a >= 1e7 ? 4 : 3 };
    const body = new Intl.NumberFormat(locale(), { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", ...o }).format(a);
    return (v < 0 ? "−" : signed && v > 0 ? "+" : "") + body;
  }
  const fmtPrice = (v) => (isNum(v) ? new Intl.NumberFormat(locale(), { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(v) : "—");
  // Percent in the viewer's language (for example "5.0%", "5,0 %", "%5,0").
  function fmtPct(v, digits, signed) {
    if (!isNum(v)) return "—";
    const d = digits == null ? 1 : digits;
    const body = new Intl.NumberFormat(locale(), { style: "percent", minimumFractionDigits: d, maximumFractionDigits: d }).format(Math.abs(v) / 100);
    return (v < 0 ? "−" : signed && v > 0 ? "+" : "") + body;
  }
  const fmtPp = (v, digits) => (isNum(v) ? t("unit_pp", { v: (v < 0 ? "−" : v > 0 ? "+" : "") + fmtNum(Math.abs(v), digits == null ? 2 : digits) }) : "—");
  const fmtHours = (v, digits) => (isNum(v) ? t("unit_h", { n: fmtNum(v, digits == null ? 1 : digits) }) : "—");
  function utcMs(value) {
    if (typeof value !== "string") return null;
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  // A timestamp in the viewer's own time zone, with the zone named.
  function fmtStamp(iso) {
    const ms = utcMs(iso);
    if (ms == null) return "—";
    return new Intl.DateTimeFormat(locale(), { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(ms));
  }
  // A calendar date (no time of day) is shown as the UTC date it names.
  function fmtDay(value, withYear) {
    if (typeof value !== "string" || !value) return "—";
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!m) return esc(value);
    const date = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
    const o = withYear === false ? { month: "short", day: "numeric", timeZone: "UTC" } : { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" };
    return new Intl.DateTimeFormat(locale(), o).format(date);
  }
  function fmtMonth(value) {
    const m = /^(\d{4})-(\d{2})/.exec(String(value || ""));
    if (!m) return "—";
    return new Intl.DateTimeFormat(locale(), { year: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(+m[1], +m[2] - 1, 15)));
  }
  // The tracker writes zone-less "YYYY-MM-DD HH:MM:SS" strings in Europe/Bratislava time for a few legacy fields.
  const localDate = (value) => fmtDay(String(value || "").slice(0, 10));
  const toneOf = (v, invert) => (!isNum(v) || v === 0 ? "" : (v > 0) !== !!invert ? "good" : "bad");

  // ── builders ──────────────────────────────────────────────────────────────
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const chip = (text, tone, title) => '<span class="chip ' + (tone || "") + '"' + (title ? ' title="' + esc(title) + '"' : "") + ">" + esc(text) + "</span>";
  const pill = (text, tone) => '<span class="pill ' + (tone || "") + '">' + esc(text) + "</span>";
  // Label on the left, value (already escaped HTML) on the right.
  const kv = (k, v, tone) => '<div class="kv"><span class="k">' + esc(k) + '</span><span class="v ' + (tone || "") + '">' + v + "</span></div>";
  const sw = (tone) => '<i class="sw ' + (tone || "grey") + '" aria-hidden="true"></i>';
  const legend = (items) => '<div class="legend">' + items.map(([tone, text, title]) => "<span" + (title ? ' title="' + esc(title) + '"' : "") + ">" + sw(tone) + esc(text) + "</span>").join("") + "</div>";
  const sr = (text) => '<span class="sr">' + esc(text) + "</span>";
  // "i" box: a native disclosure, so it works by click, tap and keyboard without script.
  const has = (key) => Object.prototype.hasOwnProperty.call(STRINGS, key);
  function info(key, title, vars) {
    if (!has(key + "_i_what")) return "";
    // h = hours between runs; span12 = days covered by the last 12 runs at that schedule.
    const v = Object.assign(intervalVars(), vars || {});
    const line = (label, text) => (text ? "<p><b>" + esc(t(label)) + "</b> " + esc(text) + "</p>" : "");
    return '<details class="info"><summary aria-label="' + esc(t("info_label", { title })) + '" title="' + esc(t("info_label", { title })) + '"><span aria-hidden="true">i</span></summary>'
      + '<div class="info-pop" role="note">' + line("info_what", t(key + "_i_what", v)) + line("info_src", t(key + "_i_src", v))
      + line("info_upd", has(key + "_i_upd") ? t(key + "_i_upd", v) : t("info_upd_run", v))
      + line("info_note", has(key + "_i_note") ? t(key + "_i_note", v) : "") + "</div></details>";
  }
  function card(title, body, opts) {
    const o = opts || {};
    const tools = (o.badge ? chip(o.badge[0], o.badge[1]) : "") + (o.info ? info(o.info, title) : "");
    return '<article class="card ' + (o.cls || "") + '"' + (o.key ? ' data-card="' + o.key + '"' : "") + ">"
      + '<header class="card-h"><h3>' + esc(title) + "</h3>" + (tools ? '<div class="card-tools">' + tools + "</div>" : "") + "</header>"
      + body + "</article>";
  }
  // Caption above a value (already escaped HTML), for two or more values side by side.
  // A published block without a value says so: nothing may look complete because it is absent.
  const unread = (title, part) => card(title, '<p class="muted">' + esc(t("cov_not_checked")) + "</p>", part);
  const fact = (k, v, tone) => '<div class="fact"><div class="cap">' + esc(k) + '</div><div class="fact-v ' + (tone || "") + '">' + v + "</div></div>";
  const tileHead = (title, key) => '<div class="tile-h"><div class="tile-k">' + esc(title) + "</div>" + info(key, title) + "</div>";
  function table(head, rows, opts) {
    const o = opts || {};
    return '<div class="tbl-wrap"><table class="tbl' + (o.cls ? " " + o.cls : "") + '"><thead><tr>'
      + head.map((h, i) => "<th" + (o.num && o.num.includes(i) ? ' class="num"' : "") + ">" + esc(h) + "</th>").join("")
      + "</tr></thead><tbody>" + rows.join("") + "</tbody></table></div>";
  }
  const td = (html, cls) => "<td" + (cls ? ' class="' + cls + '"' : "") + ">" + html + "</td>";

  // ── charts: inline SVG and CSS bars, no libraries ─────────────────────────
  const CIRC = 2 * Math.PI * 42;
  // A ring showing one share (0–100). `tick` marks 50 % (a coin flip) at the bottom of the ring.
  function ring(pct, tone, text, label, cls) {
    const p = clamp(isNum(pct) ? pct : 0, 0, 100);
    const tick = (" " + (cls || "") + " ").includes(" tick ") ? '<line class="ring-tick" x1="50" y1="82" x2="50" y2="100"/>' : "";
    return '<svg class="ring ' + (cls || "") + '" viewBox="0 0 100 100" role="img" aria-label="' + esc(label) + '">'
      + '<circle class="ring-t" cx="50" cy="50" r="42"/>'
      + (p > 0 ? '<circle class="ring-v ' + tone + '" cx="50" cy="50" r="42" stroke-dasharray="' + (CIRC * p / 100).toFixed(2) + " " + CIRC.toFixed(2) + '" transform="rotate(-90 50 50)"/>' : "")
      + tick + '<text x="50" y="50" dy="0.36em" text-anchor="middle">' + esc(text) + "</text></svg>";
  }
  // A ring split into parts (values in any unit).
  function donut(segs, center, sub, label) {
    const parts = segs.filter((x) => isNum(x.v) && x.v > 0);
    const total = parts.reduce((s, x) => s + x.v, 0);
    if (!(total > 0)) return "";
    let off = 0, arcs = "";
    for (const x of parts) {
      const len = CIRC * x.v / total;
      arcs += '<circle class="ring-v ' + x.tone + '" cx="50" cy="50" r="42" stroke-dasharray="' + Math.max(len - 1.2, 0.8).toFixed(2) + " " + CIRC.toFixed(2)
        + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 50 50)"/>';
      off += len;
    }
    return '<svg class="ring donut" viewBox="0 0 100 100" role="img" aria-label="' + esc(label) + '"><circle class="ring-t" cx="50" cy="50" r="42"/>' + arcs
      + '<text class="d-main" x="50" y="49" text-anchor="middle">' + esc(center) + '</text><text class="d-sub" x="50" y="63" text-anchor="middle">' + esc(sub) + "</text></svg>";
  }
  // One bar split into parts, in proportion.
  function stackBar(segs, label, cls) {
    const parts = segs.filter((x) => isNum(x.v) && x.v > 0);
    const total = parts.reduce((s, x) => s + x.v, 0);
    if (!(total > 0)) return "";
    return '<div class="stack ' + (cls || "") + '" role="img" aria-label="' + esc(label) + '">'
      + parts.map((x) => '<i class="' + x.tone + '" style="flex:' + (x.v / total * 100).toFixed(3) + ' 1 0"></i>').join("") + "</div>";
  }
  // Rows of label, bar and value; bars are scaled to the largest value. Values are in the text.
  function hbars(rows, tone) {
    const max = Math.max(0, ...rows.map((r) => (isNum(r[1]) ? r[1] : 0)));
    return '<div class="hbars">' + rows.map(([k, v, text]) => '<div class="hbar"><span class="k">' + esc(k) + '</span><span class="track" aria-hidden="true"><i class="' + tone + '" style="width:'
      + (isNum(v) && max > 0 ? clamp(v / max * 100, 0, 100) : 0).toFixed(1) + '%"></i></span><span class="v">' + esc(text) + "</span></div>").join("") + "</div>";
  }
  // A 0–100 track with the published score or score interval and the policy threshold.
  function scoreBar(label, s, threshold, thresholdText, tone) {
    const lo = isNum(s.score) ? s.score : s.lower, hi = isNum(s.score) ? s.score : s.upper;
    const value = isNum(s.score) ? fmtNum(s.score, 1) : isNum(lo) && isNum(hi) ? fmtNum(lo, 1) + "–" + fmtNum(hi, 1) : "—";
    const fill = isNum(lo) && isNum(hi)
      ? '<i style="left:' + clamp(lo, 0, 100).toFixed(1) + "%;width:" + Math.max(1.2, clamp(hi, 0, 100) - clamp(lo, 0, 100)).toFixed(1) + '%"></i>' : "";
    return '<div class="score"><div class="score-h"><span class="k">' + esc(label) + '</span><span class="v">' + esc(value) + ' <span class="muted">· ' + esc(thresholdText) + "</span></span></div>"
      + '<div class="score-t ' + (tone || "") + '" aria-hidden="true">' + fill + '<b style="left:' + threshold + '%"></b></div></div>';
  }
  // Position of a value on a symmetric scale from −limit to +limit; values beyond sit at the end.
  function gauge(v, limit, label) {
    const pos = 50 + clamp(v / limit, -1, 1) * 50;
    return '<div class="gauge" role="img" aria-label="' + esc(label) + '"><span class="g-track"></span><span class="g-zero"></span><span class="g-dot' + (Math.abs(v) >= limit ? " warn" : "")
      + '" style="left:' + pos.toFixed(1) + '%"></span></div><div class="axis"><span>' + esc(t("mk_extreme", { pct: fmtPct(-limit, 0) })) + "</span><span>0</span><span>"
      + esc(t("mk_extreme", { pct: fmtPct(limit, 0, true) })) + "</span></div>";
  }
  // Net flow around zero: a solid bar for evidence-backed flow and a hatched band for unexplained flow.
  function diverging(backed, band, label) {
    const s = Math.max(Math.abs(isNum(backed) ? backed : 0), Math.abs(isNum(band) ? band : 0));
    const seg = (v, cls) => {
      if (!isNum(v) || v === 0 || !(s > 0)) return "";
      const w = Math.abs(v) / s * 50;
      return '<span class="' + cls + '" style="left:' + (v < 0 ? 50 - w : 50).toFixed(1) + "%;width:" + Math.max(w, 0.8).toFixed(1) + '%"></span>';
    };
    return '<div class="dv" role="img" aria-label="' + esc(label) + '"><span class="dv-axis"></span>' + seg(band, "dv-band") + seg(backed, "dv-bar " + (backed > 0 ? "good" : "bad"))
      + '<span class="dv-zero"></span></div><div class="axis"><span>' + (s > 0 ? esc(compact(-s)) : "") + "</span><span>0</span><span>" + (s > 0 ? esc(compact(s, true)) : "") + "</span></div>";
  }

  // ── freshness ─────────────────────────────────────────────────────────────
  function freshness(iso, nowMs) {
    const ms = utcMs(iso);
    if (ms == null) return { tone: "warn", label: t("run_time_unknown"), ageH: null };
    const ageH = ((nowMs == null ? Date.now() : nowMs) - ms) / 36e5;
    if (ageH < -0.1) return { tone: "warn", label: t("run_time_future"), ageH };
    const age = fmtHours(Math.max(ageH, 0), 1);
    if (runIntervalH == null) return { tone: "warn", label: t("schedule_unknown", { age }), ageH };
    if (ageH > delayedMaxAgeH()) return { tone: "bad", label: t("stale", { age }), ageH };
    if (ageH > freshMaxAgeH()) return { tone: "warn", label: t("delayed", { age }), ageH };
    return { tone: "good", label: t("fresh", { age }), ageH };
  }

  // ── status line ───────────────────────────────────────────────────────────
  function missingInputs(d) {
    const v = decisionApi ? decisionApi.view(d) : {};
    const gaps = v.missing ? [] : arr(v.data_gaps);
    return Array.from(new Set(gaps)).map(reason);
  }
  function header(d, nowMs) {
    const m = obj(d.meta), fr = freshness(m.run_time_iso_utc, nowMs);
    const missing = missingInputs(d);
    return chip(fr.label, fr.tone) + chip(t("run_at", { n: m.run_number == null ? "—" : m.run_number, time: fmtStamp(m.run_time_iso_utc) }), "")
      + (isNum(m.wallets_ok) && isNum(m.wallets_total) && m.wallets_ok < m.wallets_total ? chip(t("wallets", { ok: fmtNum(m.wallets_ok), total: fmtNum(m.wallets_total) }), "warn") : "")
      + (missing.length ? chip(t(missing.length === 1 ? "missing_one" : "missing_many", { n: fmtNum(missing.length) }), "warn", t("missing_inputs", { list: missing.join(", ") })) : "");
  }

  // ── needs attention: only items where someone has to act ──────────────────
  function attentionItems(d, nowMs) {
    const items = [];
    const push = (tone, text) => items.push({ tone, text });
    const fr = freshness(obj(d.meta).run_time_iso_utc, nowMs);
    if (fr.tone !== "good") push(fr.tone, t("att_stale", { age: fmtHours(fr.ageH, 1) }));
    const xs = obj(d.cross_chain_supply);
    if (xs.supply_invariant_status && xs.supply_invariant_status !== "consistent") push("bad", t("att_supply", { status: humanCode(xs.supply_invariant_status) }));
    const u = obj(d.unlock_calendar);
    if (u.status === "schedule_unavailable" || u.review_status === "overdue") push("warn", t("att_unlock_calendar", { reason: reason(u.reason || "schedule_unavailable") }));
    const v = decisionApi ? decisionApi.view(d) : { missing: true, reason: "PRIMARY_V2_NOT_PUBLISHED" };
    if (v.missing && v.reason !== "PRIMARY_V2_NOT_PUBLISHED") push("warn", t("att_signal_missing", { reason: reason(v.reason) }));
    const hist = arr(obj(d.decision_support).data_gaps).find((g) => /^DECISION_(HISTORY|EVALUATION)/.test(g));
    if (hist) push("warn", t("att_history", { reason: reason(hist) }));
    const lastMoveNews = (holder, prefix, more) => {
      const move = obj(arr(holder.movements)[0]), stepMs = utcMs(move.last_iso_utc);
      if (!isNum(move.zro) || stepMs == null || (nowMs == null ? Date.now() : nowMs) - stepMs > EW_NEWS_H * 36e5) return;
      const vars = { zro: fmtZro(move.zro), date: fmtStamp(move.main_iso_utc), ...more };
      if (move.level === "test") push("warn", t(prefix + "_test", vars));
      else push("bad", t(prefix + "_moved", { ...vars, arrived: fmtZro(move.exchange_zro) }));
    };
    const ew = obj(d.estate_wallets), ww = obj(d.watched_wallets);
    if (ew.missing) push("warn", t("ew_gap"));
    else if (ww.missing) push("warn", t("ww_gap"));       // both are read from the same transfers, so one line is enough
    lastMoveNews(ew, "att_ew", {});
    arr(ww.holders).map(obj).forEach((h) => lastMoveNews(h, "att_ww", { wallet: short(obj(arr(h.wallets)[0]).address) }));
    const cov = arr(obj(d.input_coverage).warnings).map(obj), some = (code) => cov.filter((w) => w.code === code);
    const fresh = some("NEW_LARGE_HOLDER"), jump = some("CIRCULATING_SUPPLY_JUMP")[0];
    if (fresh.length) push("warn", t("att_cov_holder", { n: fmtNum(fresh.length), zro: fmtZro(fresh.reduce((s, w) => s + (isNum(w.zro) ? w.zro : 0), 0)) }));
    if (jump) push("warn", t("att_cov_supply", { pct: fmtPct(Math.abs(jump.change_pct), 1), date: fmtDay(jump.at_iso_utc), from: compact(jump.from_zro), to: fmtZro(jump.to_zro) }));
    const unchecked = some("INPUT_CHECK_UNAVAILABLE").map((w) => covName(w.input)), outdated = some("REFERENCE_OUTDATED").map((w) => covName(COV_REFERENCE[w.reference] || w.reference));
    if (unchecked.length) push("warn", t("att_cov_input", { list: unchecked.join(", ") }));
    if (outdated.length) push("warn", t("att_cov_ref", { list: outdated.join(", ") }));
    some("LARGE_TRANSFER_TO_UNTRACKED").slice(0, 3).forEach((w) => push("warn", t("att_cov_transfer", { zro: fmtZro(w.zro), from: covSender(w), to: short(w.address) })));
    some("SPLIT_TRANSFER_TO_UNTRACKED").forEach((w) => push("warn", t("att_cov_split", { zro: fmtZro(w.zro), n: fmtNum(w.recipients), h: covHours(d) })));
    const gone = some("SOURCE_MISSING").map((w) => w.source), still = some("CONSTANT_INPUT").map((w) => covInput(w.input));
    if (gone.length) push("warn", t("att_cov_source", { list: venueList(gone) }));
    if (still.length) push("warn", t("att_cov_constant", { list: still.join(", ") }));
    if (some("INPUT_COVERAGE_UNAVAILABLE").length) push("warn", t("att_cov_none"));
    return items;
  }
  function attention(d, nowMs) {
    const items = attentionItems(d, nowMs);
    if (!items.length) return "";
    return '<ul class="attention">' + items.map((i) => '<li class="' + i.tone + '">' + esc(i.text) + "</li>").join("") + "</ul>";
  }

  // ── now ───────────────────────────────────────────────────────────────────
  const LOCK = '<svg class="lock" viewBox="0 0 11 12" aria-hidden="true"><rect x="1" y="5" width="9" height="6.5" rx="1.5"/><path d="M3 5V3.5a2.5 2.5 0 0 1 5 0V5"/></svg>';
  const SIGNAL_SWATCH = { BUY: "good", STRONG_BUY: "good", SELL: "ink", STRONG_SELL: "ink", HOLD: "blue", BUY_BLOCKED: "bad",
    REVIEW_REQUIRED: "warn", CONFIRMATION_PENDING: "accent", SIGNAL_UNAVAILABLE: "grey" };
  function unlockWhen(u) {
    if (!isNum(u.hours_to)) return "";
    return u.hours_to >= 0 ? t("un_in_h", { n: fmtNum(u.hours_to, 0) }) : t("un_ago_h", { n: fmtNum(-u.hours_to, 0) });
  }
  function blockerChip(code, d) {
    const full = code === "NEAR_TERM_KNOWN_AMOUNT_UNLOCK" && isNum(obj(d.unlock_calendar).hours_to) ? t("blk_unlock_when", { when: unlockWhen(obj(d.unlock_calendar)) }) : reason(code);
    const short = code === "NEAR_TERM_KNOWN_AMOUNT_UNLOCK" ? full : label("blk_", code) || full;
    return '<span class="chip bad lockchip" title="' + esc(full) + '">' + LOCK + esc(short) + "</span>";
  }
  function historyStrip(d) {
    const h = obj(d.signal_history), counts = obj(h.counts);
    const keys = Object.keys(counts).filter((k) => isNum(counts[k]) && counts[k] > 0).sort((a, b) => counts[b] - counts[a]);
    if (h.status !== "active" || !keys.length) return '<p class="note">' + esc(t("sig_history_none")) + "</p>";
    const days = isNum(h.window_days) ? h.window_days : 30;
    const runs = keys.reduce((s, k) => s + counts[k], 0);
    const name = sigShort;
    return '<div class="strip"><div class="cap">' + esc(t("sig_strip", { d: fmtNum(days), n: fmtNum(runs) })) + "</div>"
      + stackBar(keys.map((k) => ({ v: counts[k], tone: SIGNAL_SWATCH[k] || "grey" })), t("sig_history", { d: fmtNum(days), list: keys.map((k) => fmtNum(counts[k]) + " × " + name(k)).join(" · ") }), "thin")
      + legend(keys.map((k) => [SIGNAL_SWATCH[k] || "grey", name(k) + " " + fmtNum(counts[k])])) + "</div>";
  }
  function decisionTile(d) {
    const v = decisionApi ? decisionApi.view(d) : { signal: "SIGNAL_UNAVAILABLE", missing: true, reason: "PRIMARY_V2_NOT_PUBLISHED" };
    // Two published outcomes only say that buying is blocked. The headline then shows the confirmed
    // market direction, and the block has its own field, so neither hides the other.
    const head = !v.missing && (v.signal === "REVIEW_REQUIRED" || v.signal === "BUY_BLOCKED") && v.market_signal ? v.market_signal : v.signal;
    const tone = SIGNAL_TONE[head] || "muted";
    let pills = "", body = "", buying = "";
    if (v.missing) {
      body += '<p class="lead">' + esc(sentence(reason(v.reason)) + ".") + "</p>";
    } else {
      const gaps = arr(v.data_gaps), blockers = arr(obj(v.guardrails).buy_blockers);
      if (v.signal === "SIGNAL_UNAVAILABLE" && gaps.length) body += '<p class="lead">' + esc(sentence(gaps.map(reason).join("; ")) + ".") + "</p>";
      if (v.signal !== "SIGNAL_UNAVAILABLE") {
        if (head !== v.signal) pills += pill(t("sig_published_pill", { signal: sigShort(v.signal) }));
        if (v.raw_candidate_signal && v.raw_candidate_signal !== v.signal && v.raw_candidate_signal !== v.market_signal) pills += pill(t("sig_candidate_pill", { signal: sigShort(v.raw_candidate_signal) }));
        if (Array.isArray(obj(v.guardrails).buy_blockers)) buying = fact(t("sig_buying"), blockers.length ? LOCK + esc(t("sig_buying_blocked")) : esc(t("sig_buying_open")), blockers.length ? "bad" : "");
        const c = obj(v.action_confirmation);
        if (isNum(c.required_runs)) pills += pill(t("sig_confirm_pill", { streak: fmtNum(c.streak), required: fmtNum(c.required_runs) }));
      }
      const scores = obj(v.scores), trend = obj(scores.trend_readiness), dip = obj(scores.dip_readiness), risk = obj(scores.market_sell_risk);
      const top = (s) => (isNum(s.score) ? s.score : isNum(s.upper) ? s.upper : -1);
      const best = top(dip) > top(trend) ? ["dip", dip] : ["trend", trend];
      if (Object.keys(best[1]).length || Object.keys(risk).length) {
        body += '<div class="scores">' + scoreBar(t("sig_ready", { path: t("path_" + best[0]) }), best[1], BUY_THRESHOLD, t("sig_threshold", { n: BUY_THRESHOLD }), "ready")
          + scoreBar(t("sig_risk"), risk, SELL_THRESHOLD, t("sig_reduce_from", { n: SELL_THRESHOLD }), "risk") + "</div>";
      }
      let chips = "";
      if (blockers.length) chips += '<span class="chips-k">' + esc(t("sig_blocked_by")) + "</span>" + blockers.map((b) => blockerChip(b, d)).join("");
      if (gaps.length && v.signal !== "SIGNAL_UNAVAILABLE") chips += '<span class="chips-k">' + esc(t("sig_missing")) + "</span>" + gaps.map((g) => chip(label("miss_", g) || reason(g), "warn", reason(g))).join("");
      if (chips) body += '<div class="chips">' + chips + "</div>";
    }
    body += historyStrip(d);
    return '<article class="tile tone-' + tone + '" data-tile="decision">' + tileHead(t("sig_title"), "sig")
      + '<div class="facts">' + fact(t("sig_direction"), '<span class="tile-v">' + esc(signalLabel(head)) + "</span>") + buying + "</div>"
      + (pills ? '<div class="pills sig-pills">' + pills + "</div>" : "") + body + "</article>";
  }

  // ── test signal: vote of five indicators (ZRO_monitoring zro_indicator_vote_v1, report only) ──
  const VOTE_NAMES = { macd: "MACD 12/26/9", ema: "EMA 20/50", donchian: "Donchian 20", rsi: "RSI 14", cvd: "CVD 7" };
  const VOTE_RULES = ["three_of_five", "four_of_five"];
  // One column per day around a zero line: height and side follow buy votes minus sell votes.
  function voteStrip(series) {
    const buy = arr(series.buy), sell = arr(series.sell), n = Math.min(buy.length, sell.length);
    if (n < 2) return "";
    const net = buy.slice(-n).map((b, i) => b - sell.slice(-n)[i]);
    const bars = net.map((v, i) => { const h = Math.abs(v) * 4; return h ? '<rect class="' + (v > 0 ? "up" : "down") + '" x="' + (i + 0.12).toFixed(2) + '" y="' + (v > 0 ? 20 - h : 20) + '" width="0.76" height="' + h + '"/>' : ""; }).join("");
    return '<div class="strip"><div class="cap">' + esc(t("vote_strip", { d: fmtNum(n) })) + '</div><svg class="vote-strip" viewBox="0 0 ' + n + ' 40" preserveAspectRatio="none" role="img" aria-label="'
      + esc(t("vote_strip_label", { d: fmtNum(n), buy: fmtNum(net.filter((v) => v > 0).length), sell: fmtNum(net.filter((v) => v < 0).length) })) + '">' + bars
      + '<line x1="0" y1="20" x2="' + n + '" y2="20"/></svg></div>';
  }
  function voteOutcomes(ev, startedDay) {
    const test = obj(ev.since_test_start), year = obj(ev.last_365d);
    const cell = (x) => {
      if (!isNum(x.mean_pct) || !(x.n > 0)) return td("—", "num muted");
      const v = Math.round(x.mean_pct * 10) / 10 || 0; // rounded first, so that no "−0.0" appears
      return td(esc(fmtPct(v, 1, true)) + ' <span class="muted">(n\u00a0' + esc(fmtNum(x.n)) + ")</span>", "num " + toneOf(v));
    };
    const rows = (w, key) => (isNum(obj(w.all_days).n) && w.all_days.n > 0 ? VOTE_RULES.map((r, i) => {
      const by = obj(obj(obj(w.rules)[r]).by_signal);
      return "<tr>" + td(esc(t(key, { need: fmtNum(3 + i) }))) + ["BUY", "HOLD", "SELL"].map((s) => cell(obj(by[s]))).join("") + cell(w.all_days) + "</tr>";
    }) : []);
    const measured = rows(test, "vote_period_test"), all = measured.concat(rows(year, "vote_period_year"));
    const start = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(startedDay || ""));
    // A day closes at midnight UTC and its result needs the close seven days later.
    const first = start ? new Date(Date.UTC(+start[1], +start[2] - 1, +start[3] + 8)).toISOString() : "";
    return (all.length ? '<div class="strip"><div class="cap">' + esc(t("vote_after")) + "</div>"
      + table([""].concat(["BUY", "HOLD", "SELL"].map(sigShort), t("vote_all_days")), all, { num: [1, 2, 3, 4] }) + "</div>" : "")
      + (!measured.length && first ? '<p class="note">' + esc(t("vote_wait", { date: fmtDay(startedDay), first: fmtDay(first) })) + "</p>" : "");
  }
  function voteCard(d) {
    const v = obj(d.indicator_vote);
    if (!v.status) return "";
    const opts = { key: "vote", cls: "wide", info: "vote", badge: [t("vote_badge"), "warn"] };
    if (v.status !== "active") return card(t("vote_title"), '<p class="lead">' + esc(t("vote_unavailable")) + "</p>", opts);
    const tone = (s) => (s === "BUY" ? "good" : s === "SELL" ? "bad" : "");
    const facts = VOTE_RULES.map((key) => obj(obj(v.rules)[key])).filter((r) => r.signal).map((r) =>
      fact(t("vote_rule", { need: fmtNum(r.need) }), '<span class="vote-v ' + tone(r.signal) + '">' + esc(signalLabel(r.signal)) + '</span><span class="sub">'
        + esc(t("vote_since", { date: (r.since_day_is_lower_bound ? "≤\u00a0" : "") + fmtDay(r.since_day), n: fmtNum(r.days_in_signal), pct: fmtPct(r.change_since_start_pct, 1, true) })) + "</span>")).join("");
    const votes = arr(v.indicators).map((x) => chip((VOTE_NAMES[x.id] || humanCode(x.id)) + ": " + (x.vote === "NEUTRAL" ? t("vote_neutral") : sigShort(x.vote)), tone(x.vote))).join("");
    return card(t("vote_title"), '<div class="vote"><div><div class="facts">' + facts + '</div><div class="chips">' + votes + "</div>" + voteStrip(obj(v.series)) + "</div><div>"
      + voteOutcomes(obj(v.evaluation), v.test_started_day) + "</div></div>", opts);
  }

  // ── price forecast, the "Claude signal" (ZRO_monitoring zro_price_forecast_v1, test, report only) ──
  const FC_DAYS = [1, 7, 30], FC_TABLE_DAYS = 10;
  const fcAhead = (h) => t(h === 1 ? "per_24h" : "per_" + h + "d");
  const isoDay = (first, i) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(first || "")); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + i)).toISOString().slice(0, 10) : ""; };
  const dayIndex = (first, day) => Math.round((Date.parse(day) - Date.parse(first)) / 864e5);
  // Round steps of a price axis, about five between the lowest and the highest value.
  function axisTicks(lo, hi) {
    const raw = (hi - lo) / 5, unit = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 5, 10].map((k) => k * unit).find((v) => v >= raw) || raw, out = [];
    for (let i = Math.ceil(lo / step); i * step <= hi; i++) out.push(i * step);
    return { ticks: out, digits: step >= 1 ? 0 : Math.max(2, -Math.floor(Math.log10(step) + 1e-9)) };
  }
  // Scale of a daily price chart: n days side by side, prices of all series on one axis in USD.
  const PLOT_W = 1000, PLOT_H = 300;
  function priceScale(first, n, values) {
    const pad = (Math.max(...values) - Math.min(...values)) * 0.05 || 0.01, lo = Math.min(...values) - pad, hi = Math.max(...values) + pad;
    const px = (i) => i / (n - 1) * 100, py = (v) => (hi - v) / (hi - lo) * 100;
    const at = (i, v) => (px(i) * PLOT_W / 100).toFixed(1) + " " + (py(v) * PLOT_H / 100).toFixed(1);
    const axis = axisTicks(lo, hi), money = new Intl.NumberFormat(locale(), { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", minimumFractionDigits: axis.digits, maximumFractionDigits: axis.digits });
    const vline = (i, cls) => '<line class="' + cls + '" x1="' + (px(i) * PLOT_W / 100).toFixed(1) + '" x2="' + (px(i) * PLOT_W / 100).toFixed(1) + '" y1="0" y2="' + PLOT_H + '"/>';
    const step = PLOT_W / (n - 1), days = Array.from({ length: n }, (_, i) => i);
    return {
      px, py, at, vline,
      // Days without a value leave a gap in the line.
      path: (vs) => vs.map((v, i) => (isNum(v) ? (i && isNum(vs[i - 1]) ? "L" : "M") + at(i, v) : "")).join(" "),
      grid: axis.ticks.map((v) => '<line class="fc-grid" x1="0" x2="' + PLOT_W + '" y1="' + (py(v) * PLOT_H / 100).toFixed(1) + '" y2="' + (py(v) * PLOT_H / 100).toFixed(1) + '"/>').join(""),
      hits: (text) => days.map((i) => { const tip = text(i); return tip ? '<g class="fc-hit">' + vline(i, "fc-x") + '<rect x="' + ((i - 0.5) * step).toFixed(1) + '" y="0" width="' + step.toFixed(1) + '" height="' + PLOT_H + '"><title>' + esc(tip) + "</title></rect></g>" : ""; }).join(""),
      labels: axis.ticks.map((v) => '<span class="fc-y" aria-hidden="true" style="top:' + py(v).toFixed(1) + '%">' + esc(money.format(v)) + "</span>").join("")
        + days.filter((i) => isoDay(first, i).endsWith("-01") && px(i) > 3 && px(i) < 97).map((i) => '<span class="fc-m" aria-hidden="true" style="left:' + px(i).toFixed(1) + '%">' + esc(fmtDay(isoDay(first, i), false)) + "</span>").join(""),
    };
  }
  const plotSvg = (text, body) => '<svg viewBox="0 0 ' + PLOT_W + " " + PLOT_H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(text) + '">' + body + "</svg>";
  function forecastChart(h, actual, line) {
    const n = arr(line.price).length, first = line.first_day, real = arr(actual.close);
    const values = [real, arr(line.price), arr(line.low), arr(line.high)].flat().filter(isNum);
    if (n < 3 || !isoDay(first, 0) || actual.first_day !== first || values.length < 3) return "";
    const { px, py, at, vline, path, grid, hits, labels } = priceScale(first, n, values);
    const known = line.price.map((v, i) => i).filter((i) => isNum(line.low[i]) && isNum(line.high[i]));
    const runs = known.reduce((out, i) => { if (out.length && out[out.length - 1].slice(-1)[0] === i - 1) out[out.length - 1].push(i); else out.push([i]); return out; }, []);
    const band = runs.map((r) => "M" + r.map((i) => at(i, line.high[i])).join(" L") + " L" + r.slice().reverse().map((i) => at(i, line.low[i])).join(" L") + " Z").join(" ");
    const live = line.live_from_day ? dayIndex(first, line.live_from_day) : -1;
    const lastReal = real.map((v, i) => i).filter((i) => isNum(real[i])).pop(), last = known[known.length - 1];
    const tip = (i) => [fmtDay(isoDay(first, i)) + ":", [isNum(real[i]) ? t("fc_tip_real", { price: fmtPrice(real[i]) }) : "",
      isNum(line.price[i]) ? t("fc_tip", { price: fmtPrice(line.price[i]), low: fmtPrice(line.low[i]), high: fmtPrice(line.high[i]) }) : ""].filter(Boolean).join(", ")].join(" ");
    const text = t("fc_chart", { h: fcAhead(h), from: fmtDay(first), to: fmtDay(isoDay(first, n - 1)), real: fmtPrice(real[lastReal]), day: fmtDay(isoDay(first, last)), price: fmtPrice(line.price[last]) });
    return '<div class="fc-plot">' + plotSvg(text, grid + '<path class="fc-band" d="' + band + '"/>' + (live >= 0 && live < n ? vline(live, "fc-live") : "")
      + '<path class="fc-l" d="' + path(line.price) + '"/><path class="fc-r" d="' + path(real) + '"/>'
      + hits((i) => (isNum(line.price[i]) || isNum(real[i]) ? tip(i) : ""))) + labels
      + '<i class="fc-dot" aria-hidden="true" style="left:' + px(last).toFixed(1) + "%;top:" + py(line.price[last]).toFixed(1) + '%"></i><b class="fc-end" aria-hidden="true" style="top:' + py(line.price[last]).toFixed(1) + '%">' + esc(fmtPrice(line.price[last])) + "</b></div>";
  }
  function forecastPanel(h, series) {
    const line = obj(series[h]), actual = obj(series.actual), chart = forecastChart(h, actual, line);
    if (!chart) return "";
    const both = arr(actual.close).map((v, i) => i).filter((i) => isNum(actual.close[i]) && isNum(line.price[i])).slice(-FC_TABLE_DAYS).reverse();
    return '<div class="fc-p fc-p' + h + '">' + chart + '<div class="legend">' + "<span>" + sw("ink") + esc(t("fc_real")) + "</span><span>" + sw("blue") + esc(t("fc_line", { h: fcAhead(h) })) + "</span><span>" + sw("fc-sw") + esc(t("fc_range")) + "</span></div>"
      + (line.live_from_day ? '<p class="note">' + esc(t("fc_live", { day: fmtDay(line.live_from_day) })) + "</p>" : "")
      + (both.length ? '<details class="more"><summary>' + esc(t("fc_days", { n: fmtNum(both.length) })) + "</summary>" + table([t("fc_day"), t("fc_price"), t("fc_real"), t("fc_diff")], both.map((i) => "<tr>" + td(esc(fmtDay(isoDay(line.first_day, i), false)), "nowrap")
        + td(esc(fmtPrice(line.price[i])), "num") + td(esc(fmtPrice(actual.close[i])), "num") + td(esc(fmtPct((line.price[i] / actual.close[i] - 1) * 100, 1, true)), "num") + "</tr>"), { num: [1, 2, 3], cls: "fc-d" }) + "</details>" : "") + "</div>";
  }
  const FC_ROWS = [["error_pct", "fc_err"], ["error_no_change_pct", "fc_same"], ["direction_pct", "fc_dir"], ["down_pct", "fc_down"], ["in_band_pct", "fc_in"]];
  function forecastAccuracy(x) {
    const part = (key, results) => {
      const days = FC_DAYS.filter((h) => obj(results[h]).n > 0);
      return days.length ? '<div><div class="cap strong">' + esc(t(key)) + "</div>" + table([""].concat(days.map(fcAhead)), FC_ROWS.map(([id, name]) => "<tr>" + td(esc(t(name))) + days.map((h) => td(esc(fmtPct(results[h][id], 1)), "num")).join("") + "</tr>")
        .concat("<tr>" + td(esc(t("fc_n")), "muted") + days.map((h) => td(esc(fmtNum(results[h].n)), "num muted")).join("") + "</tr>"), { num: [1, 2, 3] }) + "</div>" : "";
    };
    const live = obj(x.live), past = part("fc_past", obj(x.backtest)), tested = part("fc_test", live);
    // A day closes at midnight UTC, so the first result is known after the day that follows the first saved closing price.
    const wait = !tested && live.first_day ? '<div><div class="cap strong">' + esc(t("fc_test")) + '</div><p class="sub">' + esc(t("fc_wait", { first: fmtDay(isoDay(live.first_day, 1)) })) + "</p></div>" : "";
    return past || tested ? '<div class="strip"><div class="cap">' + esc(t("fc_acc")) + '</div><div class="cols">' + past + tested + wait + "</div></div>" : "";
  }
  function forecastCard(d) {
    const x = obj(d.price_forecast), series = obj(x.series);
    if (!x.status) return "";
    const opts = { key: "forecast", cls: "wide", info: "fc", badge: [t("vote_badge"), "warn"] };
    const rows = arr(x.horizons).map(obj).filter((r) => FC_DAYS.includes(r.days) && isNum(r.price_usd)), week = rows.find((r) => r.days === 7);
    const panels = FC_DAYS.map((h) => [h, forecastPanel(h, series)]).filter((p) => p[1]);
    if (!rows.length && !panels.length) return card(t("fc_title"), '<p class="lead">' + esc(t("fc_unavailable")) + "</p>", opts);
    const tone = x.signal === "BUY" ? "good" : x.signal === "SELL" ? "bad" : "";
    let left = "", right = "";
    if (week && x.signal) {
      left += '<div class="facts">' + fact(t("fc_signal"), '<span class="vote-v ' + tone + '">' + esc(signalLabel(x.signal)) + '</span><span class="sub">' + esc(t("fc_chance", { h: fcAhead(7), pct: fmtPct(week.chance_up_pct, 0) })) + "</span>") + "</div>";
    }
    if (x.status === "stale") left += '<p class="warn-text">' + esc(t("fc_stale", { day: fmtDay(x.forecast_day) })) + "</p>";
    if (!rows.length) left += '<p class="lead">' + esc(t(x.error_code === "RECORD_WINDOW_CLOSED" ? "fc_first" : "fc_unavailable")) + "</p>";
    left += '<p class="note">' + esc(t("fc_verdict")) + "</p>";
    if (rows.length) {
      right = table([t("fc_when"), t("fc_price"), t("fc_range"), t("fc_up")], rows.map((r) => "<tr>" + td(esc(fmtDay(r.target_day, false)) + ' <span class="muted">' + esc(fcAhead(r.days)) + "</span>", "nowrap") + td("<b>" + esc(fmtPrice(r.price_usd)) + '</b> <span class="sub ' + toneOf(r.change_pct) + '">' + esc(fmtPct(r.change_pct, 1, true)) + "</span>", "num")
         + td('<span class="nowrap">' + esc(fmtPrice(r.low_usd)) + ' –</span> <span class="nowrap">' + esc(fmtPrice(r.high_usd)) + "</span>", "num") + td(esc(fmtPct(r.chance_up_pct, 0)), "num") + "</tr>"), { num: [1, 2, 3], cls: "fc-t" })
        + '<p class="sub">' + esc(sentence(t("fc_made", { day: fmtDay(x.forecast_day), price: fmtPrice(x.close_usd) }))) + "</p>";
    }
    // The choice of the horizon works without script: a radio button shows its own chart.
    const start = panels.some((p) => p[0] === 7) ? 7 : (panels[0] || [])[0];
    const chooser = panels.length ? '<div class="fc" role="radiogroup" aria-label="' + esc(t("fc_pick")) + '">' + panels.map(([h]) => '<input class="sr" type="radio" name="fc-h" id="fc-h' + h + '"' + (h === start ? " checked" : "") + ">").join("")
      + '<div class="fc-h"><span class="cap">' + esc(t("fc_pick")) + '</span><div class="seg">' + panels.map(([h]) => '<label for="fc-h' + h + '">' + esc(fcAhead(h)) + "</label>").join("") + "</div></div>" + panels.map((p) => p[1]).join("") + "</div>" : "";
    return card(t("fc_title"), '<div class="vote"><div>' + left + "</div><div>" + right + "</div></div>" + chooser + forecastAccuracy(x), opts);
  }

  // ── what the sell risk consists of (ZRO_monitoring digest.sell_risk, report only) ──
  const RISK_PARTS = ["price", "spot", "holders", "leverage", "supply", "tier1"];
  const span = (lo, hi) => { const one = (v) => fmtNum(v, Number.isInteger(v) ? 0 : 1); return lo === hi ? one(lo) : one(lo) + "–" + one(hi); };
  // Band between the lowest and the highest possible value on a 0–100 scale, with the threshold as a line.
  function bandChart(rows, threshold, text) {
    const w = 600, h = 120, x = (i) => (i * w / (rows.length - 1)).toFixed(1), y = (v) => (h - clamp(v, 0, 100) / 100 * h).toFixed(1);
    const up = rows.map((r, i) => (i ? "L" : "M") + x(i) + " " + y(r.upper)).join(" "), down = rows.map((r, i) => "L" + x(rows.length - 1 - i) + " " + y(rows[rows.length - 1 - i].lower)).join(" ");
    return '<svg class="band" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" role="img" aria-label="' + esc(text) + '"><path class="band-f" d="' + up + " " + down + ' Z"/><path class="band-l" d="' + up + '"/><path class="band-l" d="'
      + down.replace("L", "M") + '"/><line x1="0" x2="' + w + '" y1="' + y(threshold) + '" y2="' + y(threshold) + '"/></svg>';
  }
  function riskCard(d) {
    const r = obj(d.sell_risk), parts = RISK_PARTS.map((id) => arr(r.parts).map(obj).find((x) => x.id === id)).filter((x) => x && isNum(x.low) && isNum(x.high) && isNum(x.max));
    if (r.status !== "active" || !parts.length) return r.status ? unread(t("rk_title"), { key: "risk", cls: "wide", info: "rk" }) : "";
    const bars = parts.slice().sort((a, b) => b.high - a.high).map((x) => '<div class="hbar"><span class="k">' + esc(t("rk_" + x.id)) + '</span><span class="track" aria-hidden="true"><i class="warn" style="width:' + (x.low / x.max * 100).toFixed(1)
      + '%"></i>' + (x.high > x.low ? '<i class="maybe" style="width:' + ((x.high - x.low) / x.max * 100).toFixed(1) + '%"></i>' : "") + '</span><span class="v">' + esc(span(x.low, x.high)) + ' <span class="muted">/ ' + esc(fmtNum(x.max)) + "</span></span></div>").join("");
    const rows = arr(r.history).map(obj).filter((x) => isNum(x.lower) && isNum(x.upper) && utcMs(x.at));
    let course = "";
    if (rows.length > 2) {
      const days = Math.max(1, Math.round((utcMs(rows[rows.length - 1].at) - utcMs(rows[0].at)) / 864e5)), last = rows[rows.length - 1];
      course = '<div><div class="cap">' + esc(t("rk_course", { d: fmtNum(days) })) + "</div>"
        + bandChart(rows, SELL_THRESHOLD, t("rk_chart", { d: fmtNum(days), low: fmtNum(Math.min(...rows.map((x) => x.lower)), 0), high: fmtNum(Math.max(...rows.map((x) => x.upper)), 0), now: span(last.lower, last.upper) }))
        + '<div class="axis"><span>' + esc(fmtDay(rows[0].at)) + "</span><span>" + esc(t("rk_line", { n: SELL_THRESHOLD })) + "</span><span>" + esc(fmtDay(last.at)) + "</span></div></div>";
    }
    return card(t("rk_title"), '<div class="cols"><div><div class="cap">' + esc(t("rk_parts")) + '</div><div class="hbars">' + bars + "</div>"
      + (parts.some((x) => x.high > x.low) ? '<p class="note">' + esc(t("rk_range")) + "</p>" : "") + "</div>" + course + "</div>", { key: "risk", cls: "wide", info: "rk" });
  }

  function unscheduled(u, id) { return arr(u.unscheduled_supply).find((x) => obj(x).id === id) || null; }
  // Months of the remaining monthly tranches, starting with the current one (the tracker's schedule is monthly).
  function trancheMonths(u) {
    const n = u.remaining_scheduled_events, m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(u.date || ""));
    if (!isNum(n) || n < 1 || !m) return [];
    const out = [];
    for (let i = 0; i < Math.min(n, 36); i++) out.push(new Date(Date.UTC(+m[1], +m[2] - 1 + i, +m[3])));
    return out;
  }
  function unlockTile(d) {
    const u = obj(d.unlock_calendar), pr = obj(d.price);
    if (!u.status) return "";
    let title = t("un_next"), value = "—", body = "", tone = "warn";
    if (u.status === "vesting_complete") {
      title = t("un_latest"); tone = "neutral";
      body += '<p class="lead">' + esc(t("un_complete")) + "</p>";
    } else if (u.status === "schedule_unavailable" || u.status === "schedule_exhausted" || u.status === "current_time_unavailable") {
      body += '<p class="warn-text">' + esc(t("un_unavailable", { reason: reason(u.reason || u.status) })) + "</p>";
    }
    if (isNum(u.zro) || u.date) {
      value = isNum(u.zro) ? fmtZro(u.zro) : "—";
      if (u.occurred === true) title = u.days_to === 0 ? t("un_today") : t("un_latest");
      const when = u.time_status === "date_only" || !u.unlock_at_iso_utc ? fmtDay(u.date) : fmtStamp(u.unlock_at_iso_utc);
      let rel = unlockWhen(u);
      if (!rel && isNum(u.days_to) && u.days_to > 0) rel = t("un_in_d", { n: fmtNum(u.days_to) });
      const share = isNum(u.zro) && isNum(pr.circulating_supply) && pr.circulating_supply > 0 ? u.zro / pr.circulating_supply * 100 : null;
      const ringBox = isNum(share) ? '<div class="ring-box">' + ring(share, "warn", fmtPct(share, 1), t("un_share", { pct: fmtPct(share, 1) }), "mid-ring") + '<span class="ring-cap" aria-hidden="true">' + esc(t("un_ring_cap")) + "</span></div>" : "";
      body = '<div class="un-main">' + ringBox + '<div class="un-text"><div class="tile-v">' + esc(value) + '</div><p class="sub">' + esc([when, rel].filter(Boolean).join(" · ")) + "</p>"
        + (isNum(u.zro_low) && isNum(u.zro_high) && u.zro_low !== u.zro_high ? '<p class="sub muted">' + esc(t("un_range", { low: compact(u.zro_low), high: fmtZro(u.zro_high) })) + "</p>" : "")
        + "</div></div>" + body;
      const months = trancheMonths(u);
      if (months.length > 1) {
        const fmt = new Intl.DateTimeFormat(locale(), { month: "short", timeZone: "UTC" });
        body += '<div class="strip"><div class="cap">' + esc(t("un_tranches", { date: fmtDay(u.schedule_last_event_iso_utc), n: fmtNum(u.remaining_scheduled_events) })) + "</div>"
          + '<div class="tranches" aria-hidden="true" style="grid-template-columns:repeat(' + months.length + ',minmax(0,1fr))">'
          + months.map((dt, i) => '<span class="' + (i === 0 ? (u.occurred ? "done" : "next") : "") + '"><i></i>' + esc(fmt.format(dt)) + "</span>").join("") + "</div></div>";
      }
    }
    const PART_TONE = { strategic_partners: "blue", core_contributors: "accent", layerzero_foundation: "warn" };
    const parts = arr(u.components).map(obj).filter((x) => PART_TONE[x.category] && isNum(x.zro) && x.zro > 0);
    if (parts.length > 1) {
      const text = parts.map((x) => [PART_TONE[x.category], t("unp_" + x.category) + " " + compact(x.zro)]);
      body += '<div class="strip"><div class="cap">' + esc(t("un_parts")) + "</div>" + stackBar(parts.map((x) => ({ v: x.zro, tone: PART_TONE[x.category] })), text.map((x) => x[1]).join(", "), "thin") + legend(text) + "</div>";
    }
    const stake = unscheduled(u, "zero_genesis_staking_release"), fnd = unscheduled(u, "foundation_locked_until_zero_mainnet");
    let rows = "";
    if (isNum(u.remaining_scheduled_zro) && u.remaining_scheduled_zro > 0 && isNum(pr.circulating_supply) && pr.circulating_supply > 0) {
      rows += kv(t("un_left"), esc(t("un_left_v", { zro: fmtZro(u.remaining_scheduled_zro), pct: fmtPct(u.remaining_scheduled_zro / pr.circulating_supply * 100, 1) })), "warn");
    }
    if (stake && stake.release_at_iso_utc) rows += kv(t("un_stake"), esc(fmtDay(stake.release_at_iso_utc)));
    if (fnd && isNum(fnd.zro)) {
      rows += fnd.status === "relock_ended"
        ? kv(t("un_foundation_free"), esc(isNum(fnd.staked_zro) ? t("un_foundation_staked", { zro: fmtZro(fnd.zro), staked: compact(fnd.staked_zro) }) : fmtZro(fnd.zro)))
        : kv(t("un_foundation"), esc(t("un_terms_unknown", { zro: fmtZro(fnd.zro) })));
    }
    if (rows) body += '<div class="kvs">' + rows + "</div>";
    if (u.schedule_last_reviewed_iso_utc) body += '<p class="note">' + esc(t("un_reviewed", { date: fmtDay(u.schedule_last_reviewed_iso_utc) })) + "</p>";
    return '<article class="tile tone-' + tone + '" data-tile="unlock">' + tileHead(title, "un") + body + "</article>";
  }

  // Daily closes of ZRO, and BTC redrawn from the starting price of ZRO, so that both stand on one axis in USD.
  function priceChart(d) {
    const none = '<p class="muted gap-top">' + esc(t("pr_no_chart")) + "</p>";
    const daily = obj(obj(obj(d.price_forecast).series).actual), first = daily.first_day, zro = arr(daily.close).slice(), btc = arr(daily.btc_close).slice(0, zro.length);
    if (!isoDay(first, 0) || zro.filter(isNum).length < 3) return none;
    // The day of the run has not closed yet; its point is the price of the run.
    const runDay = String(obj(d.meta).run_time_iso_utc || "").slice(0, 10), now = obj(d.price).zro_usd;
    if (isoDay(runDay, 0) && dayIndex(first, runDay) === zro.length && isNum(now)) {
      zro.push(now);
      if (btc.length && isNum(obj(d.market_context).btc_usd)) btc.push(d.market_context.btc_usd);
    }
    const n = zro.length, from = zro.findIndex((v, i) => isNum(v) && (!btc.length || isNum(btc[i])));
    if (from < 0) return none;
    const same = btc.map((v) => (isNum(v) ? v / btc[from] * zro[from] : null));
    const change = (vs) => { const last = vs.filter(isNum).pop(); return isNum(last) ? fmtPct((last / vs[from] - 1) * 100, 0, true) : ""; };
    const { px, py, vline, path, grid, hits, labels } = priceScale(first, n, zro.concat(same).filter(isNum));
    const inside = (i) => i >= 0 && i < n;
    // Monthly unlocks on the same day of the earlier months, as in the schedule of the next one.
    const next = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(obj(d.unlock_calendar).date || ""));
    const unlocks = next ? [0, 1, 2, 3, 4].map((k) => dayIndex(first, new Date(Date.UTC(+next[1], +next[2] - 1 - k, +next[3])).toISOString().slice(0, 10))).filter(inside) : [];
    const moves = [obj(d.estate_wallets)].concat(arr(obj(d.watched_wallets).holders).map(obj)).flatMap(realMoves).filter((m) => m.level !== "test" && m.exchange_zro > 0)
      .map((m) => ({ i: dayIndex(first, String(m.main_iso_utc).slice(0, 10)), zro: m.exchange_zro })).filter((m) => inside(m.i) && isNum(zro[m.i]));
    const tip = (i) => fmtDay(isoDay(first, i)) + ": " + [isNum(zro[i]) ? "ZRO " + fmtPrice(zro[i]) : "", isNum(btc[i]) ? "BTC " + fmtUsd(btc[i]) : "", unlocks.includes(i) ? t("pr_unlock") : ""].filter(Boolean).join(" · ");
    const text = t("pr_chart", { from: fmtDay(isoDay(first, from)), to: fmtDay(isoDay(first, n - 1)), start: fmtPrice(zro[from]), end: fmtPrice(zro.filter(isNum).pop()), zro: change(zro), btc: btc.length ? change(btc) : "—" });
    return '<div class="fc-plot pr-plot">' + plotSvg(text, grid + unlocks.map((i) => vline(i, "pr-u")).join("") + (btc.length ? '<path class="fc-l" d="' + path(same) + '"/>' : "") + '<path class="fc-r" d="' + path(zro) + '"/>' + hits(tip)) + labels
      + moves.map((m) => '<i class="pr-dot" title="' + esc(fmtDay(isoDay(first, m.i)) + ": " + t("pr_move", { zro: fmtZro(m.zro) })) + '" style="left:' + px(m.i).toFixed(1) + "%;top:" + py(zro[m.i]).toFixed(1) + '%"></i>').join("") + "</div>"
      + '<div class="legend"><span>' + sw("ink") + esc("ZRO " + change(zro)) + "</span>" + (btc.length ? "<span>" + sw("blue") + esc(t("pr_btc", { pct: change(btc) })) + "</span>" : "")
      + (unlocks.length ? "<span>" + sw("pr-us") + esc(t("pr_unlock")) + "</span>" : "") + (moves.length ? "<span>" + sw("pr-ds") + esc(t("pr_moves")) + "</span>" : "") + "</div>";
  }
  function priceTile(d) {
    const pr = obj(d.price), zb = obj(obj(d.trajectories).zro_btc);
    const tone = toneOf(pr.zro_change_24h_pct);
    const series = arr(zb.series).filter(isNum);
    const change = (label, v) => (isNum(v) ? pill(label + " " + fmtPct(v, 1, true), toneOf(v)) : "");
    let pills = change(t("per_24h"), pr.zro_change_24h_pct) + change(t("per_7d"), pr.zro_change_7d_pct) + change(t("per_30d"), pr.zro_change_30d_pct);
    if (!isNum(pr.zro_change_7d_pct) && !isNum(pr.zro_change_30d_pct)) pills += pill(t("pr_7d30d") + " " + t("pr_not_collected"), "muted");
    let b = '<div class="tile-v">' + esc(fmtPrice(pr.zro_usd)) + '</div><div class="pills">' + pills + "</div>";
    // The same 24 h for BTC and the Nasdaq 100, so that a fall of the whole market is visible next to the price.
    // The futures prices come delayed and these windows end about half an hour before the run, so the line has its own time and ZRO change.
    const mc = obj(d.market_context), day = obj(obj(mc.windows)["24h"]), own = obj(day.split).zro_specific_pp;
    if (obj(day.btc).status) {
      b += '<p class="sub">' + esc(t("per_24h") + " · " + fmtStamp(mc.window_end_iso_utc) + ": ZRO " + contextValue(obj(day.zro)) + " · BTC " + contextValue(obj(day.btc)) + " · Nasdaq 100 " + contextValue(obj(day.nq))
        + (isNum(own) ? " · " + t("mc_tile", { pp: fmtPp(own, 1) }) : "")) + "</p>";
    }
    b += priceChart(d);
    const week = obj(d.price_forecast).status === "active" ? obj(arr(d.price_forecast.horizons).map(obj).find((x) => x.days === 7)) : {};
    if (isNum(week.low_usd) && isNum(week.high_usd)) b += kv(t("pr_band", { day: fmtDay(week.target_day, false) }), esc(fmtPrice(week.low_usd) + " – " + fmtPrice(week.high_usd)));
    if (isNum(pr.zro_btc_sat)) {
      b += kv(series.length > 1 ? t("pr_btc_runs", { n: series.length }) : "ZRO/BTC", esc(fmtNum(pr.zro_btc_sat) + "\u00a0sat") + (isNum(zb.off_floor_pct) ? " · " + esc(t("pr_above_low", { pct: fmtPct(zb.off_floor_pct, 0) })) : ""));
    }
    if (isNum(pr.outperform_vs_btc_pp) || isNum(pr.outperform_vs_eth_pp)) b += kv(t("pr_vs"), esc(fmtPp(pr.outperform_vs_btc_pp) + " / " + fmtPp(pr.outperform_vs_eth_pp)));
    return '<article class="tile tone-' + (tone || "neutral") + '" data-tile="price">' + tileHead(t("pr_title"), "pr") + b + "</article>";
  }

  // ── supply vs demand this month ───────────────────────────────────────────
  const BALANCE_TONE = { unlock: "bad", staking_issuance: "warn", stargate_buyback: "good", atlas_burn: "accent", interop_burn: "blue" };
  function balanceCard(d) {
    const m = obj(d.zro_monthly_balance), items = arr(m.items).filter((x) => obj(x).id);
    if (m.status !== "active" || !items.length) return "";
    const amount = (x) => (isNum(x.zro) ? x.zro : isNum(x.zro_low) && isNum(x.zro_high) ? (x.zro_low + x.zro_high) / 2 : null);
    const itemLabel = (x) => label("balitem_", x.id) || x.label || humanCode(x.id);
    const tone = (x) => BALANCE_TONE[x.id] || (x.effect === "increase" ? "bad" : "good");
    const adds = items.filter((x) => x.effect === "increase" && isNum(amount(x))), rems = items.filter((x) => x.effect === "decrease" && isNum(amount(x)));
    const sum = (xs) => xs.reduce((s, x) => s + amount(x), 0);
    const added = sum(adds), removed = sum(rems), scale = Math.max(added, removed);
    const approx = (xs) => (xs.some((x) => x.estimate || !isNum(x.zro)) ? "≈\u00a0" : "");
    const bar = (xs) => '<span class="track" aria-hidden="true">' + (scale > 0 ? xs.map((x) => '<i class="' + tone(x) + '" style="width:' + (amount(x) / scale * 100).toFixed(3) + '%"></i>').join("") : "") + "</span>";
    const text = (x) => (isNum(x.zro) ? (x.estimate ? "≈\u00a0" : "") + compact(x.zro) : isNum(x.zro_low) && isNum(x.zro_high) ? compact(x.zro_low) + "–" + compact(x.zro_high) : "");
    const net = obj(m.net);
    let head = '<div class="bal-h"><div><h3>' + esc(t("bal_title", { month: fmtMonth(m.month) })) + "</h3>"
      + (isNum(net.offset_pct) ? '<p class="sub">' + esc(t("bal_offset", { pct: fmtPct(net.offset_pct, 1) })) + "</p>" : "") + "</div>"
      + '<div class="bal-net">' + (isNum(net.zro) ? '<div><div class="big ' + (net.zro > 0 ? "bad" : "good") + '">' + esc("≈\u00a0" + compact(net.zro, true)) + '</div><div class="cap">' + esc(t(net.zro > 0 ? "bal_net_up" : "bal_net_down")) + "</div></div>" : "")
      + info("bal", t("bal_title", { month: fmtMonth(m.month) })) + "</div></div>";
    const rows = '<div class="bal-rows">'
      + '<span class="k">' + esc(t("bal_added")) + "</span>" + bar(adds) + '<span class="v">' + esc(adds.length ? approx(adds) + compact(added) : "—") + "</span>"
      + '<span class="k">' + esc(t("bal_removed")) + "</span>" + bar(rems) + '<span class="v">' + esc(rems.length ? approx(rems) + compact(removed) : "—") + "</span></div>";
    const keys = legend(items.map((x) => (isNum(amount(x)) ? [tone(x), itemLabel(x) + " " + text(x), x.basis] : ["none", itemLabel(x) + ": " + t("bal_no_source"), x.basis])));
    return '<article class="card wide" data-card="balance">' + head + rows + keys + "</article>";
  }

  // ── selling pressure ──────────────────────────────────────────────────────
  function trendPair(tr, fmt, invert) {
    const a = obj(tr.d7), b = obj(tr.d30);
    const one = (x) => (x.status === "available" && isNum(x.delta_zro) ? '<span class="' + toneOf(x.delta_zro, invert) + '">' + esc(fmt(x.delta_zro)) + "</span>" : '<span class="muted">' + esc(t("collecting")) + "</span>");
    return one(a) + " / " + one(b);
  }
  const arrow = (v) => (isNum(v) && v !== 0 ? ' <span aria-hidden="true">' + (v > 0 ? "↑" : "↓") + "</span>" : "");
  // Exchanges in one card: the stock on Ethereum, its change by exchange, and the stock on other chains.
  function cexStock(d) {
    const cx = obj(d.cex_aggregate), co = obj(obj(d.trajectories).cex_overhang);
    if (!isNum(cx.total_zro)) return "";
    let b = '<div class="cap">Ethereum</div><div class="mid">' + esc(fmtZro(cx.total_zro)) + '</div><p class="sub">' + esc(t("cex_sub", { pct: fmtPct(cx.pct_circulating, 2), n: fmtNum(cx.tracked_hot_wallets) })) + "</p>";
    if (isNum(cx.pct_circulating)) b += '<div class="meter" aria-hidden="true"><i class="warn" style="width:' + clamp(cx.pct_circulating, 0, 100).toFixed(2) + '%"></i></div>';
    b += '<div class="kvs">' + kv(t("cex_flow"), esc(compact(cx.net_flow_run, true)) + arrow(cx.net_flow_run), toneOf(cx.net_flow_run, true));
    // The tracker reports "active" only for a validated 24 h comparison of the same wallets.
    const day = co.delta_vs_24h_status === "active" && isNum(co.delta_vs_24h_pp) ? co.delta_vs_24h_pp : null;
    const dayZro = obj(co.measurement_24h).inventory_delta_zro;
    b += kv(t("cex_24h"), day === null ? '<span class="muted">' + esc(t("cex_wait")) + "</span>" : esc((isNum(dayZro) ? compact(dayZro, true) + " · " : "") + fmtPp(day, 3)), day === null ? "" : toneOf(day, true));
    if (Object.keys(obj(cx.trend)).length) b += kv(t("cex_trend"), trendPair(obj(cx.trend), (v) => compact(v, true), true));
    return b + "</div>";
  }
  const exchangeChains = (d) => arr(obj(d.other_chains).chains).map(obj).filter((x) => isNum(x.exchange_zro));
  function exchangesCard(d) {
    const eth = obj(d.cex_aggregate).total_zro, chains = exchangeChains(d), away = obj(d.other_chains).exchange_zro;
    const parts = [["stock", cexStock(d)], ["changes", exchangeChanges(d)], ["chains", otherChains(d)]].filter((x) => x[1]);
    if (!parts.length) return "";
    const total = isNum(eth) && isNum(away) && chains.length ? '<div class="big">' + esc(fmtZro(eth + away)) + '</div><p class="sub">' + esc(t("ex_total", { n: fmtNum(chains.length + 1) })) + "</p>" : "";
    return card(t("cex_title"), total + '<div class="cols three">' + parts.map(([name, body]) => '<div data-part="' + name + '">' + body + "</div>").join("") + "</div>", { key: "cex", info: "cex", cls: "wide" });
  }
  const T1_CLASSES = [["cex", "t1_cex", "bad"], ["dex", "t1_dex", "warn"], ["tier1_internal", "t1_internal", "blue"], ["bridge_out", "t1_bridge", "accent"], ["custody", "t1_custody", "ink"], ["unresolved", "t1_unresolved", "grey"]];
  function tier1Card(d) {
    const f = obj(d.tier1_flow);
    if (!f.status) return "";
    const w7 = obj(obj(obj(f.summary).windows)["7d"]), w30 = obj(obj(obj(f.summary).windows)["30d"]), by = obj(w7.by_class_zro);
    if (f.status !== "active" || !isNum(w7.outflow_zro)) return card(t("t1_title"), '<p class="muted">' + esc(t("t1_unavailable", { status: humanCode(f.error_code || f.status) })) + "</p>", { key: "tier1", info: "t1" });
    const total = w7.outflow_zro;
    const share = (v) => (isNum(v) && total > 0 ? v / total * 100 : null);
    const shown = T1_CLASSES.filter(([k]) => isNum(by[k]) && by[k] > 0);
    let b = '<div class="big">' + esc(fmtZro(total)) + '</div><p class="sub">' + esc(t(total > 0 ? "t1_where" : "t1_none")) + "</p>";
    if (total > 0) {
      b += stackBar(shown.map(([k, , tone]) => ({ v: by[k], tone })), shown.map(([k, label]) => t(label) + " " + fmtPct(share(by[k]), 0)).join(", "));
      b += '<div class="lrows">' + shown.map(([k, label, tone]) => '<div class="lrow"><span>' + sw(tone) + esc(t(label)) + '</span><span class="v">' + esc(compact(by[k]) + " · " + fmtPct(share(by[k]), 0)) + "</span></div>").join("") + "</div>";
    }
    if (isNum(w30.outflow_zro)) b += '<p class="note">' + esc(t("t1_30d", { zro: fmtZro(w30.outflow_zro), n: fmtNum(w30.items) })) + "</p>";
    // The buy rule counts by arrival on an exchange, the bar above by departure, so the amounts can differ.
    const signal = decisionApi ? decisionApi.view(d) : { missing: true };
    const rule = obj(obj(obj(d.decision_support).guardrails).tier1_cex_rule);
    if (!signal.missing && isNum(rule.confirmed_cex_7d_zro) && isNum(rule.block_from_zro)) {
      // Since ZRO_monitoring v2.22.0 the limit applies to exchanges and DEX contracts together.
      const both = isNum(rule.confirmed_dex_7d_zro);
      b += '<p class="note">' + esc(t(both ? "t1_rule_dex" : "t1_rule", { zro: fmtZro(rule.confirmed_cex_7d_zro + (both ? rule.confirmed_dex_7d_zro : 0)), limit: fmtZro(rule.block_from_zro) })) + "</p>";
    }
    return card(t("t1_title"), b, { key: "tier1", info: "t1" });
  }
  // Wallets of the presumed FTX/Alameda estate (ZRO_monitoring zro_wallet_movement_v1, report only).
  const EW_TONES = ["bad", "warn", "blue"];      // the three largest exchanges by name, the rest together
  const EW_MOVES = 10;
  const EW_NEWS_H = 72;                           // a move needs attention this long after its last step
  const realMoves = (holder) => arr(holder.movements).map(obj).filter((m) => isNum(m.zro) && m.zro > 0);
  function lastMove(last) {
    const named = arr(last.exchanges).map(obj).filter((x) => isNum(x.zro) && x.zro > 0), top = named.slice(0, EW_TONES.length), rest = named.slice(EW_TONES.length);
    const back = (isNum(last.returned_zro) ? last.returned_zro : 0), dex = (isNum(last.dex_zro) ? last.dex_zro : 0);
    const open = last.zro - (isNum(last.exchange_zro) ? last.exchange_zro : 0) - back - dex;
    const segs = top.map((x, i) => ({ v: x.zro, tone: EW_TONES[i], label: x.name }));
    if (rest.length) segs.push({ v: rest.reduce((s, x) => s + x.zro, 0), tone: "ink", label: t("ew_other_ex", { n: fmtNum(rest.length) }) });
    if (dex > 0) segs.push({ v: dex, tone: "accent", label: t("t1_dex") });
    if (back > 0) segs.push({ v: back, tone: "good", label: t("ew_returned") });
    if (open > last.zro * 0.0005) segs.push({ v: open, tone: "grey", label: t("ew_open") });
    const share = (v) => fmtPct(v / last.zro * 100, 0);
    const state = last.level === "test" ? ["ew_test", "warn"] : last.exchange_zro > 0 ? ["ew_arrived", "bad"] : ["ew_moved", "warn"];
    const url = /^0x[0-9a-f]{64}$/.test(last.tx || "") ? "https://etherscan.io/tx/" + last.tx : null, title = t("ew_last", { date: fmtDay(last.main_iso_utc) });
    return '<div class="cap">' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(title) + "</a>" : esc(title)) + "</div>"
      + '<div class="big-row"><span class="big">' + esc(fmtZro(last.zro)) + "</span>" + chip(t(state[0], { pct: share(last.exchange_zro || 0) }), state[1]) + "</div>"
      + stackBar(segs, segs.map((x) => x.label + " " + share(x.v)).join(", "))
      + '<div class="lrows">' + segs.map((x) => '<div class="lrow"><span>' + sw(x.tone) + esc(x.label) + '</span><span class="v">' + esc(compact(x.v) + " · " + share(x.v)) + "</span></div>").join("") + "</div>"
      + (arr(last.via).length ? '<p class="note">' + esc(t("ew_via", { list: last.via.join(", ") }) + (last.estimated ? " " + t("ew_est") : "")) + "</p>" : "");
  }
  function moveList(moves) {
    const shown = moves.slice(0, EW_MOVES);
    // Coinbase Prime trades and stores, so an arrival there says less than one on another exchange.
    const prime = shown.filter((m) => { const x = arr(m.exchanges).map(obj).find((x) => x.name === "Coinbase Prime"); return x && x.zro > m.zro / 2; });
    return '<div class="cap">' + esc(t("ew_list")) + "</div>"
      + hbars(shown.map((m) => [fmtDay(m.main_iso_utc) + " · " + m.holder, m.zro, compact(m.zro) + " · " + (m.level === "test" ? t("ew_test") : fmtPct(m.exchange_pct, 0))]), "warn")
      + (prime.length ? '<p class="note">' + esc(t("ew_prime", { dates: prime.map((m) => fmtDay(m.main_iso_utc)).join(", ") })) + "</p>" : "");
  }
  // Two more large holders, same module since ZRO_monitoring v2.37.0: the origin of the ZRO is known, the owner is not.
  const WW_ORIGIN = { layerzero_fund_recipient: "ww_from_fund", genesis_recipient: "ww_from_genesis" };
  // One card for all followed wallets: a column for each holder, below them the moves of all holders by date.
  function followedCard(d) {
    const e = obj(d.estate_wallets), w = obj(d.watched_wallets);
    if (!e.status && !w.status) return "";
    const others = w.status === "active" ? arr(w.holders).map(obj).filter((h) => WW_ORIGIN[h.origin]) : [];
    const holders = (e.status ? [{ title: t("ho_ftx_alameda"), name: "FTX/Alameda", held: t("ew_held"), of: e.status === "active" ? e : null }] : [])
      .concat(others.map((h) => ({ title: t("mv_unnamed"), origin: t(WW_ORIGIN[h.origin]), address: obj(arr(h.wallets)[0]).address, held: t("ww_held"), of: h })))
      .concat(w.status && !others.length ? [{ title: t("mv_unnamed"), of: null }] : []);
    const column = (x) => {
      const head = '<div class="strong">' + esc(x.title) + "</div>";
      if (!x.of) return "<div>" + head + '<p class="muted">' + esc(t("ew_unavailable")) + "</p></div>";
      const h = x.of, got = obj(h.last_received), last = realMoves(h)[0];
      return "<div>" + head + (x.origin ? '<div class="cap">' + esc(x.origin) + (/^0x[0-9a-f]{40}$/.test(x.address || "") ? ' · <a class="mono nowrap" href="https://etherscan.io/address/' + esc(x.address) + '" target="_blank" rel="noopener noreferrer">' + esc(short(x.address)) + "</a>" : "") + "</div>" : "")
        + (isNum(h.total_zro) ? '<div class="big">' + esc(fmtZro(h.total_zro)) + '</div><div class="cap">' + esc(x.held) + "</div>"
          + (isNum(h.pct_circulating) ? '<p class="sub">' + esc(t("un_share", { pct: fmtPct(h.pct_circulating, 1) })) + "</p>" : "")
          + (last && last.level !== "test" && h.total_zro / last.zro >= 1.5 ? '<p class="sub">' + esc(t("ew_left", { n: fmtNum(Math.round(h.total_zro / last.zro)) })) + "</p>" : "") : '<p class="warn-text">' + esc(t("ew_no_balance")) + "</p>")
        + (isNum(got.zro) ? '<p class="sub">' + esc(t("ww_received", { zro: fmtZro(got.zro), date: fmtDay(got.iso_utc) })) + "</p>" : "")
        + '<div class="gap-top">' + (last ? lastMove(last) : '<p class="sub">' + esc(t("ew_none")) + "</p>") + "</div></div>";
    };
    const moves = holders.filter((x) => x.of).flatMap((x) => realMoves(x.of).map((m) => ({ ...m, holder: x.name || short(x.address) })))
      .sort((a, b) => (utcMs(b.main_iso_utc) || 0) - (utcMs(a.main_iso_utc) || 0));
    return card(t("fw_title"), '<div class="cols three">' + holders.map(column).join("") + "</div>" + (moves.length > 1 ? '<div class="gap-top fw-moves">' + moveList(moves) + "</div>" : "")
      + (e.missing ? '<p class="warn-text">' + esc(t("ew_gap")) + "</p>" : "") + (w.missing ? '<p class="warn-text">' + esc(t("ww_gap")) + "</p>" : ""), { key: "followed", info: "fw", cls: "wide" });
  }
  function sellersCard(d) {
    const se = obj(obj(d.price_outlook).seller_exhaustion), hold = obj(se.by_balance), split = isNum(hold.sellers_with_balance);
    const held = split ? hold.remaining_zro : se.total_remaining_zro, pct = split ? hold.pct_sent : se.total_pct_distributed;
    if (!isNum(held)) return "";
    let b = '<div class="ring-row">' + (isNum(pct) ? ring(pct, "warn", fmtPct(pct, 0), t("rs_ring", { pct: fmtPct(pct, 1) }), "mid-ring") : "")
      + '<div><div class="big">' + esc(fmtZro(held)) + '</div><div class="cap">' + esc(t("rs_held")) + "</div></div></div>";
    if (!split) b += '<p class="sub">' + esc(t("rs_line", { pct: fmtPct(pct, 0), n: fmtNum(se.sellers_near_empty), zro: fmtZro(se.main_seller_remaining_zro) })) + "</p>";
    else {
      if (isNum(hold.largest_remaining_zro)) b += '<p class="sub">' + esc(t("rs_holding", { n: fmtNum(hold.sellers_with_balance), zro: fmtZro(hold.largest_remaining_zro) })) + "</p>";
      if (hold.empty_addresses > 0) b += '<p class="sub">' + esc(t("rs_empty", { n: fmtNum(hold.empty_addresses) })) + "</p>";
    }
    return card(t("rs_title"), b, { key: "sellers", info: "rs" });
  }
  function whalesCard(d) {
    const fb = obj(d.flow_breadth), br = obj(fb.breadth_holders), wq = obj(obj(d.market_interpretation).whale_flow_quality);
    let b = "";
    if (fb.status === "active") {
      const backed = wq.directional_classified_net_whale_flow_24h_zro, band = wq.unclassified_net_whale_flow_24h_zro;
      const bandText = isNum(band) ? (band === 0 ? fmtZro(0) : t("wh_range", { zro: fmtZro(band, true) })) : "—";
      b += '<div class="cap">' + esc(t("wh_axis")) + "</div>" + diverging(backed, band, t("wh_line", { backed: fmtZro(backed, true), band: bandText }));
      b += '<p class="sub">' + esc(t("wh_line", { backed: fmtZro(backed, true), band: bandText })) + "</p>";
      if (isNum(br.accumulating) || isNum(br.distributing)) {
        b += '<div class="breadth"><span class="good">' + esc(t("wh_growing", { n: fmtNum(br.accumulating) })) + '</span><span class="bad">' + esc(t("wh_shrinking", { n: fmtNum(br.distributing) }))
          + '</span><span class="muted">' + esc(t("wh_of", { n: fmtNum(br.total) })) + "</span></div>";
      }
      if (isNum(wq.classified_abs_flow_pct)) b += '<p class="note">' + esc(t("wh_explained", { pct: fmtPct(wq.classified_abs_flow_pct, 0) })) + "</p>";
    } else b = '<p class="muted">' + esc(t("wh_incomplete")) + "</p>";
    return card(t("wh_title"), b, { key: "whales", info: "wh" });
  }

  // ── who holds and moves ZRO (ZRO_monitoring zro_holder_view_v1, report only) ──
  function exchangeChanges(d) {
    const x = obj(d.exchange_changes_24h), rows = arr(x.exchanges).map(obj).filter((r) => isNum(r.delta_zro) && r.delta_zro !== 0);
    if (x.status !== "active" || !rows.length) return x.status ? '<div class="cap">' + esc(t("xc_title")) + '</div><p class="muted">' + esc(t("cov_not_checked")) + "</p>" : "";
    const max = Math.max(...rows.map((r) => Math.abs(r.delta_zro)));
    const line = (r) => {
      const w = Math.max(Math.abs(r.delta_zro) / max * 50, 0.8), tone = r.delta_zro > 0 ? "bad" : "good";
      return '<div class="hbar"><span class="k">' + esc(r.id === "other" ? t("xc_other") : venueList([r.id])) + '</span><span class="track mid-track" aria-hidden="true"><i class="' + tone + '" style="left:' + (r.delta_zro > 0 ? 50 : 50 - w).toFixed(1) + "%;width:" + w.toFixed(1)
        + '%"></i></span><span class="v ' + tone + '">' + esc(compact(r.delta_zro, true)) + "</span></div>";
    };
    const order = rows.filter((r) => r.id !== "other").sort((a, b) => b.delta_zro - a.delta_zro).concat(rows.filter((r) => r.id === "other"));
    return '<div class="cap">' + esc(t("xc_title")) + '</div><div class="hbars">' + order.map(line).join("") + '</div><p class="note">' + esc(t("xc_sub")) + "</p>";
  }
  // Working labels of the tracker ("Unknown #40", "nansen_..._member_14") name nobody; the origin of the ZRO says more.
  function walletName(x) {
    if (x.name) return x.name_certain === false ? t("mv_probably", { name: x.name }) : x.name;
    if (x.label && !/^unknown|^anonymous|_/i.test(x.label)) return x.label;
    return x.group && has("ho_" + x.group) ? t("ho_" + x.group) : t("mv_unnamed");
  }
  function moversCard(d) {
    const m = obj(d.wallet_moves_24h);
    if (m.status !== "active") return m.status ? unread(t("mv_title"), { key: "wallet-moves", info: "mv" }) : "";
    const rows = arr(m.wallets).map(obj).filter((x) => isNum(x.delta_zro)).slice(0, 5);
    const where = { to_exchange: "mv_to_cex", from_exchange: "mv_from_cex", mixed: "mv_mixed" };
    const b = rows.length ? '<ul class="list moves">' + rows.map((x) => "<li><span><b>" + esc(walletName(x)) + '</b><span class="sub">' + esc(t(where[x.direction] || "mv_unknown")) + ' · <span class="mono">' + esc(short(x.address)) + "</span></span></span>"
      + '<span class="v ' + toneOf(x.delta_zro) + '">' + esc(compact(x.delta_zro, true)) + "</span></li>").join("") + "</ul>" : '<p class="muted">' + esc(t("mv_none")) + "</p>";
    return card(t("mv_title"), b + '<p class="note">' + esc(t("mv_sub")) + "</p>", { key: "wallet-moves", info: "mv" });
  }
  const HOLDER_TONE = { exchanges: "bad", ftx_alameda: "warn", layerzero: "accent", rest: "grey", other_known: "grey" };
  function holdersCard(d) {
    const h = obj(d.holder_groups), total = h.ethereum_supply_zro, groups = arr(h.groups).map(obj).filter((x) => has("ho_" + x.id) && isNum(x.zro) && x.zro > 0);
    if (h.status !== "active" || !groups.length || !(total > 0)) return h.status ? unread(t("ho_title"), { key: "holders", cls: "wide", info: "ho" }) : "";
    const end = (x) => (x.id === "rest" ? 2 : x.id === "other_known" ? 1 : 0), max = Math.max(...groups.map((x) => x.zro));
    const rows = groups.sort((a, b) => end(a) - end(b) || b.zro - a.zro).map((x) => '<div class="hbar"><span class="k">' + esc(t("ho_" + x.id)) + '</span><span class="track" aria-hidden="true"><i class="' + (HOLDER_TONE[x.id] || "blue") + '" style="width:' + (x.zro / max * 100).toFixed(1)
      + '%"></i></span><span class="v">' + esc(compact(x.zro)) + ' <span class="muted">· ' + esc(fmtPct(x.zro / total * 100, 0)) + "</span></span></div>").join("");
    const v = obj(d.vesting_recipients);
    let right = "";
    if (v.status === "active" && v.wallets > 0 && isNum(v.monthly_zro)) {
      const sent = (v.wallets - v.waiting_wallets) / v.wallets * 100;
      right = '<div><div class="cap">' + esc(t("ho_vest")) + '</div><div class="ring-row"><div class="ring-box">' + ring(sent, "warn", fmtNum(v.wallets - v.waiting_wallets) + "/" + fmtNum(v.wallets), t("ho_vest_ring", { pct: fmtPct(sent, 0) }), "mid-ring")
        + '<span class="ring-cap" aria-hidden="true">' + esc(t("ho_vest_cap")) + '</span></div><div class="un-text"><p class="sub">' + esc(t("ho_vest_line", { n: fmtNum(v.wallets), zro: fmtZro(v.monthly_zro) })) + '</p><p class="sub">'
        + esc(t("ho_vest_wait", { n: fmtNum(v.waiting_wallets), zro: fmtZro(v.waiting_zro) })) + "</p></div></div></div>";
    }
    return card(t("ho_title"), '<div class="cols holders"><div><div class="hbars">' + rows + '</div><p class="note">' + esc(t("ho_sub", { n: fmtNum(h.identified_wallets) }) + " " + t("ho_grow")) + "</p></div>" + right + "</div>", { key: "holders", cls: "wide", info: "ho" });
  }

  // ── data completeness (ZRO_monitoring zro_input_coverage_v1, report only) ─────
  const VENUES = { okx: "OKX", gate: "Gate", binance: "Binance", bybit: "Bybit", hyperliquid: "Hyperliquid", bingx: "BingX", kucoin: "KuCoin", mexc: "MEXC",
    bitget: "Bitget", upbit: "Upbit", bithumb: "Bithumb", coinbase: "Coinbase", kraken: "Kraken", bitvavo: "Bitvavo", btcturk: "BtcTurk", robinhood: "Robinhood" };
  const COV_REFERENCE = { untracked_among_300_largest: "large_holders", exchange_balances_other_chains: "exchanges", market_open_interest: "open_interest" };
  const COV_LABEL = { large_holders: "cov_large", exchanges: "cov_exchanges", circulating_supply: "cov_supply", open_interest: "cov_oi", spot_cvd: "cov_cvd", transfers: "cov_transfers" };
  const COV_NAMED = 3; // up to this many exchanges are listed by name
  const COV_HOLDERS = 100; // length of the public holder list the tracker reads
  const covName = (id) => (COV_LABEL[id] ? t(COV_LABEL[id], { n: fmtNum(COV_HOLDERS) }) : humanCode(id));
  // Decision inputs watched for standing still; one without a label shows its code in words.
  const COV_INPUT = { spot_cvd: "cov_cvd", whale_flow: "wh_title", exchange_change: "cov_exchanges", open_interest: "cov_oi", circulating_supply: "cov_supply",
    tier1_panel: "cov_tier1_panel", tier1_risk_range: "cov_tier1_range" };
  const COV_PAIR = { price_usd: "ZRO/USD", price_btc: "ZRO/BTC" };
  const covInput = (id) => COV_PAIR[id] || (COV_INPUT[id] ? t(COV_INPUT[id]) : humanCode(id));
  const covHours = (d) => fmtNum(Math.round(obj(obj(d.input_coverage).transfers).window_hours));
  const covSender = (w) => { const from = obj(w.received_from); return from.label || short(from.address) || "—"; };
  const venueList = (xs) => arr(xs).map((x) => VENUES[x] || humanCode(x)).join(", ");
  // A share that could not be computed says so; it never appears as an empty or full bar.
  function covRow(id, x, text, value) {
    const pct = isNum(x.covered_pct) ? clamp(x.covered_pct, 0, 100) : null;
    const shown = value || (pct == null ? "" : fmtPct(pct, 0));
    return '<div class="score"><div class="score-h"><span class="k">' + esc(covName(id)) + '</span><span class="v">' + (shown ? esc(shown) : '<span class="muted">' + esc(t("cov_not_checked")) + "</span>") + "</span></div>"
      + (pct == null ? "" : '<div class="meter flat" aria-hidden="true"><i class="' + (pct < 50 ? "warn" : "accent") + '" style="width:' + pct.toFixed(1) + '%"></i></div>')
      + text.filter(Boolean).map((line) => '<p class="sub">' + esc(line) + "</p>").join("") + "</div>";
  }
  function untrackedTable(h) {
    const rows = arr(h.largest_untracked).map(obj).filter((x) => isNum(x.zro) && /^0x[0-9a-f]{40}$/i.test(x.address));
    if (!rows.length) return "";
    const fresh = new Set(arr(h.new).map((x) => String(obj(x).address).toLowerCase()));
    return table([t("d_wallet"), "ZRO", t("cov_from")], rows.map((x) => {
      return "<tr>" + td('<a class="mono" href="https://etherscan.io/address/' + esc(x.address) + '" rel="noopener noreferrer" target="_blank">' + esc(short(x.address)) + "</a>" + (fresh.has(x.address.toLowerCase()) ? " " + pill(t("cov_new"), "warn") : ""))
        + td(esc(compact(x.zro)), "num") + td(esc(covSender(x))) + "</tr>";
    }), { num: [1] });
  }
  // Inputs that stand still and rules that cannot fire: known, and still worth seeing.
  function weakSpots(c) {
    const lines = arr(c.constant_inputs).map(obj).filter((x) => isNum(x.runs)).map((x) => (x.input === "buy_block" ? t("cov_buy_block", { n: fmtNum(x.runs) })
      : t(x.missing ? "cov_no_value" : "cov_same", { name: covInput(x.input), n: fmtNum(x.runs) })));
    arr(c.unreachable_rules).forEach((rule) => lines.push(rule === "TIER1_CRITICAL_STRONG_SELL" ? t("cov_rule_tier1", { sig: t("sig_name_strong_sell") }) : humanCode(rule)));
    return lines.length ? '<div class="cap gap">' + esc(t("cov_weak")) + "</div>" + lines.map((line) => '<p class="sub">' + esc(line) + "</p>").join("") : "";
  }
  function coverageCard(d) {
    const c = obj(d.input_coverage), inputs = obj(c.inputs);
    if (!c.status) return "";
    const opts = { key: "coverage", cls: "wide", info: "cov" };
    if (!Object.keys(inputs).length) return card(t("cov_title"), '<p class="muted">' + esc(t("att_cov_none")) + "</p>", opts);
    const h = obj(inputs.large_holders), ex = obj(inputs.exchanges), oi = obj(inputs.open_interest), cvd = obj(inputs.spot_cvd), su = obj(inputs.circulating_supply), w = obj(h.wider_check), mv = obj(c.transfers);
    const counted = ex.other_chains_in_signal === true && isNum(ex.visible_zro); // all known balances are read, so there is no share to show
    const rows = covRow("large_holders", h, [isNum(h.untracked) ? t("cov_large_sub", { u: fmtNum(h.untracked), n: fmtNum(h.holders_checked), zro: fmtZro(h.untracked_zro) }) : ""])
      + covRow("exchanges", ex, [isNum(ex.other_chains_zro) ? t(counted ? "cov_exchanges_all" : "cov_exchanges_sub", counted ? { eth: fmtZro(ex.visible_zro), zro: fmtZro(ex.other_chains_zro) } : { zro: fmtZro(ex.other_chains_zro), date: fmtDay(ex.other_chains_measured) }) : "",
        ex.exchanges_without_wallet > 0 ? t("cov_exchanges_unknown", { n: fmtNum(ex.exchanges_without_wallet), date: fmtDay(ex.exchanges_without_wallet_measured) }) : ""],
        counted ? fmtZro(ex.visible_zro + (isNum(ex.other_chains_zro) ? ex.other_chains_zro : 0)) : "")
      + covRow("open_interest", oi, [!(arr(oi.venues).length && isNum(oi.market_usd)) ? "" : oi.venues.length > COV_NAMED ? t("cov_oi_read", { k: fmtNum(oi.venues.length), n: fmtNum(oi.market_venues), usd: fmtUsd(oi.market_usd) })
        : t("cov_oi_sub", { venues: venueList(oi.venues), n: fmtNum(oi.market_venues), usd: fmtUsd(oi.market_usd), date: fmtDay(oi.market_measured) }),
        oi.source_changes > 0 ? t("cov_oi_changes", { k: fmtNum(oi.source_changes), n: fmtNum(oi.runs_compared) }) : ""])
      + covRow("spot_cvd", cvd, [!isNum(cvd.market_volume_24h_usd) ? "" : Array.isArray(cvd.venues) ? t("cov_cvd_read", { k: fmtNum(cvd.venues.length), usd: fmtUsd(cvd.market_volume_24h_usd) })
        : t("cov_cvd_sub", { venue: [VENUES[cvd.venue] || humanCode(cvd.venue), cvd.symbol].filter(Boolean).join(" "), usd: fmtUsd(cvd.market_volume_24h_usd) })])
      + covRow("circulating_supply", su, [isNum(su.official_unlocked_zro) ? t("cov_supply_sub", { zro: fmtZro(su.official_unlocked_zro) }) : ""], isNum(su.zro) ? fmtZro(su.zro) : "");
    let list = "";
    if (isNum(h.untracked)) list += '<div class="cap">' + esc(t(h.untracked > 0 ? "cov_list" : "cov_list_none", { n: fmtNum(h.holders_checked) })) + "</div>" + untrackedTable(h);
    if (isNum(w.untracked)) list += '<p class="note">' + esc(t("cov_wider", { date: fmtDay(w.measured), u: fmtNum(w.untracked), n: fmtNum(w.holders_checked), zro: fmtZro(w.untracked_zro), pct: fmtPct(w.untracked_pct_of_ethereum, 1) })) + "</p>";
    if (isNum(h.wallets_empty) && isNum(h.wallets_total)) list += '<p class="note">' + esc(t("cov_empty", { e: fmtNum(h.wallets_empty), n: fmtNum(h.wallets_total) })) + "</p>";
    if (mv.recipients > 0) list += '<p class="note">' + esc(t("cov_moves", { h: covHours(d), zro: fmtZro(mv.total_zro), n: fmtNum(mv.recipients), min: fmtZro(mv.part_zro) })) + "</p>";
    return card(t("cov_title"), '<div class="cols"><div class="scores">' + rows + weakSpots(c) + "</div><div>" + list + "</div></div>", opts);
  }

  // ── the whole market next to what the signal read of it (ZRO_monitoring zro_market_sources_v1) ──
  const toned = (v, text) => td('<span class="' + toneOf(v) + '">' + esc(text) + "</span>", "num");
  const missingLine = (names) => (names.length ? '<p class="note">' + esc(t("wm_missing", { venues: names.join(", ") })) + "</p>" : "");
  function widerCards(d) {
    const m = obj(d.market_sources), oi = obj(m.open_interest), fl = obj(m.spot_flow), h24 = t("unit_h", { n: 24 });
    const oiRows = arr(oi.venues).map(obj).filter((x) => isNum(x.usd)), flRows = arr(fl.venues).map(obj).filter((x) => isNum(x.net_zro_24h));
    // Version 1.0.0 compared OKX and Gate in USD and the others in ZRO; such changes cannot stand side by side.
    const sameUnit = m.version !== "1.0.0", decider = obj(obj(obj(obj(d.decision_support).observations).wider_market).open_interest_decided_by);
    const oiChange = (x) => (sameUnit && isNum(x.change_24h_pct) ? fmtPct(x.change_24h_pct, 1, true) : "—");
    const funding = obj(obj(d.trajectories).derivatives).funding_now_pct;
    let out = "";
    if (m.status && !(oiRows.length && isNum(oi.total_usd))) out += unread(t("wm_oi_title"), { key: "wider-oi", info: "wm_oi" });
    if (oiRows.length && isNum(oi.total_usd)) {
      const used = oiRows.filter((x) => x.in_signal).map((x) => x.venue), changes = oiRows.some((x) => oiChange(x) !== "—");
      out += card(t("wm_oi_title"), '<div class="big-row"><span class="big">' + esc(fmtUsd(oi.total_usd)) + "</span>"
        + (sameUnit && isNum(oi.change_24h_pct) ? '<span class="cap">' + esc(h24 + ": " + (decider.venue && isNum(decider.change_without_pct)
          ? t("wm_oi_both", { venue: venueList([decider.venue]), without: fmtPct(decider.change_without_pct, 1, true), pct: fmtPct(oi.change_24h_pct, 1, true) })
          : fmtPct(oi.change_24h_pct, 1, true))) + "</span>" : "") + "</div>"
        + '<p class="sub">' + esc(!used.length ? t("wm_sig_none") : used.length === oiRows.length ? t("wm_oi_all", { n: fmtNum(oiRows.length) })
          : t("wm_oi_sub", { n: fmtNum(oiRows.length), venues: venueList(used), pct: fmtPct(oi.signal_usd / oi.total_usd * 100, 0) })) + "</p>"
        + table([t("wm_ex"), "USD"].concat(changes ? [h24] : []), oiRows.map((x) => "<tr>" + td(esc(venueList([x.venue]))) + td(esc(fmtUsd(x.usd)), "num")
          + (changes ? td(esc(oiChange(x)), "num") : "") + "</tr>"), { num: [1, 2] })
        + (isNum(funding) ? '<div class="kvs">' + kv(t("wm_funding"), esc(fmtPct(funding, 3, true))) + "</div>" : "")
        + (decider.venue && isNum(decider.change_without_pct) ? '<p class="note">' + esc(t("wm_oi_one", { venue: venueList([decider.venue]) })) + "</p>" : "")
        + missingLine(arr(oi.missing).map((x) => venueList([obj(x).venue]))), { key: "wider-oi", info: "wm_oi" });
    }
    const oiCard = out;
    out = "";
    if (m.status && !(flRows.length && isNum(fl.net_zro_24h))) out += unread(t("wm_fl_title"), { key: "wider-flow", info: "wm_fl" });
    if (flRows.length && isNum(fl.net_zro_24h)) {
      const day = obj(fl.closed_day), used = flRows.filter((x) => x.in_signal).map((x) => x.venue);
      out += card(t("wm_fl_title"), '<div class="big ' + toneOf(fl.net_zro_24h) + '">' + esc(fmtZro(fl.net_zro_24h, true)) + "</div>"
        + '<p class="sub">' + esc(t("wm_fl_sub", { n: fmtNum(flRows.length), pct: isNum(fl.covered_pct) ? fmtPct(fl.covered_pct, 0) : "—" })) + "</p>"
        + '<p class="sub">' + esc(!used.length ? t("wm_sig_none") : used.length === flRows.length ? t("wm_sig_all") : t("wm_sig_some", { venues: venueList(used) })) + "</p>"
        + table([t("wm_ex"), t("wm_traded"), t("wm_net")], flRows.map((x) => "<tr>" + td(esc(venueList([x.venue]))) + td(esc(compact(x.volume_zro_24h)), "num")
          + toned(x.net_zro_24h, compact(x.net_zro_24h, true)) + "</tr>"), { num: [1, 2] })
        + '<div class="kvs">' + ["2h", "6h"].filter((h) => isNum(fl["net_zro_" + h])).map((h) => kv(t("wm_window", { h: t("unit_h", { n: h.slice(0, -1) }) }), esc(fmtZro(fl["net_zro_" + h], true)), toneOf(fl["net_zro_" + h]))).join("") + "</div>"
        + (day.day && isNum(day.net_zro) ? '<p class="note">' + esc(t("wm_day", { venue: venueList([day.venue]), date: fmtDay(day.day), net: fmtZro(day.net_zro, true), zro: fmtZro(day.volume_zro) })) + "</p>" : "")
        + missingLine(arr(fl.missing).map((x) => venueList([obj(x).venue]))), { key: "wider-flow", info: "wm_fl" });
    }
    return out + oiCard;
  }
  // ZRO of exchange wallets outside Ethereum, a part of the exchange card (ZRO_monitoring zro_other_chains_v1).
  function otherChains(d) {
    const oc = obj(d.other_chains), chains = exchangeChains(d);
    const inSignal = obj(obj(obj(obj(d.decision_support).observations).cex_measurement).other_chains); // published since v2.29.0
    if (!chains.length) return oc.status ? '<div class="cap">' + esc(t("oc_title")) + '</div><p class="muted">' + esc(t("cov_not_checked")) + "</p>" : "";
    return '<div class="cap">' + esc(t("oc_title")) + "</div>" + (isNum(oc.exchange_zro) ? '<div class="big-row"><span class="mid">' + esc(fmtZro(oc.exchange_zro)) + "</span>"
      + (isNum(oc.exchange_change_24h_zro) ? '<span class="cap">' + esc(t("unit_h", { n: 24 }) + ": " + fmtZro(oc.exchange_change_24h_zro, true)) + "</span>" : "") + "</div>" : "")
      + '<p class="sub">' + esc(t(arr(inSignal.compared).length ? "oc_sub_in" : "oc_sub", { n: fmtNum(chains.length) })) + "</p>"
      + table([t("oc_chain"), t("oc_held"), t("oc_share")], chains.map((x) => "<tr>" + td(esc(CHAIN_NAMES[x.chain] || humanCode(x.chain))) + td(esc(compact(x.exchange_zro)), "num")
        + td(esc(isNum(x.exchange_pct_of_supply) ? fmtPct(x.exchange_pct_of_supply, 0) : "—"), "num") + "</tr>"), { num: [1, 2] })
      + missingLine(arr(oc.missing).map((x) => CHAIN_NAMES[obj(x).chain] || humanCode(obj(x).chain)));
  }

  // ── demand and value ──────────────────────────────────────────────────────
  function atlasCard(d) {
    const a = obj(d.atlas);
    if (!a.status) return "";
    if (a.status === "unavailable") return card(t("at_title"), '<p class="muted">' + esc(t("at_unavailable", { reason: humanCode(a.error_code || a.reason || a.status) })) + "</p>", { key: "atlas", info: "at" });
    const v = obj(a.volume_usd);
    let b = '<div class="big-row"><span class="big">' + esc(fmtUsd(v.d30)) + '</span><span class="cap">' + esc(t("at_vol30")) + "</span></div>";
    const rows = [[t("avg_30d"), isNum(v.d30) ? v.d30 / 30 : null], [t("avg_7d"), isNum(v.d7) ? v.d7 / 7 : null], [t("last_24h"), v.d1]].filter((r) => isNum(r[1]));
    if (rows.length) b += '<div class="cap gap">' + esc(t("at_per_day")) + "</div>" + hbars(rows.map(([k, x]) => [k, x, fmtUsd(x)]), "blue");
    const minis = [[fmtUsd(a.open_interest_usd), t("at_oi"), a.open_interest_usd], [fmtNum(a.traders_24h), t("at_traders"), a.traders_24h], [fmtNum(a.markets), t("at_markets"), a.markets]].filter((m) => isNum(m[2]));
    if (minis.length) b += '<div class="minis">' + minis.map(([val, k]) => '<div class="mini"><b>' + esc(val) + "</b><span>" + esc(k) + "</span></div>").join("") + "</div>";
    let rowsKv = "";
    if (isNum(a.volume_change_7d_vs_prev_pct)) rowsKv += kv(t("at_vs_week"), esc(fmtPct(a.volume_change_7d_vs_prev_pct, 0, true)), toneOf(a.volume_change_7d_vs_prev_pct));
    const burn = obj(a.burn_estimate_30d);
    if (isNum(burn.zro_low) && isNum(burn.zro_high)) rowsKv += kv(t("at_burn"), esc("≤\u00a0" + compact(burn.zro_low) + "–" + fmtZro(burn.zro_high)), "good");
    if (rowsKv) b += '<div class="kvs">' + rowsKv + "</div>";
    const badge = a.source && a.source !== "atlas_rpc" ? [t("at_via", { source: a.source_label || humanCode(a.source) }), "warn"] : null;
    return card(t("at_title"), b, { key: "atlas", info: "at", badge });
  }
  const CHAIN_TONE = { ethereum: "grey", zero_native: "accent" };
  function chainsCard(d) {
    const xs = obj(d.cross_chain_supply), chains = obj(xs.chains), u = obj(d.unlock_calendar);
    const list = Object.keys(chains).map((k) => [k, obj(chains[k])]).map(([k, c]) => [k, isNum(c.total_supply_zro) ? c.total_supply_zro : c.supply_zro]).filter(([, v]) => isNum(v) && v > 0);
    if (!list.length) return "";
    const main = list.filter(([k]) => CHAIN_TONE[k]), rest = list.filter(([k]) => !CHAIN_TONE[k]);
    const restSum = rest.reduce((s, [, v]) => s + v, 0);
    const segs = main.map(([k, v]) => ({ k, v, tone: CHAIN_TONE[k], label: CHAINS[k] || humanCode(k) })).sort((a, b) => b.v - a.v);
    if (rest.length) segs.push({ k: "other", v: restSum, tone: "blue", label: t("ze_others", { n: fmtNum(rest.length) }) });
    const total = segs.reduce((s, x) => s + x.v, 0);
    const describe = segs.map((x) => x.label + " " + fmtZro(x.v)).join(", ");
    let b = '<div class="donut-row">' + donut(segs, compact(total), t("ze_total"), describe)
      + '<div class="lrows">' + segs.map((x) => '<div class="lrow"><span>' + sw(x.tone) + esc(x.label) + '</span><span class="v">' + esc(compact(x.v)) + "</span></div>").join("") + "</div></div>";
    const z = obj(chains.zero_native), tr = obj(xs.zero_native_trend), stake = unscheduled(u, "zero_genesis_staking_release");
    let rows = "";
    if (isNum(z.net_supply_change_24h_zro)) rows += kv(t("ze_24h"), esc(compact(z.net_supply_change_24h_zro, true)), toneOf(z.net_supply_change_24h_zro));
    if (Object.keys(tr).length) rows += kv(t("ze_trend"), trendPair(tr, (v) => compact(v, true), false));
    if (stake && stake.release_at_iso_utc) rows += kv(t("ze_lock"), esc(fmtDay(stake.release_at_iso_utc)));
    if (rows) b += '<div class="kvs">' + rows + "</div>";
    return card(t("ze_title"), b, { key: "zero", info: "ze" });
  }
  function lzCard(d) {
    const lz = obj(d.lz_network), m = obj(lz.messages), vol = obj(lz.volume_usd), cw = obj(obj(d.price_outlook).catalyst_watch), rev = obj(cw.stargate_revenue_usd);
    const bb = obj(obj(d.cex_aggregate).buyback), fp = obj(obj(d.price_outlook).float_pressure);
    let b = "";
    const minis = [[compact(m.d30), t("lz_messages"), m.d30], [fmtUsd(vol.d30), t("lz_volume"), vol.d30]].filter((x) => isNum(x[2]));
    if (minis.length) b += '<div class="minis two">' + minis.map(([val, k]) => '<div class="mini"><b>' + esc(val) + "</b><span>" + esc(k) + "</span></div>").join("") + "</div>";
    const against = (h24, d30, text) => (isNum(h24) && isNum(d30) && d30 > 0 ? [text(h24), (h24 / (d30 / 30) - 1) * 100] : null);
    const vs = [[t("lz_vs_msg"), against(m.h24, m.d30, (x) => fmtNum(x))], [t("lz_vs_vol"), against(vol.h24, vol.d30, (x) => fmtUsd(x))]].filter((x) => x[1]);
    if (vs.length) b += '<div class="cap gap">' + esc(t("lz_vs")) + '</div><div class="kvs flat">' + vs.map(([k, x]) => kv(k, esc(x[0]) + ' <span class="' + (toneOf(Math.round(x[1])) || "muted") + '">(' + esc(fmtPct(x[1], 0, true)) + ")</span>")).join("") + "</div>";
    const day1 = isNum(rev.d24) ? rev.d24 : rev.d1;
    const rows = [[t("avg_30d"), isNum(rev.d30) ? rev.d30 / 30 : null], [t("avg_7d"), isNum(rev.d7) ? rev.d7 / 7 : null], [t("last_24h"), day1]].filter((r) => isNum(r[1]));
    if (rows.length) {
      const trend = { softening: "↘ " + t("trend_softening"), stable: "→ " + t("trend_stable"), rising: "↗ " + t("trend_rising") }[cw.revenue_proxy_trend];
      const trendTone = { softening: "warn", rising: "good" }[cw.revenue_proxy_trend] || "muted";
      b += '<div class="cap gap split-h"><span>' + esc(t("lz_revenue")) + "</span>" + (trend ? '<span class="' + trendTone + '">' + esc(trend) + "</span>" : "") + "</div>" + hbars(rows.map(([k, x]) => [k, x, fmtUsd(x)]), "accent");
    }
    let kvs = "";
    if (isNum(bb.mtd) && !(obj(d.zro_monthly_balance).status === "active")) kvs += kv(t("lz_buyback"), esc(t("lz_buyback_v", { zro: fmtZro(bb.mtd), pct: fmtPct(fp.buyback_mtd_vs_ref_pct, 1, true) })));
    const fees = obj(d.lz_application_fees), w24 = obj(obj(fees.windows)["24h"]);
    // A chain whose read failed in the latest run (not just unfinished at the cut-off) keeps every
    // window incomplete; say so instead of "being collected" (audit 2026-12-21, P4: BSC in every run).
    const feeErrors = obj(fees.errors);
    const failing = Object.keys(feeErrors).filter((k) => feeErrors[k] !== "pending_at_cutoff").sort()
      .map((k) => CHAIN_NAMES[k] || k);
    const feesNote = failing.length ? t("lz_fees_failing", { chains: failing.join(", ") }) : t("lz_fees_wait");
    // Chains the tracker leaves out on purpose (BNB Smart Chain since 2026-12-21): the total omits them.
    const excluded = Object.keys(obj(fees.excluded_chains)).sort().map((k) => CHAIN_NAMES[k] || k);
    const feesValue = esc(fmtUsd(w24.known_usd)) + (excluded.length ? ' <span class="muted">' + esc(t("lz_fees_excl", { chains: excluded.join(", ") })) + "</span>" : "");
    if (fees.status) kvs += kv(t("lz_fees"), w24.complete && isNum(w24.known_usd) ? feesValue : '<span class="muted">' + esc(feesNote) + "</span>");
    if (kvs) b += '<div class="kvs">' + kvs + "</div>";
    return b ? card(t("lz_title"), b, { key: "lz", info: "lz" }) : "";
  }

  const APP_NAMES = { etherfi: "ether.fi", "o1-exchange": "o1.exchange", "usdt0": "USDT0" };
  const appName = (id) => APP_NAMES[id] || String(id || "").split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  function payersCard(d) {
    const f = obj(d.lz_application_fees), w = obj(obj(f.windows)["7d"]), top = arr(w.top).map(obj).filter((x) => isNum(x.known_usd) && isNum(x.fee_pct)).slice(0, 5);
    if (!top.length || !(w.known_usd > 0)) return "";
    const rest = Math.max(0, 100 - top.reduce((s, x) => s + x.fee_pct, 0));
    const rows = top.map((x) => [appName(x.app), x.fee_pct, fmtPct(x.fee_pct, 0)]).concat([[t("pay_other"), rest, fmtPct(rest, 0)]]);
    return card(t("pay_title"), '<div class="big-row"><span class="big">' + esc((w.complete === true ? "" : "≥\u00a0") + fmtUsd(w.known_usd)) + '</span></div><p class="sub">' + esc(t("pay_sub", { n: fmtNum(arr(f.chains).length) })) + "</p>" + hbars(rows, "blue")
      + (w.complete === true ? "" : '<p class="note">' + esc(t("pay_partial_note", { k: fmtNum(w.chain_slots), n: fmtNum(w.expected_chain_slots) })) + "</p>"),
      { key: "payers", info: "pay", badge: w.complete === true ? null : [t("pay_partial"), "warn"] });
  }

  // Companies that prepare a token on LayerZero (ZRO_monitoring zro_new_client_v1, report only). The digest holds only
  // candidates whose issuer was verified; the check here is a second lock, because the page is public.
  const NC_STAGES = { watch: "", strong: "warn", live: "good" }, CLIENTS_SHOWN = 6;
  // "weaker" since ZRO_monitoring v2.36.0: the verifiers only repeat the default of LayerZero.
  const clientStage = (c) => (c.weaker !== true ? chip(t("nc_" + c.stage), NC_STAGES[c.stage])
    : c.stage === "strong" ? chip(t("nc_weaker"), "") : chip(t("nc_" + c.stage), NC_STAGES[c.stage]) + '<span class="sub">' + esc(t("nc_weaker")) + "</span>");
  function clientsCard(d) {
    const x = obj(d.new_clients), part = { key: "clients", info: "nc", cls: "wide" };
    if (!x.status) return "";
    if (x.status === "unavailable" || !Array.isArray(x.candidates)) return card(t("nc_title"), '<p class="muted">' + esc(t("ew_unavailable")) + "</p>", part);
    const rows = x.candidates.map(obj).filter((c) => c.issuer_verified === true && NC_STAGES[c.stage] != null);
    const linkTo = (href, text) => { const url = safeUrl(href); return url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(text) + "</a>" : esc(text); };
    const names = (list) => arr(list).map((n) => (/^0x[0-9a-f]{40}$/.test(n) ? n.slice(0, 8) + "…" : String(n))).join(", ") || "—";
    const body = rows.map((c) => {
      const issuer = obj(c.issuer), move = obj(c.first_transfer), said = obj(c.announcement);
      const token = /^0x[0-9a-f]{40}$/.test(c.token || "") ? "https://etherscan.io/token/" + c.token : null;
      const moved = move.iso_utc ? esc(fmtDay(move.iso_utc)) + '<span class="sub">' + esc([isNum(move.amount) ? fmtNum(move.amount, move.amount < 100 ? 2 : 0) + " " + (c.symbol || "") : "",
        t(move.direction === "in" ? "nc_in" : "nc_out", { network: move.network || "—" })].filter(Boolean).join(" ")) + "</span>" : esc(t("nc_no_transfer"));
      return "<tr>" + td("<b>" + linkTo(token, c.symbol || c.name || "—") + "</b>" + (c.name && c.name !== c.symbol ? " " + esc(c.name) : "")
          + '<span class="sub">' + linkTo(issuer.url, t("nc_issuer", { name: issuer.issuer || "—", date: fmtDay(issuer.checked_date) })) + "</span>")
        + td(clientStage(c)) + td(esc(fmtDay(c.deployed_iso_utc))) + td(esc(names(c.verifiers))) + td(esc(names(c.networks))) + td(moved)
        + td(said.announced === true ? linkTo(said.source, fmtDay(said.date)) : esc(t("nc_not_known"))) + "</tr>";
    });
    const head = [t("nc_token"), t("nc_stage"), t("nc_deployed"), t("nc_verifiers"), t("nc_networks"), t("nc_transfer"), t("nc_announced")], rest = body.slice(CLIENTS_SHOWN);
    return card(t("nc_title"), '<p class="sub">' + esc(t("nc_note")) + "</p>"
      + (body.length ? table(head, body.slice(0, CLIENTS_SHOWN)) + (rest.length ? '<details class="more"><summary>' + esc(t("ev_more", { n: fmtNum(rest.length) })) + "</summary>" + table(head, rest) + "</details>" : "")
        : '<p class="muted">' + esc(t("nc_none")) + "</p>")
      + (x.missing || x.status !== "active" ? '<p class="warn-text">' + esc(t("nc_gap")) + "</p>" : ""), part);
  }

  // ── market ────────────────────────────────────────────────────────────────
  function depthCard(d) {
    const x = obj(d.market_depth), rows = arr(x.venues).map(obj).filter((r) => isNum(r.bid_usd) && isNum(r.ask_usd)), usual = obj(x.usual), part = { key: "depth", info: "dp" };
    if (!rows.length || !isNum(x.bid_usd) || !isNum(x.ask_usd)) return x.status ? unread(t("dp_title"), part) : "";
    const buy = fmtUsd(x.bid_usd), sell = fmtUsd(x.ask_usd);
    return card(t("dp_title"), '<div class="big-row"><span class="big">' + esc(buy) + '</span><span class="cap">'
      + esc(isNum(usual.bid_usd) && isNum(usual.bid_change_pct) ? t("dp_usual", { usd: fmtUsd(usual.bid_usd), pct: fmtPct(usual.bid_change_pct, 0, true) }) : t("dp_collecting")) + "</span></div>"
      + '<p class="sub">' + esc(t("dp_sub", { r: fmtPct(x.range_pct, 0), n: fmtNum(rows.length) })) + "</p>"
      + '<div class="split" role="img" aria-label="' + esc(t("dp_split", { buy, sell })) + '"><i class="good" style="flex:' + Math.round(x.bid_usd) + ' 1 0"></i><i class="bad" style="flex:' + Math.round(x.ask_usd) + ' 1 0"></i></div>'
      + '<div class="axis" aria-hidden="true"><span class="good">' + esc(t("dp_buy", { usd: buy })) + '</span><span class="bad">' + esc(t("dp_sell", { usd: sell })) + "</span></div>"
      + table([t("wm_ex"), t("dp_col_buy"), t("dp_col_sell"), t("dp_col_loss", { usd: fmtUsd(x.sale_usd) })], rows.map((r) => "<tr>" + td(esc(venueList([r.venue]))) + td(esc(fmtUsd(r.bid_usd)), "num") + td(esc(fmtUsd(r.ask_usd)), "num")
        + td(esc(isNum(r.sale_loss_pct) ? fmtPct(r.sale_loss_pct, 2) : "—"), "num") + "</tr>"), { num: [1, 2, 3] })
      + missingLine(arr(x.missing).map((r) => venueList([obj(r).venue]))), part);
  }
  // ZRO against BTC and the Nasdaq 100 future over the same periods, digest.market_context.
  const CONTEXT_PERIODS = ["4h", "24h", "7d", "30d"];
  const periodName = (key) => (key === "4h" ? t("unit_h", { n: 4 }) : t("per_" + key));
  const contextValue = (x) => (x.status === "market_closed" ? t("mc_closed") : x.status === "ok" && isNum(x.change_pct) ? fmtPct(x.change_pct, 1, true) : t("mc_missing"));
  function contextEvents(events) {
    const items = arr(events.items).map(obj).filter((x) => x.title && utcMs(x.time_iso_utc) != null);
    const order = { after_move_started: "mc_ev_after", before_move: "mc_ev_before", unclear: "mc_ev_unclear" };
    const li = (x) => {
      const url = safeUrl(x.url), rows = obj(x.windows), key = ["24h", "4h", "7d", "30d"].find((k) => order[obj(rows[k]).order]);   // 24 h is the period in the headline
      return "<li><b>" + (url ? '<a href="' + esc(url) + '" rel="noopener noreferrer" target="_blank">' + esc(x.title) + "</a>" : esc(x.title)) + '</b><span class="sub">'
        + esc([fmtStamp(x.time_iso_utc), x.source].filter(Boolean).join(" · ")) + "</span>"
        + (key ? '<span class="sub">' + esc(t(order[rows[key].order], { h: periodName(key) })) + "</span>" : "") + "</li>";
    };
    let out = '<div class="cap gap">' + esc(t("mc_events")) + "</div>";
    if (items.length) out += '<ul class="list dated">' + items.slice(0, 3).map(li).join("") + "</ul>";
    else if (events.status === "active") out += '<p class="muted">' + esc(t("mc_ev_none")) + "</p>";
    if (items.length > 3) out += '<details class="more"><summary>' + esc(t("ev_more", { n: fmtNum(items.length - 3) })) + '</summary><ul class="list dated">' + items.slice(3).map(li).join("") + "</ul></details>";
    return out + (events.status === "active" ? "" : '<p class="note">' + esc(t("mc_ev_unread")) + "</p>");
  }
  function contextCard(d) {
    const x = obj(d.market_context), windows = obj(x.windows), nq = obj(x.nq), part = { key: "context", cls: "wide", info: "mc" };
    const rows = CONTEXT_PERIODS.map((key) => ({ key, ...obj(windows[key]) })).filter((r) => obj(r.zro).status);
    if (!rows.some((r) => obj(r.zro).status === "ok")) return x.status ? unread(t("mc_title"), part) : "";
    const day = obj(windows["24h"]), split = obj(day.split), known = split.status === "estimated" && isNum(split.zro_specific_pp);
    let left = "";
    if (isNum(obj(day.zro).change_pct)) {
      left += '<div class="big-row"><span class="big ' + toneOf(day.zro.change_pct) + '">' + esc(fmtPct(day.zro.change_pct, 1, true)) + '</span><span class="cap">'
        + esc(known ? t("mc_head", { h: periodName("24h"), pp: fmtPp(split.zro_specific_pp, 1) }) : periodName("24h")) + "</span></div>";
    }
    if (known) {
      const bars = [["mc_btc", "grey", split.btc_pp], ["mc_nq", "blue", split.nq_pp], ["mc_own", "accent", split.zro_specific_pp]], max = Math.max(...bars.map((b) => Math.abs(b[2] || 0)));
      left += '<div class="hbars">' + bars.map(([name, tone, v]) => {
        const w = isNum(v) && max > 0 ? Math.abs(v) / max * 50 : 0;
        return '<div class="hbar"><span class="k">' + esc(t(name)) + '</span><span class="track mid-track" aria-hidden="true">' + (w > 0 ? '<i class="' + tone + '" style="left:' + (v > 0 ? 50 : 50 - w).toFixed(1) + "%;width:" + w.toFixed(1) + '%"></i>' : "")
          + '</span><span class="v">' + esc(isNum(v) ? fmtPp(v, 1) : contextValue({ status: split.nq_status === "ok" ? "" : split.nq_status })) + "</span></div>";
      }).join("") + "</div>" + (isNum(split.specific_vs_usual) ? '<p class="sub">' + esc(t("mc_usual", { x: fmtNum(split.specific_vs_usual, 1) })) + "</p>" : "");
    }
    const asset = (r, name) => { const a = obj(r[name]); return td(esc(contextValue(a)), "num " + (a.status === "ok" ? toneOf(a.change_pct) : "muted")); };
    const changes = '<div class="cap gap">' + esc(t("mc_changes")) + "</div>" + table([t("mc_period"), "ZRO", "BTC", "Nasdaq 100"],
      rows.map((r) => "<tr>" + td(esc(periodName(r.key))) + asset(r, "zro") + asset(r, "btc") + asset(r, "nq") + "</tr>"), { num: [1, 2, 3] });
    const pp = (v) => (isNum(v) ? (v < 0 ? "−" : v > 0 ? "+" : "") + fmtNum(Math.abs(v), 1) : "—"), beta = (v) => (isNum(v) ? fmtNum(v, 2) : "—");
    const parts = '<div class="cap">' + esc(t("mc_parts")) + "</div>" + table([t("mc_period"), "BTC", "Nasdaq 100", t("mc_own")], rows.map((r) => {
      const p = obj(r.split);
      const fit = p.status === "estimated" ? '<span class="sub">' + esc(t("mc_beta") + ": " + beta(p.beta_btc) + " / " + beta(p.beta_nq) + " · R² " + beta(p.r2)) + "</span>" : "";
      return "<tr>" + td(esc(periodName(r.key)) + fit) + td(esc(pp(p.btc_pp)), "num") + td(esc(pp(p.nq_pp)), "num") + td("<b>" + esc(pp(p.zro_specific_pp)) + "</b>", "num") + "</tr>";
    }), { num: [1, 2, 3] }) + '<p class="note">' + esc(t("mc_note", { date: fmtStamp(x.window_end_iso_utc) })) + "</p>";
    const why = "mc_why_" + nq.closed_reason;
    const state = (nq.market === "closed" && has(why) && nq.last_price_iso_utc ? '<p class="note">' + esc(t("mc_shut", { why: t(why), date: fmtStamp(nq.last_price_iso_utc) })) + "</p>" : "")
      + (nq.status === "ok" && nq.is_future === false ? '<p class="note">' + esc(t("mc_perp")) + "</p>" : "");
    return card(t("mc_title"), '<div class="cols"><div>' + left + changes + state + "</div><div>" + parts + contextEvents(obj(x.events)) + "</div></div>", { ...part, badge: [t("mc_badge")] });
  }
  function marketCards(d) {
    const pi = obj(d.price_intelligence), comp = obj(pi.derivatives_composite), tr = obj(obj(d.trajectories).derivatives);
    const spot = obj(obj(obj(obj(pi.spot_execution).binance).windows)["24h"]);
    const mi = obj(d.market_interpretation), regime = obj(mi.price_regime), hz = obj(obj(obj(d.market_regime_evaluation).aggregates).by_horizon);
    const none = '<p class="muted">' + esc(t("mk_unavailable")) + "</p>";
    let lev = none;
    if (comp.status === "active" && isNum(comp.oi_change_24h_pct)) {
      const x = comp.oi_change_24h_pct, extreme = Math.abs(x) >= OI_EXTREME_PCT;
      lev = '<div class="mid ' + (extreme ? "warn" : "") + '">' + esc(t("mk_oi", { pct: fmtPct(x, 1, true) })) + "</div>"
        + gauge(x, OI_EXTREME_PCT, t("mk_oi_gauge", { pct: fmtPct(x, 1, true), limit: fmtPct(OI_EXTREME_PCT, 0) }))
        + '<p class="sub">' + esc(t("mk_oi_sub", { usd: fmtUsd(comp.open_interest_usd_total), funding: isNum(tr.funding_now_pct) ? fmtPct(tr.funding_now_pct, 3, true) : "—" })) + "</p>";
    }
    let cvd = none;
    if (spot.status === "active" && isNum(spot.cvd_quote_usd)) {
      const buy = isNum(spot.taker_buy_quote_ratio) ? spot.taker_buy_quote_ratio * 100 : null;
      cvd = '<div class="mid ' + toneOf(spot.cvd_quote_usd) + '">' + esc(fmtUsd(spot.cvd_quote_usd, true)) + "</div>";
      if (isNum(buy)) {
        cvd += '<div class="split" role="img" aria-label="' + esc(t("mk_split", { buy: fmtPct(buy, 0), sell: fmtPct(100 - buy, 0) })) + '"><i class="good" style="flex:' + buy.toFixed(2) + ' 1 0"></i><i class="bad" style="flex:' + (100 - buy).toFixed(2) + ' 1 0"></i></div>'
          + '<div class="axis" aria-hidden="true"><span class="good">' + esc(t("mk_buyers", { pct: fmtPct(buy, 0) })) + '</span><span class="bad">' + esc(t("mk_sellers", { pct: fmtPct(100 - buy, 0) })) + "</span></div>";
      }
      if (isNum(spot.quote_volume_usd)) cvd += '<p class="sub">' + esc(t("mk_traded", { usd: fmtUsd(spot.quote_volume_usd) })) + "</p>";
    }
    let reg = none;
    if (regime.status === "active") {
      reg = '<div class="mid">' + esc(label("regime_", regime.regime) || humanCode(regime.regime)) + "</div>";
      // The horizon is a target; the tracker says after how many hours the price was really read (since ZRO_monitoring
      // v2.39.0). Cases without a clear move say nothing about the direction, so they are not counted as misses.
      const horizons = ["2h", "6h", "24h"].map((h) => obj(hz[h])).map((x) => ({ hours: x.median_observed_elapsed_hours, same: x.continuation_count, n: x.continuation_count + x.reversal_count }))
        .filter((x) => isNum(x.hours) && x.n > 0);
      if (horizons.length) {
        reg += '<div class="rings">' + horizons.map((x) => {
          const r = x.same / x.n * 100, hl = "≈\u00a0" + t("unit_h", { n: fmtNum(x.hours, 0) });
          return '<div class="rh">' + ring(r, r > 50 ? "accent" : "grey", fmtPct(r, 0), t("mk_ring", { h: hl, pct: fmtPct(r, 0), n: fmtNum(x.n) }), "mini-ring tick")
            + '<span aria-hidden="true">' + esc(t("mk_ring_cap", { h: hl, n: fmtNum(x.n) })) + "</span></div>";
        }).join("") + "</div>" + '<p class="note">' + esc(t("mk_hit_cap")) + "</p>";
      }
    }
    // The cards of all exchanges replace the two narrow ones, also when nothing could be read: the signal does
    // not fall back to the narrow figures either. Only older digests, without the block, keep them.
    const wide = obj(d.market_sources).status ? widerCards(d) : "";
    if (wide) return wide + '<div class="stackcol">' + depthCard(d) + card(t("mk_regime"), reg, { key: "regime", info: "mk_reg" }) + "</div>";
    return card(t("mk_lev"), lev, { key: "leverage", info: "mk_lev" }) + card(t("mk_cvd"), cvd, { key: "spot", info: "mk_cvd" }) + card(t("mk_regime"), reg, { key: "regime", info: "mk_reg" });
  }

  // ── key dates: a timeline on wide screens, a list on narrow ones ──────────
  const dayMs = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "")); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; };
  function keyDate(x) {
    const p = x.date_precision;
    if (!x.date || p === "undated") return t("dp_undated");
    if (p === "after") return t("dp_after", { date: fmtDay(x.date) });
    if (p === "month") return t("dp_month", { date: fmtMonth(x.date) });
    return fmtDay(x.date);
  }
  const linked = (x, inner) => { const url = safeUrl(x.source_url); return url ? '<a href="' + esc(url) + '" rel="noopener noreferrer" target="_blank" title="' + esc([x.detail, x.source].filter(Boolean).join(" · ")) + '">' + inner + "</a>" : inner; };
  function keyDates(d) {
    const k = obj(d.key_dates), items = arr(k.items).filter((x) => obj(x).title), u = obj(d.unlock_calendar);
    // The day on which staked ZRO unlocks says little without an amount. The tracker measures all ZRO on Zero, not the staked part.
    const release = String(obj(unscheduled(u, "zero_genesis_staking_release")).release_at_iso_utc || "").slice(0, 10), onZero = obj(obj(obj(d.cross_chain_supply).chains).zero_native).total_supply_zro;
    const amountAt = release && isNum(onZero) ? items.find((x) => x.date === release && x.date_precision === "day") : null;
    const amount = (x) => (x === amountAt ? '<span class="tl-amt">' + esc(t("dt_zero", { zro: fmtZro(onZero) })) + "</span>" : "");
    const months = u.status === "vesting_complete" ? [] : trancheMonths(u);
    if (!items.length && months.length < 2) return "";
    const dated = items.filter((x) => x.date && x.date_precision !== "undated" && dayMs(x.date) != null);
    const undated = items.filter((x) => !dated.includes(x));
    const at = (x) => (x.date_precision === "month" ? dayMs(String(x.date).slice(0, 7) + "-15") : dayMs(x.date));
    const run = dayMs(obj(d.meta).run_time_iso_utc);
    const start = Math.min(...[run, months.length ? months[0].getTime() : null, ...dated.map(at)].filter(isNum));
    let end = Math.max(...[months.length ? months[months.length - 1].getTime() : null, ...dated.map((x) => at(x) + (x.date_precision === "after" ? 30 * 864e5 : 0))].filter(isNum), start + 60 * 864e5);
    const pos = (ms) => ((ms - start) / (end - start)) * 100;
    // wide: labels above the axis, alternating rows when they would collide
    const points = dated.filter((x) => x.date_precision !== "after").map((x) => ({ x, p: pos(at(x)) })).sort((a, b) => a.p - b.p);
    const lastInRow = [];
    for (const pt of points) {
      let row = 0;
      while (isNum(lastInRow[row]) && pt.p - lastInRow[row] < 24) row++;
      lastInRow[row] = pt.p; pt.row = row;
    }
    const rowsUsed = Math.max(1, lastInRow.length);
    const align = (p) => (p < 14 ? "al-l" : p > 86 ? "al-r" : "al-c");
    const rowH = amountAt ? 78 : 46;   // a label stands on its line and grows upwards
    let wide = !points.length ? "" : '<div class="tl-labels" style="height:' + (rowsUsed * rowH) + 'px">' + points.map((pt) => '<div class="tl-lab ' + align(pt.p) + '" style="left:' + pt.p.toFixed(2) + "%;bottom:" + ((rowsUsed - 1 - pt.row) * rowH + 10) + 'px">'
      + linked(pt.x, "<b>" + esc(keyDate(pt.x)) + "</b>" + esc(pt.x.title)) + amount(pt.x) + "</div>" + '<span class="tl-stem" style="left:' + pt.p.toFixed(2) + "%;top:" + ((pt.row + 1) * rowH - 8) + 'px"></span>').join("") + "</div>";
    wide += '<div class="tl-axis"><span class="tl-line"></span>' + months.map((dt) => '<span class="tl-tick" style="left:' + pos(dt.getTime()).toFixed(2) + '%"></span>').join("")
      + points.map((pt) => '<span class="tl-mark" style="left:' + pt.p.toFixed(2) + '%"></span>').join("") + "</div>";
    if (months.length) {
      const fmt = new Intl.DateTimeFormat(locale(), { month: "short", day: "numeric", timeZone: "UTC" });
      wide += '<div class="tl-ticks">' + months.map((dt, i) => '<span class="' + align(pos(dt.getTime())) + '" style="left:' + pos(dt.getTime()).toFixed(2) + '%">' + esc(fmt.format(dt)) + (i === 0 ? sr(" " + t("dt_tranche")) : "") + "</span>").join("") + "</div>";
    }
    for (const x of dated.filter((y) => y.date_precision === "after")) {
      const p = pos(at(x));
      wide += '<div class="tl-band-row"><span class="tl-band" style="left:' + p.toFixed(2) + "%;width:" + (100 - p).toFixed(2) + '%"></span></div>'
        + '<div class="tl-band-lab" style="padding-left:' + Math.min(p, 60).toFixed(2) + '%">' + linked(x, "<b>" + esc(keyDate(x)) + "</b> " + esc(x.title)) + "</div>";
    }
    if (months.length > 1) wide = '<p class="cap">' + esc(t("dt_ticks", { n: fmtNum(u.remaining_scheduled_events), date: fmtDay(u.schedule_last_event_iso_utc) })) + "</p>" + wide;
    // narrow: one row per date
    const li = (tone, when, what) => '<li>' + sw(tone) + '<div><div class="cap">' + esc(when) + '</div><div class="strong">' + what + "</div></div></li>";
    let list = "";
    if (months.length > 1) list += li("warn", t("dt_monthly_when", { date: fmtDay(u.schedule_last_event_iso_utc) }), esc(t("dt_monthly_what", { n: fmtNum(u.remaining_scheduled_events) })));
    for (const x of dated.slice().sort((a, b) => at(a) - at(b))) list += li(x.date_precision === "after" ? "blue" : "warn", keyDate(x), linked(x, esc(x.title)) + amount(x));
    for (const x of undated) list += li("grey", t("dp_undated"), linked(x, esc(x.title)));
    const rest = undated.length ? '<p class="tl-undated">' + esc(t("dp_undated")) + ": " + undated.map((x) => linked(x, esc(x.title))).join(" · ") + "</p>" : "";
    return '<article class="card wide" data-card="dates"><div class="tl-h">' + wide + rest + '</div><ul class="tl-v">' + list + "</ul></article>";
  }

  // ── events ────────────────────────────────────────────────────────────────
  const EVENTS_SHOWN = 7;
  function events(d) {
    const e = obj(d.intelligence_events), items = arr(e.items).filter((x) => obj(x).title);
    if (!items.length) return "";
    const li = (x) => {
      const url = safeUrl(x.primary_source), types = arr(x.types);
      const hit = EVENT_AREAS.find(([k]) => types.includes(k));
      const area = hit ? t("area_" + hit[1]) : humanCode(types[0] || "");
      const dir = { BULLISH: "positive", BEARISH: "negative", NEUTRAL_MIXED: "mixed" }[x.sentiment] || "";
      const tone = dir === "positive" ? "good" : dir === "negative" ? "bad" : "grey";
      const high = x.severity === "HIGH" || x.severity === "CRITICAL";
      return '<li><i class="dot ' + tone + '" aria-hidden="true"></i>' + sr((dir ? t("dir_" + dir) : t("dir_unrated")) + (high ? ", " + t("ev_high") : "") + ": ")
        + '<span class="ev-d">' + esc(fmtDay(x.event_date, false)) + '</span><span class="ev-t">' + (url ? '<a href="' + esc(url) + '" rel="noopener noreferrer" target="_blank">' + esc(x.title) + "</a>" : esc(x.title)) + "</span>"
        + '<span class="ev-tags">' + (high ? '<span class="tag hi" aria-hidden="true">' + esc(t("ev_high")) + "</span>" : "") + (area ? '<span class="tag">' + esc(area) + "</span>" : "") + "</span></li>";
    };
    let out = '<ul class="ev">' + items.slice(0, EVENTS_SHOWN).map(li).join("") + "</ul>";
    if (items.length > EVENTS_SHOWN) out += '<details class="more"><summary>' + esc(t("ev_more", { n: fmtNum(items.length - EVENTS_SHOWN) })) + '</summary><ul class="ev">' + items.slice(EVENTS_SHOWN).map(li).join("") + "</ul></details>";
    out += legend([["good", t("dir_positive")], ["bad", t("dir_negative")], ["grey", t("ev_mixed")]]).replace('class="legend"', 'class="legend dots"');
    return '<article class="card wide" data-card="events">' + out + "</article>";
  }

  // ── details (collapsed) ───────────────────────────────────────────────────
  const short = (a) => (typeof a === "string" && a.length > 12 ? a.slice(0, 6) + "…" + a.slice(-4) : a || "");
  const drow = (summary, body, infoKey, infoTitle, vars) => '<div class="drow"><details><summary>' + esc(summary) + "</summary>" + body + "</details>" + info(infoKey, infoTitle || summary, vars) + "</div>";
  // Net balance changes between runs; the tracker cannot see single transfers on Zero.
  function zeroMovements(zb) {
    const mv = obj(zb.movements), w = obj(obj(mv.windows)["7d"]);
    if (!isNum(w.movements)) return "";
    const rows = (Array.isArray(w.largest) ? w.largest : []).map(obj).filter((m) => isNum(m.delta_zro)).slice(0, 5);
    let b = '<div class="cap gap">' + esc(t("d_zero_mv")) + "</div>";
    b += rows.length ? '<ul class="list compact">' + rows.map((m) => "<li><span>" + esc((label("zgroup_", m.group) || humanCode(m.group)) + " · " + short(m.address)) + "</span><span>" + esc(fmtZro(m.delta_zro, true)) + "</span></li>").join("") + "</ul>"
      : '<p class="muted">' + esc(t("d_zero_mv_none")) + "</p>";
    if (w.window_covered !== true && mv.tracking_since_iso_utc) b += '<p class="note">' + esc(t("d_zero_mv_since", { date: localDate(mv.tracking_since_iso_utc) })) + "</p>";
    return b + '<p class="note">' + esc(t("d_zero_mv_note")) + "</p>";
  }
  function details(d) {
    let out = "";
    const nm = obj(d.named_movers_rolling_24h), movers = arr(nm.reducing).concat(arr(nm.adding)).filter((m) => isNum(obj(m).delta));
    const seen = new Set(movers.map((m) => String(m.address || "").toLowerCase()));
    const alerts = arr(d.alerts_detail).filter((a) => a.direction !== "TIER1" && !seen.has(String(a.address || "").toLowerCase()));
    // An exchange moves ZRO between its own wallets all the time, so its wallets come last and carry no severity.
    const venues = new Set(arr(obj(obj(d.cex_aggregate).freshness).wallets).map((x) => String(obj(x).address).toLowerCase()));
    const line = (x, kind, delta) => { const own = x.category === "cex" || venues.has(String(x.address || "").toLowerCase()); return { label: x.label, address: x.address, own, kind: own ? t("d_exchange") : kind, delta }; };
    const lines = movers.map((m) => line(m, t("d_balance"), m.delta))
      .concat(alerts.map((a) => line(a, t("d_alert", { severity: label("sev_", a.severity) || String(a.severity || "").toLowerCase() }), isNum(a.zro) ? (a.direction === "OUT" ? -Math.abs(a.zro) : Math.abs(a.zro)) : null)))
      .sort((a, b) => a.own - b.own || Math.abs(b.delta || 0) - Math.abs(a.delta || 0)).slice(0, 15);
    const sellers = arr(d.new_sellers).filter((s) => isNum(obj(s).total_to_cex)).slice(0, 5);
    if (lines.length || sellers.length) {
      let body = "";
      if (lines.length) body += table([t("d_wallet"), t("d_kind"), t("d_change")], lines.map((m) => "<tr>" + td(esc(m.label) + '<br><span class="muted mono">' + esc(short(m.address)) + "</span>") + td(esc(m.kind)) + td(esc(fmtZro(m.delta, true)), "num " + (m.own ? "" : toneOf(m.delta))) + "</tr>"), { num: [2] })
        + (lines.some((m) => m.own) ? '<p class="note">' + esc(t("d_exchange_note", { card: t("cex_title") })) + "</p>" : "");
      if (sellers.length) body += '<p class="sub strong">' + esc(t("d_new_sellers")) + '</p><ul class="list">' + sellers.map((s) => '<li><span class="mono">' + esc(short(s.address)) + "</span> " + esc(t("d_to_cex", { zro: fmtZro(s.total_to_cex), n: fmtNum(s.num_txs) })) + "</li>").join("") + "</ul>";
      out += drow(t("d_movers", { n: fmtNum(lines.length) }), body, "d_mov");
    }
    const h = obj(d.signal_history), oc = obj(h.outcomes);
    const measured = Object.keys(oc).filter((k) => isNum(obj(obj(oc[k]).d7).n) && oc[k].d7.n > 0).sort((a, b) => oc[b].d7.n - oc[a].d7.n);
    if (h.status === "active" && (measured.length || h.outcomes_first_d7_iso_utc)) {
      let body = "";
      if (measured.length) {
        body += table([t("d_signal"), t("d_med7"), t("d_med30")], measured.map((k) => {
          const a = obj(oc[k].d7), b = obj(oc[k].d30);
          return "<tr>" + td(esc(sigShort(k))) + td(esc(fmtPct(a.median_pct, 1, true)) + ' <span class="muted">(n\u00a0' + esc(fmtNum(a.n)) + ")</span>", "num " + toneOf(a.median_pct))
            + td(esc(fmtPct(b.median_pct, 1, true)) + ' <span class="muted">(n\u00a0' + esc(isNum(b.n) ? fmtNum(b.n) : "0") + ")</span>", "num " + toneOf(b.median_pct)) + "</tr>";
        }), { num: [1, 2] });
      } else body += '<p class="sub">' + esc(t("sig_outcomes_wait", { date: fmtDay(h.outcomes_first_d7_iso_utc) })) + "</p>";
      out += drow(t("d_sig", { date: fmtDay(h.outcomes_since_iso_utc) }), body, "d_sig");
    }
    const t1 = obj(d.tier1_integrity), br = arr(t1.breached).slice().sort((a, b) => (a.drift_pct || 0) - (b.drift_pct || 0));
    if (br.length) {
      const title = t("d_t1", { date: localDate(t1.captured_at), n: fmtNum(br.length) });
      out += drow(title, table([t("d_entity"), t("d_change"), t("d_runs")], br.map((x) => "<tr>" + td(esc(x.entity)) + td(esc(fmtPct(x.drift_pct, 1, true)), "num bad") + td(esc(fmtNum(x.stable_count)), "num") + "</tr>"), { num: [1, 2] })
        + '<p class="note">' + esc(t("d_t1_note")) + "</p>", "d_t1", title, { date: localDate(t1.captured_at) });
    }
    const hc = obj(d.holder_composition), bk = obj(hc.buckets), xs = obj(d.cross_chain_supply);
    const hrows = Object.keys(bk).map((k) => [k, obj(bk[k])]).filter(([, v]) => isNum(v.pct)).sort((a, b) => b[1].pct - a[1].pct);
    const chains = Object.keys(obj(xs.chains)).map((k) => [k, obj(xs.chains[k])]).map(([k, c]) => [k, isNum(c.total_supply_zro) ? c.total_supply_zro : c.supply_zro, c.status]).filter(([, v]) => isNum(v)).sort((a, b) => b[1] - a[1]);
    if (hrows.length || chains.length) {
      const ok = xs.supply_invariant_status === "consistent";
      let body = "";
      if (hrows.length) body += hbars(hrows.map(([k, v]) => [label("bucket_", k) || humanCode(k), clamp(v.pct, 0, 100), fmtPct(v.pct, 1)]), "accent");
      if (chains.length) body += '<ul class="list compact">' + chains.map(([k, v, s]) => "<li><span>" + esc(CHAINS[k] || humanCode(k)) + '</span><span class="' + (s === "ok" ? "muted" : "warn") + '">' + esc(fmtZro(v)) + "</span></li>").join("") + "</ul>";
      out += drow(t("d_holders", { status: xs.supply_invariant_status ? (ok ? t("d_reconciles", { total: fmtZro(xs.global_supply_zro) }) : t("d_not_reconciled")) : "—" }), body + '<p class="note">' + esc(t("d_holders_note")) + "</p>", "d_hold", t("d_holders_title"));
    }
    const zb = obj(d.zero_native_balances), groups = obj(zb.by_group_zro);
    if (zb.status) {
      const status = isNum(zb.addresses_read) && isNum(zb.addresses_total) && zb.addresses_read < zb.addresses_total
        ? t("d_zero_partial", { read: fmtNum(zb.addresses_read), total: fmtNum(zb.addresses_total) }) : t("d_zero_complete", { read: fmtNum(zb.addresses_read) });
      out += drow(t("d_zero", { status }), '<ul class="list compact">' + Object.keys(groups).map((k) => "<li><span>" + esc(label("zgroup_", k) || humanCode(k)) + "</span><span>" + esc(fmtZro(groups[k])) + "</span></li>").join("") + "</ul>"
        + '<p class="note">' + esc(t("d_zero_note")) + "</p>" + zeroMovements(zb), "d_zero");
    }
    const ak = obj(obj(d.github_core).akita), mi = obj(ak.momentum_info);
    if (isNum(ak.commits_7d)) {
      let body = kv(t("d_commits"), esc(fmtNum(ak.commits_7d) + " (" + fmtNum(mi.baseline_7d) + ")"));
      if (isNum(ak.days_since_commit)) body += kv(t("d_last_commit"), esc(t("d_days_ago", { n: fmtNum(ak.days_since_commit) })));
      out += drow(t("d_akita"), '<div class="kvs">' + body + "</div>", "d_ak");
    }
    return out ? '<div class="drows">' + out + "</div>" : "";
  }

  // Cards that say little about the price (audit of 2026-12-30): closed groups, each naming the cards inside.
  function cardGroups(d) {
    const groups = [
      ["grp_signal", "", riskCard(d) + forecastCard(d) + voteCard(d)],
      ["grp_exchanges", "", exchangesCard(d) + tier1Card(d) + sellersCard(d)],
      ["grp_holders", "", whalesCard(d) + moversCard(d) + holdersCard(d)],
      ["grp_trading", "market", marketCards(d)],
      ["sec_value", "two", lzCard(d) + payersCard(d) + atlasCard(d) + chainsCard(d) + clientsCard(d)],
      ["sec_coverage", "", coverageCard(d)],
    ].filter((g) => g[2]);
    return groups.map(([title, grid, body]) => '<details class="grp" data-group="' + title + '"><summary><b>' + esc(t(title)) + '</b><span class="sub">'
      + (body.match(/<h3>.*?<\/h3>/g) || []).map((h) => h.slice(4, -5)).join(", ") + '</span></summary><div class="grp-b"><div class="grid ' + grid + '">' + body + "</div></div></details>").join("");
  }

  // ── page ──────────────────────────────────────────────────────────────────
  function sections(d, nowMs) {
    const m = obj(d.meta);
    return {
      status: header(d, nowMs),
      attention: attention(d, nowMs),
      now: decisionTile(d) + priceTile(d) + unlockTile(d),
      market: contextCard(d),
      balance: balanceCard(d),
      supply: followedCard(d),
      dates: keyDates(d),
      info_dates: info("dt", t("sec_dates")),
      info_events: info("ev", t("sec_events")),
      events: events(d),
      details: cardGroups(d) + details(d),
      version: m.tracker_version ? esc(t("foot_version", { v: m.tracker_version })) : "",
    };
  }

  function setLanguage(language, dict) {
    LANG = LANGUAGES.some((l) => l.code === language) ? language : "en";
    DICT = LANG === "en" ? {} : obj(dict);
  }
  function render(d, language, nowMs, dict) {
    setLanguage(language, dict);
    return sections(d || {}, nowMs);
  }
  function staticText(language, dict) {
    setLanguage(language, dict);
    const out = {};
    for (const k of Object.keys(STRINGS)) out[k] = t(k, intervalVars());
    return out;
  }

  const api = {
    render, staticText, LANGUAGES, STRINGS,
    freshness: (iso, nowMs, language) => { setLanguage(language); return freshness(iso, nowMs); },
    attentionItems: (d, nowMs, language) => { setLanguage(language); return attentionItems(d || {}, nowMs); },
    setSchedule,
    schedule: () => ({ intervalH: runIntervalH, freshMaxAgeH: freshMaxAgeH(), delayedMaxAgeH: delayedMaxAgeH(), info: scheduleInfo }),
    BUY_THRESHOLD, SELL_THRESHOLD,
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.ZroDashboard = api;
})(typeof window !== "undefined" ? window : globalThis);
