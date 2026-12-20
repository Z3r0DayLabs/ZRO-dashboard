/* ZRO Monitor v4 — presentation only.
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

  // Expected spacing of production runs (hours). Since 2026-12-20 the tracker runs every 4 h from
  // the GitHub Actions schedule of ZRO_monitoring/zro-tracker.yml (17 3,7,11,15,19,23 * * * UTC);
  // change this value when that schedule changes.
  const EXPECTED_RUN_INTERVAL_H = 4;
  // GitHub starts scheduled runs late under load (and can drop some), so a run that starts up to
  // about an hour late still counts as on time.
  const SCHEDULE_TOLERANCE_H = 1;
  const FRESH_MAX_AGE_H = EXPECTED_RUN_INTERVAL_H + SCHEDULE_TOLERANCE_H;
  const DELAYED_MAX_AGE_H = 2 * EXPECTED_RUN_INTERVAL_H + SCHEDULE_TOLERANCE_H;
  // Decision v2 selection rule (Z3r0DayLabs/ZRO_monitoring zro_decision_v2.py): BUY needs
  // readiness lower >= 60 with risk upper < 40; SELL needs risk lower >= 60.
  const BUY_THRESHOLD = 60;
  const SELL_THRESHOLD = 60;
  // An open-interest move this large in 24 h is highlighted; smaller moves stay plain text.
  const OI_EXTREME_PCT = 20;
  const TOTAL_SUPPLY_ZRO = 1e9;

  // Languages offered in the switcher, in order. Only languages whose translations were
  // reviewed are listed; English is always first and always complete.
  const LANGUAGES = [{ code: "en", name: "English", locale: "en-US" }];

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
    run_time_future: "run time is in the future",
    run_no: "run #{n}",
    wallets: "wallets {ok}/{total}",
    missing_inputs: "missing: {list}",
    sec_attention: "Needs attention",
    sec_now: "Now",
    sec_dates: "Key dates",
    sec_supply: "Supply and selling pressure",
    sec_value: "Demand and value for ZRO",
    sec_market: "Market · context without proven predictive value",
    sec_events: "Events, last 7\u00a0days",
    sec_details: "Details",
    att_stale: "Data is not current: the last run was {age} ago. Check the tracker's run history.",
    att_supply: "The cross-chain ZRO supply check does not reconcile: {status}.",
    att_unlock_calendar: "The unlock calendar needs a review ({reason}); buying stays blocked until someone verifies the next tranche.",
    att_signal_missing: "The decision signal is not usable for this run: {reason}.",
    att_history: "The decision history could not be loaded or saved: {reason}.",
    sig_title: "Decision signal",
    sig_market: "Market",
    sig_candidate: "Candidate before guards",
    sig_confirm: "Confirmation",
    sig_confirm_runs: "{streak} / {required} runs",
    sig_missing: "Missing inputs",
    sig_ready: "Buy readiness ({path})",
    sig_risk: "Sell risk",
    sig_threshold: "threshold {n}",
    sig_reduce_from: "reduce from {n}",
    sig_blocked: "Buying is blocked by: {list}.",
    sig_history: "Last 30\u00a0days: {list}",
    sig_history_none: "Signal history is not published yet.",
    sig_outcomes: "Median ZRO price change after each signal since {date}, 7\u00a0d / 30\u00a0d:",
    sig_outcome: "{state} {d7} / {d30} (n\u00a0{n7}/{n30})",
    sig_outcomes_wait: "Price outcomes after each signal: collecting (first 7-day results after {date}).",
    sig_note: "Heuristic, not backtested. Decision support, not a trade instruction.",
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
    un_further: "Further tranches",
    un_further_v: "monthly until {date} ({n} incl. this one)",
    un_stake: "Zero staking lock ends",
    un_foundation: "Foundation, outside the schedule",
    un_terms_unknown: "{zro}, release terms unknown",
    un_unavailable: "Unlock calendar unavailable: {reason}.",
    un_complete: "Monthly vesting is complete. Supply now changes through staking issuance and burns.",
    un_reviewed: "Calendar reviewed {date}",
    pr_title: "ZRO price",
    pr_7d30d: "7\u00a0d / 30\u00a0d",
    pr_not_collected: "not collected yet",
    pr_above_low: "{pct} above the low",
    pr_vs: "vs BTC / ETH, 24\u00a0h",
    pr_spark: "ZRO/BTC over the last {n} runs",
    dt_date: "Date",
    dt_what: "What happens",
    dt_source: "Source",
    dp_undated: "Not dated",
    dp_after: "After {date}",
    dp_month: "{date}",
    cex_title: "Exchange balance",
    cex_sub: "{pct} of circulating supply on {n} exchange wallets",
    cex_trend: "Change 7\u00a0d / 30\u00a0d",
    cex_24h: "Change in 24\u00a0h",
    cex_flow: "Net flow, last run",
    cex_note: "Inflow to an exchange is supply risk, not a confirmed sale.",
    cex_wait: "not yet available",
    cex_history: "collecting history",
    t1_title: "Tier 1 outflows by destination, 7\u00a0days",
    t1_dest: "Destination",
    t1_share: "Share",
    t1_cex: "Exchange",
    t1_internal: "Internal transfers",
    t1_bridge: "Bridge to another chain",
    t1_custody: "Custody",
    t1_unresolved: "Unknown",
    t1_total: "Total",
    t1_30d: "Last 30\u00a0days: {zro} in {n} transfers.",
    t1_note: "Planned next step (phase 2): only confirmed outflows to exchanges block buying. “Unknown” is not a sale.",
    t1_unavailable: "Tier 1 outflow data is unavailable in this run ({status}).",
    rs_title: "Repeat sellers",
    rs_sub: "still held by a cohort that has already sent {pct} to exchanges",
    rs_largest: "Largest seller still holds",
    rs_empty: "Nearly empty addresses",
    rs_note: "Addresses that repeatedly sent ZRO to exchanges. A deposit is not a realised sale.",
    wh_title: "Large wallets, 24\u00a0h",
    wh_backed: "Flow backed by exchange transfers",
    wh_unclassified: "Unclassified (uncertainty band)",
    wh_range: "0\u00a0to\u00a0{zro}",
    wh_breadth: "Growing / shrinking",
    wh_breadth_v: "{up} / {down} of {total}",
    wh_explained: "{pct} of the flow is economically explained.",
    wh_incomplete: "The 24-hour window is incomplete.",
    wh_note: "A balance change is not a confirmed buy or sale.",
    bal_title: "Monthly ZRO balance, {month} (estimate)",
    bal_item: "Item",
    bal_zro: "ZRO per month",
    bal_effect: "Effect",
    bal_basis: "Basis",
    bal_up: "adds",
    bal_down: "removes",
    bal_net: "Net change",
    bal_offset: "buybacks and burns offset about {pct} of new supply",
    bal_no_source: "no data source yet",
    at_title: "ATLAS",
    at_vol30: "volume, 30\u00a0days",
    at_7d24h: "7\u00a0days / 24\u00a0h",
    at_vs_week: "vs previous week",
    at_oi: "Open interest",
    at_traders: "Traders 24\u00a0h · markets",
    at_burn: "Burn estimate, 30\u00a0days (upper bound)",
    at_source: "Source: {source}, {time}.",
    at_unavailable: "ATLAS data unavailable in this run ({reason}).",
    ze_title: "Zero",
    ze_sub: "ZRO on Zero · {pct} of total supply",
    ze_24h: "Change in 24\u00a0h",
    ze_trend: "Change 7\u00a0d / 30\u00a0d",
    ze_lock: "Stake locked until",
    ze_note: "Supply on Zero is the genesis allocation outside the bridge reserve. The tracker's whale and exchange view covers Ethereum.",
    lz_title: "LayerZero and Stargate, 30\u00a0days",
    lz_messages: "Messages",
    lz_volume: "Transfer volume",
    lz_revenue: "Stargate revenue",
    lz_buyback: "Stargate buyback this month",
    lz_buyback_v: "{zro} ({pct} vs a typical month)",
    lz_fees: "App fees, 24\u00a0h",
    lz_fees_wait: "being collected, windows incomplete",
    trend_softening: "softening",
    trend_stable: "stable",
    trend_rising: "rising",
    mk_lev: "Leverage (OKX + Gate)",
    mk_oi: "OI {pct} in 24\u00a0h",
    mk_oi_sub: "{usd} · funding {funding}",
    mk_cvd: "Spot CVD 24\u00a0h (Binance)",
    mk_cvd_sub: "buy share {pct}",
    mk_regime: "Regime",
    mk_hit: "historically continued within 24\u00a0h in {pct} of cases (n\u00a0=\u00a0{n})",
    mk_unavailable: "unavailable",
    ev_date: "Date",
    ev_area: "Area",
    ev_event: "Event",
    ev_impact: "Impact",
    sev_high: "high",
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
    d_akita: "Akita progress and price regime hit rate",
    d_commits: "Commits in 7\u00a0days (reference)",
    d_last_commit: "Last commit",
    d_days_ago: "{n}\u00a0days ago",
    d_horizon: "Horizon",
    d_continued: "Continued",
    d_cases: "Cases",
    foot_data: "Data: digest.json from the ZRO Tracker, updated about every {h}\u00a0h. Not financial advice.",
    foot_raw: "Raw digest.json",
    // ── "i" info boxes: what a card shows, where the data comes from, how often it updates ──
    info_label: "About “{title}”: what it shows and where the data comes from",
    info_what: "Shows",
    info_src: "Source",
    info_upd: "Updated",
    info_note: "Keep in mind",
    info_upd_run: "Every tracker run, about every {h}\u00a0h.",
    sig_i_what: "The tracker's rule-based signal: buy, hold or reduce. Two scores drive it: buy readiness (trend or dip path; buying needs 60 or more and low sell risk) and sell risk (reduce from 60). Guards, such as an unlock in the next hours, can block buying. Below: how often each signal appeared in the last 30\u00a0days and the median ZRO price change 7 and 30\u00a0days after it.",
    sig_i_src: "Decision engine zro_decision_v2 in the ZRO Tracker. Inputs: ZRO price and ZRO/BTC, Binance spot buying and selling, large-wallet flows, exchange balances, open interest and funding, unlocks against buybacks, and the unlock calendar. History from the tracker's decision log.",
    sig_i_note: "Heuristic rules, not backtested. A score shown as a range means some inputs are uncertain.",
    un_i_what: "The next or most recent scheduled ZRO vesting unlock: amount, time, share of circulating supply and the range reported by other trackers.",
    un_i_src: "Unlock calendar in the tracker repository (unlock_schedule_v1.json), reviewed by hand. Amount and time as reported by DefiLlama.",
    un_i_upd: "When the calendar is reviewed (date at the bottom); the countdown updates every run.",
    un_i_note: "Amounts are aggregator figures, not confirmed by LayerZero, and sources disagree.",
    pr_i_what: "ZRO price in USD and its change over 24\u00a0h, 7\u00a0d and 30\u00a0d; the ZRO/BTC ratio in satoshi and how far it is above its low of the last 12 runs; ZRO's 24\u00a0h change minus that of BTC and ETH, in percentage points. The line shows ZRO/BTC over the last 12 runs (about 4\u00a0days).",
    pr_i_src: "CoinGecko public API (simple price; 7 and 30\u00a0days from coins/markets).",
    dt_i_what: "Upcoming dates that can change ZRO supply or value, such as the stake unlock, governance votes and the end of vesting.",
    dt_i_src: "Curated list in the tracker repository (dashboard_key_dates_v1.json). Each row links its source.",
    dt_i_upd: "When the list is edited; dates that have passed drop out by themselves.",
    cex_i_what: "ZRO held on tracked exchange wallets on Ethereum and its share of circulating supply; the change over 7 and 30\u00a0days, over 24\u00a0h (percentage points of circulating supply) and since the previous run.",
    cex_i_src: "Balances read on-chain through Ethereum RPC; exchange wallets from the tracker's watchlist; circulating supply from CoinGecko. Trends compare with the tracker's history for the same set of wallets.",
    cex_i_note: "Ethereum only: exchange balances on other chains and on Zero are not included. An inflow is supply risk, not a confirmed sale.",
    t1_i_what: "Where ZRO leaving Tier 1 holders (the largest holders the tracker follows, including custody wallets) went in the last 7\u00a0days: an exchange, another Tier 1 address, a bridge to another chain, custody, or unknown.",
    t1_i_src: "Ethereum ZRO transfers from the tracker's transfer ledger (Etherscan), followed forward transfer by transfer, first in first out, up to a hop limit.",
    t1_i_note: "Report only, no effect on the signal yet. “Bridge” means the tokens left Ethereum; the target chain is not known. “Unknown” is not a sale.",
    rs_i_what: "ZRO still held by addresses that have sent ZRO to exchanges, the share of their original holdings they have already moved, the largest remaining balance, and how many have moved 95\u00a0% or more.",
    rs_i_src: "Addresses the tracker detected sending ZRO to exchange wallets on Ethereum (10,000 ZRO or more in total); their balances are read on-chain every run.",
    rs_i_note: "A deposit to an exchange is not a realised sale.",
    wh_i_what: "Net balance change of the tracked large wallets on Ethereum over 24\u00a0h. The first row counts only flow backed by classified exchange transfers (including a forward to an exchange one hop later); flow without such evidence is shown as an uncertainty band. The last row counts wallets that grew and shrank.",
    wh_i_src: "Tracker watchlist and its Ethereum transfer ledger (Etherscan), with counterparty classification.",
    wh_i_note: "A balance change is not a confirmed buy or sale.",
    bal_i_what: "An estimate of ZRO added to and removed from the market this month: vesting unlock, Zero staking issuance, Stargate buyback, ATLAS fee burn and interop fee burns, and the net change.",
    bal_i_src: "Unlock: the unlock calendar. Staking issuance: 1\u00a0% a year target on an assumed 1\u00a0B base. Buyback: change of the LayerZero buyback wallet observed this month. ATLAS burn: the upper bound from the ATLAS card. Each row shows its basis.",
    bal_i_note: "An estimate, not an audited supply figure. Bought-back ZRO is held, not burned.",
    at_i_what: "Trading on ATLAS, LayerZero's exchange backend on Zero (live since 30\u00a0Nov 2026): volume over 30\u00a0days, 7\u00a0days and 24\u00a0h, current open interest, traders in the last 24\u00a0h and number of markets, and an upper bound for ZRO burned from fees.",
    at_i_src: "ATLAS public market API (atlas.getPlatformStats at api.atlas.layerzero.network); DefiLlama if the API fails.",
    at_i_note: "Burn upper bound = 30-day volume × 0.06\u00a0% base fee × 26–60\u00a0% burn share, at today's ZRO price. Fee discounts are ignored and the burn address is not published, so the real burn is lower or unknown. The weekly trend appears after 7\u00a0days of history.",
    ze_i_what: "ZRO on the Zero chain: the 1\u00a0billion genesis allocation minus what the bridge reserve still holds, its share of total supply, and the change over 24\u00a0h, 7 and 30\u00a0days.",
    ze_i_src: "Reserve contract read through LayerZero's public Zero RPC (chain 33002). Stake-lock date from the unlock calendar.",
    ze_i_note: "Issuance and burns on Zero are not included. The whale and exchange cards cover Ethereum; balances of Tier 1 and exchange addresses on Zero are under Details.",
    lz_i_what: "LayerZero network activity over 30\u00a0days (messages and transfer volume), Stargate revenue over 30\u00a0days with its trend, and fees apps paid for LayerZero messages over the last 24\u00a0h.",
    lz_i_src: "Messages and volume: LayerZero Scan API. Stargate revenue: DefiLlama (fees, stargate-finance). App fees: LayerZero V2 send events on Ethereum, Arbitrum, Base, Optimism, Polygon, Avalanche and BNB Chain, read through public RPCs (Executor and DVN fees in USD).",
    lz_i_note: "Activity is context for ZRO demand; it does not reach ZRO holders while the fee switch is off. App fees are incomplete when a chain fails.",
    mk_lev_i_what: "Open interest in ZRO perpetual futures: its 24\u00a0h change weighted by size, total open interest in USD, and the latest funding rate. A change of 20\u00a0% or more is highlighted.",
    mk_lev_i_src: "OKX and Gate public futures APIs; venues whose data fail validation (currently Binance and Coinbase) are left out. Funding from the first venue with data, in the order Binance, Bybit, OKX.",
    mk_lev_i_note: "Not the whole market.",
    mk_cvd_i_what: "Spot buying minus selling on Binance ZRO/USDT over the last 24\u00a0h, in USD (taker buys minus taker sells), and the buyers' share of traded volume.",
    mk_cvd_i_src: "Binance public market data, 5-minute candles.",
    mk_cvd_i_note: "One exchange only. Taker flow shows who crossed the spread, not who ends up holding.",
    mk_reg_i_what: "A label for the current market state (for example spot selling, absorption or a leveraged rally) and how often past labels were followed by price moving the same way within 24\u00a0h.",
    mk_reg_i_src: "Tracker rules on the 24\u00a0h price change, open interest, Binance spot flow over 2, 6 and 24\u00a0h, Gate liquidations and, for some labels, large-wallet flow and bid and ask depth. Hit rate from the tracker's evaluation log.",
    mk_reg_i_note: "A hit rate near or below 50\u00a0% means the label has no proven predictive value.",
    ev_i_what: "LayerZero and competitor news from the last 7\u00a0days (up to 10 items), with the area it concerns and the recorded impact on ZRO.",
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
    d_zero_i_src: "LayerZero's public Zero RPC; addresses from the tracker's watchlist, up to 250 per run.",
    d_ak_i_what: "Commits in the last 7\u00a0days to LayerZero-Labs/akita (the proving core of Zero) against its usual level, and how often each market-regime label was followed by a move the same way after 2, 6 and 24\u00a0h.",
    d_ak_i_src: "GitHub API, fetched once a day, and the tracker's regime evaluation log.",
  };

  const SIGNALS = {
    BUY: "Buy", STRONG_BUY: "Strong buy", SELL: "Reduce", STRONG_SELL: "Strong reduce", HOLD: "Hold",
    BUY_BLOCKED: "Buy blocked", REVIEW_REQUIRED: "Review required", CONFIRMATION_PENDING: "Awaiting confirmation",
    SIGNAL_UNAVAILABLE: "Unavailable",
  };
  const SIGNAL_TONE = { BUY: "good", STRONG_BUY: "good", SELL: "bad", STRONG_SELL: "bad", HOLD: "neutral", BUY_BLOCKED: "warn",
    REVIEW_REQUIRED: "warn", CONFIRMATION_PENDING: "neutral", SIGNAL_UNAVAILABLE: "muted" };
  const SIGNAL_SHORT = { BUY: "buy", STRONG_BUY: "strong buy", SELL: "reduce", STRONG_SELL: "strong reduce", HOLD: "hold",
    BUY_BLOCKED: "blocked", REVIEW_REQUIRED: "review", CONFIRMATION_PENDING: "awaiting", SIGNAL_UNAVAILABLE: "unavailable" };
  const REASONS = {
    CEX_OVERHANG_UNAVAILABLE: "the 24-hour exchange balance comparison is missing",
    FLOAT_PRESSURE_UNAVAILABLE: "the float pressure estimate is missing",
    PREVIOUS_PRICE_COMPARISON_UNAVAILABLE: "no price comparison with a run 3.5–24.5 h earlier",
    PRIMARY_V2_NOT_PUBLISHED: "the digest has no decision signal",
    PRIMARY_RUN_MISMATCH: "the signal does not belong to this run",
    PRIMARY_POLICY_UNSUPPORTED: "unknown decision policy version",
    NO_DIRECTIONAL_CANDIDATE: "no directional market candidate",
    DECISION_HISTORY_INVALID: "the decision history is invalid",
    DECISION_HISTORY_LOAD_FAILED: "the decision history could not be loaded",
    DECISION_HISTORY_WRITE_FAILED: "the decision history could not be saved",
    DECISION_EVALUATION_FAILED: "the decision evaluation failed",
    TIER1_NEGATIVE_BREACH_REQUIRES_REVIEW: "unresolved Tier 1 outflows (automated review, phase 2)",
    TIER1_TELEMETRY_OR_PERSISTENCE_INCOMPLETE: "incomplete Tier 1 data",
    REVIEW_REGISTER_UNAVAILABLE: "the review register is unavailable",
    TIER1_BREACH_COUNT_UNAVAILABLE: "the Tier 1 breach count is unavailable",
    TIER1_BREACH_DETAILS_REQUIRE_REVIEW: "incomplete Tier 1 breach details",
    CROSSCHAIN_SUPPLY_OR_PERSISTENCE_INCOMPLETE: "incomplete cross-chain supply data",
    SUPPLY_INVARIANT_NOT_CONSISTENT: "cross-chain supply does not reconcile",
    NEAR_TERM_KNOWN_AMOUNT_UNLOCK: "a known unlock within 3 days",
    NEAR_TERM_UNLOCK_AMOUNT_UNKNOWN: "an unlock of unknown size within 3 days",
    UNLOCK_CALENDAR_UNAVAILABLE: "the unlock calendar is unavailable",
    schedule_review_overdue: "review overdue",
    schedule_unavailable: "schedule unavailable",
  };
  const REGIMES = {
    LONG_FLUSH: "Long flush", SHORT_SQUEEZE: "Short squeeze", LEVERAGED_SELL_OFF: "Leveraged sell-off", LEVERAGED_RALLY: "Leveraged rally",
    EARLY_RECOVERY: "Early recovery", ABSORPTION: "Selling-pressure absorption", SPOT_SELLING: "Aggressive spot selling",
    SPOT_ACCUMULATION: "Spot accumulation", THIN_LIQUIDITY_DROP: "Thin-liquidity drop", LEVERAGE_BUILD_DURING_WEAKNESS: "Leverage build during weakness",
    LEVERAGE_BUILD_DURING_STRENGTH: "Leverage build during strength", BALANCED_OR_INDETERMINATE: "Balanced / indeterminate",
  };
  const BUCKETS = { eoa_whale: "Large private wallets", institutions: "Institutions (custody, multisig)", cex: "Exchanges",
    protocol_treasury: "Protocol and treasury", market_maker: "Market makers", other_contract: "Other contracts" };
  // Event register types (ZRO_monitoring intelligence/README.md), in display priority order.
  const EVENT_AREAS = [["VALUE_CAPTURE", "ZRO value"], ["TOKENOMICS", "ZRO value"], ["COMPETITOR_WIN", "Competition"],
    ["COMPETITOR_LOSS", "Competition"], ["MIGRATION_OUT", "Competition"], ["CUSTOMER_LOSS", "Competition"],
    ["ZERO_LAUNCH_EVIDENCE", "Zero"], ["SECURITY_NEGATIVE", "Security"], ["SECURITY_POSITIVE", "Security"],
    ["CUSTOMER_WIN", "Adoption"], ["PARTNERSHIP", "Adoption"], ["PRODUCT_DEPRECATION", "Product"]];
  const CHAINS = { ethereum: "Ethereum", zero_native: "Zero", arbitrum: "Arbitrum", bsc: "BNB Chain", base: "Base", optimism: "Optimism",
    polygon: "Polygon", avalanche: "Avalanche", solana: "Solana" };
  const ZERO_GROUPS = { cex: "Exchanges", tier1_bitgo: "Tier 1, BitGo custody", tier1_cluster: "Tier 1, other wallets" };
  const BALANCE_ITEMS = { unlock: "Unlock", staking_issuance: "Zero staking issuance", stargate_buyback: "Stargate buyback (not burned)",
    atlas_burn: "Burn from ATLAS fees", interop_burn: "Interop Zone fee burn" };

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
  const reason = (code) => REASONS[code] || humanCode(code);
  const sentence = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const signalLabel = (s) => SIGNALS[s] || humanCode(s);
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
      : new Intl.NumberFormat(locale(), { notation: "compact", maximumSignificantDigits: 4 }).format(Math.abs(v));
    return (v < 0 ? "−" : signed && v > 0 ? "+" : "") + body;
  }
  const fmtZro = (v, signed) => (isNum(v) ? compact(v, signed) + "\u00a0ZRO" : "—");
  function fmtUsd(v, signed) {
    if (!isNum(v)) return "—";
    const c = compact(v, signed);
    const sign = /^[+−]/.test(c) ? c[0] : "";
    return sign + "$" + c.replace(/^[+−]/, "");
  }
  function fmtPct(v, digits, signed) {
    if (!isNum(v)) return "—";
    const d = digits == null ? 1 : digits;
    const body = new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(Math.abs(v));
    return (v < 0 ? "−" : signed && v > 0 ? "+" : "") + body + "%";
  }
  const fmtPp = (v, digits) => (isNum(v) ? fmtPct(v, digits == null ? 2 : digits, true).replace("%", "\u00a0pp") : "—");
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
  const chip = (text, tone) => '<span class="chip ' + (tone || "") + '">' + esc(text) + "</span>";
  const row = (k, v, tone) => '<div class="row"><span class="k">' + esc(k) + '</span><span class="v ' + (tone || "") + '">' + v + "</span></div>";
  // "i" box: a native disclosure, so it works by click, tap and keyboard without script.
  const has = (key) => Object.prototype.hasOwnProperty.call(STRINGS, key);
  function info(key, title, vars) {
    if (!has(key + "_i_what")) return "";
    const v = Object.assign({ h: EXPECTED_RUN_INTERVAL_H }, vars || {});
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
      + body + (o.note ? '<p class="note">' + esc(o.note) + "</p>" : "") + "</article>";
  }
  const tileHead = (title, key) => '<div class="tile-h"><div class="tile-k">' + esc(title) + "</div>" + info(key, title) + "</div>";
  function table(head, rows, opts) {
    const o = opts || {};
    return '<div class="tbl-wrap"><table class="tbl' + (o.cls ? " " + o.cls : "") + '"><thead><tr>'
      + head.map((h, i) => "<th" + (o.num && o.num.includes(i) ? ' class="num"' : "") + ">" + esc(h) + "</th>").join("")
      + "</tr></thead><tbody>" + rows.join("") + "</tbody></table></div>";
  }
  const td = (html, cls) => "<td" + (cls ? ' class="' + cls + '"' : "") + ">" + html + "</td>";
  function sparkline(series, tone, label) {
    const pts = arr(series).filter(isNum);
    if (pts.length < 2) return "";
    const min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1;
    const w = 120, h = 32;
    const path = pts.map((v, i) => (i ? "L" : "M") + (i * w / (pts.length - 1)).toFixed(1) + " " + (h - 2 - (v - min) / span * (h - 4)).toFixed(1)).join(" ");
    return '<svg class="spark ' + (tone || "") + '" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" role="img" aria-label="' + esc(label || "") + '"><path d="' + path + '"/></svg>';
  }
  // A 0–100 track with the published score or score interval and the policy threshold.
  function scoreBar(label, s, threshold, thresholdText, tone) {
    const lo = isNum(s.score) ? s.score : s.lower, hi = isNum(s.score) ? s.score : s.upper;
    const value = isNum(s.score) ? fmtNum(s.score, 1) : isNum(lo) && isNum(hi) ? fmtNum(lo, 1) + "–" + fmtNum(hi, 1) : "—";
    const clamp = (x) => Math.max(0, Math.min(100, x));
    const fill = isNum(lo) && isNum(hi)
      ? '<i style="left:' + clamp(lo).toFixed(1) + "%;width:" + Math.max(1.2, clamp(hi) - clamp(lo)).toFixed(1) + '%"></i>' : "";
    return '<div class="score"><div class="score-h"><span>' + esc(label) + "</span><span>" + esc(value) + ' <span class="muted">· ' + esc(thresholdText) + "</span></span></div>"
      + '<div class="score-t ' + (tone || "") + '" aria-hidden="true">' + fill + '<b style="left:' + threshold + '%"></b></div></div>';
  }

  // ── freshness ─────────────────────────────────────────────────────────────
  function freshness(iso, nowMs) {
    const ms = utcMs(iso);
    if (ms == null) return { tone: "warn", label: t("run_time_unknown"), ageH: null };
    const ageH = ((nowMs == null ? Date.now() : nowMs) - ms) / 36e5;
    if (ageH < -0.1) return { tone: "warn", label: t("run_time_future"), ageH };
    const age = fmtNum(Math.max(ageH, 0), 1) + "\u00a0h";
    if (ageH > DELAYED_MAX_AGE_H) return { tone: "bad", label: t("stale", { age }), ageH };
    if (ageH > FRESH_MAX_AGE_H) return { tone: "warn", label: t("delayed", { age }), ageH };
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
    return chip(fr.label, fr.tone) + chip(t("run_no", { n: m.run_number == null ? "—" : m.run_number }), "") + chip(fmtStamp(m.run_time_iso_utc), "")
      + chip("v" + (m.tracker_version || "—"), "")
      + (isNum(m.wallets_ok) && isNum(m.wallets_total) ? chip(t("wallets", { ok: fmtNum(m.wallets_ok), total: fmtNum(m.wallets_total) }), m.wallets_ok < m.wallets_total ? "warn" : "") : "")
      + (missing.length ? chip(t("missing_inputs", { list: missing.join(", ") }), "warn") : "");
  }

  // ── needs attention: only items where someone has to act ──────────────────
  function attentionItems(d, nowMs) {
    const items = [];
    const push = (tone, text) => items.push({ tone, text });
    const fr = freshness(obj(d.meta).run_time_iso_utc, nowMs);
    if (fr.tone !== "good") push(fr.tone, t("att_stale", { age: isNum(fr.ageH) ? fmtNum(fr.ageH, 1) + "\u00a0h" : "—" }));
    const xs = obj(d.cross_chain_supply);
    if (xs.supply_invariant_status && xs.supply_invariant_status !== "consistent") push("bad", t("att_supply", { status: humanCode(xs.supply_invariant_status) }));
    const u = obj(d.unlock_calendar);
    if (u.status === "schedule_unavailable" || u.review_status === "overdue") push("warn", t("att_unlock_calendar", { reason: reason(u.reason || "schedule_unavailable") }));
    const v = decisionApi ? decisionApi.view(d) : { missing: true, reason: "PRIMARY_V2_NOT_PUBLISHED" };
    if (v.missing && v.reason !== "PRIMARY_V2_NOT_PUBLISHED") push("warn", t("att_signal_missing", { reason: reason(v.reason) }));
    const hist = arr(obj(d.decision_support).data_gaps).find((g) => /^DECISION_(HISTORY|EVALUATION)/.test(g));
    if (hist) push("warn", t("att_history", { reason: reason(hist) }));
    return items;
  }
  function attention(d, nowMs) {
    const items = attentionItems(d, nowMs);
    if (!items.length) return "";
    return '<ul class="attention">' + items.map((i) => '<li class="' + i.tone + '">' + esc(i.text) + "</li>").join("") + "</ul>";
  }

  // ── now ───────────────────────────────────────────────────────────────────
  function blockerText(code, d) {
    const u = obj(d.unlock_calendar);
    if (code === "NEAR_TERM_KNOWN_AMOUNT_UNLOCK" && isNum(u.hours_to)) {
      if (u.hours_to >= 0) return "unlock " + t("un_in_h", { n: fmtNum(u.hours_to, 0) });
      return "unlock " + t("un_ago_h", { n: fmtNum(-u.hours_to, 0) });
    }
    return reason(code);
  }
  function historyLine(d) {
    const h = obj(d.signal_history), counts = obj(h.counts);
    const keys = Object.keys(counts).filter((k) => isNum(counts[k]) && counts[k] > 0).sort((a, b) => counts[b] - counts[a]);
    if (h.status !== "active" || !keys.length) return '<p class="note">' + esc(t("sig_history_none")) + "</p>";
    let out = '<p class="note">' + esc(t("sig_history", { list: keys.map((k) => fmtNum(counts[k]) + " × " + (SIGNAL_SHORT[k] || humanCode(k))).join(" · ") })) + "</p>";
    const oc = obj(h.outcomes);
    const measured = Object.keys(oc).filter((k) => isNum(obj(obj(oc[k]).d7).n) && obj(oc[k]).d7.n > 0)
      .sort((a, b) => oc[b].d7.n - oc[a].d7.n).slice(0, 3);
    if (measured.length) {
      out += '<p class="note">' + esc(t("sig_outcomes", { date: fmtDay(h.outcomes_since_iso_utc) })) + " " + measured.map((k) => {
        const a = obj(oc[k].d7), b = obj(oc[k].d30);
        return esc(t("sig_outcome", { state: SIGNAL_SHORT[k] || humanCode(k), d7: fmtPct(a.median_pct, 1, true), d30: fmtPct(b.median_pct, 1, true), n7: fmtNum(a.n), n30: isNum(b.n) ? fmtNum(b.n) : "0" }));
      }).join(" · ") + "</p>";
    } else if (h.outcomes_first_d7_iso_utc) {
      out += '<p class="note">' + esc(t("sig_outcomes_wait", { date: fmtDay(h.outcomes_first_d7_iso_utc) })) + "</p>";
    }
    return out;
  }
  function decisionTile(d) {
    const v = decisionApi ? decisionApi.view(d) : { signal: "SIGNAL_UNAVAILABLE", missing: true, reason: "PRIMARY_V2_NOT_PUBLISHED" };
    const tone = SIGNAL_TONE[v.signal] || "muted";
    let body = "";
    if (v.missing) {
      body += "<p>" + esc(sentence(reason(v.reason)) + ".") + "</p>";
    } else {
      const gaps = arr(v.data_gaps), blockers = arr(obj(v.guardrails).buy_blockers);
      if (v.signal === "SIGNAL_UNAVAILABLE" && gaps.length) body += "<p>" + esc(sentence(gaps.map(reason).join("; ")) + ".") + "</p>";
      if (v.signal !== "SIGNAL_UNAVAILABLE") {
        body += row(t("sig_market"), esc(signalLabel(v.market_signal)));
        if (v.raw_candidate_signal && v.raw_candidate_signal !== v.signal && v.raw_candidate_signal !== v.market_signal) body += row(t("sig_candidate"), esc(signalLabel(v.raw_candidate_signal)));
        const c = obj(v.action_confirmation);
        if (isNum(c.required_runs)) body += row(t("sig_confirm"), esc(t("sig_confirm_runs", { streak: fmtNum(c.streak), required: fmtNum(c.required_runs) })));
        if (gaps.length) body += row(t("sig_missing"), esc(gaps.map(reason).join("; ")), "warn");
      }
      const scores = obj(v.scores), trend = obj(scores.trend_readiness), dip = obj(scores.dip_readiness), risk = obj(scores.market_sell_risk);
      const top = (s) => (isNum(s.score) ? s.score : isNum(s.upper) ? s.upper : -1);
      const best = top(dip) > top(trend) ? ["dip", dip] : ["trend", trend];
      if (Object.keys(best[1]).length || Object.keys(risk).length) {
        body += '<div class="scores">' + scoreBar(t("sig_ready", { path: t("path_" + best[0]) }), best[1], BUY_THRESHOLD, t("sig_threshold", { n: BUY_THRESHOLD }), "ready")
          + scoreBar(t("sig_risk"), risk, SELL_THRESHOLD, t("sig_reduce_from", { n: SELL_THRESHOLD }), "risk") + "</div>";
      }
      if (blockers.length) body += '<p class="warn-text">' + esc(t("sig_blocked", { list: blockers.map((b) => blockerText(b, d)).join("; ") })) + "</p>";
    }
    body += historyLine(d);
    return '<article class="tile tone-' + tone + '" data-tile="decision">'
      + tileHead(t("sig_title"), "sig")
      + '<div class="tile-v">' + esc(signalLabel(v.signal)) + "</div>" + body
      + '<p class="note">' + esc(t("sig_note")) + "</p></article>";
  }

  function unscheduled(u, id) { return arr(u.unscheduled_supply).find((x) => obj(x).id === id) || null; }
  function unlockTile(d) {
    const u = obj(d.unlock_calendar), pr = obj(d.price);
    if (!u.status) return "";
    let title = t("un_next"), value = "—", lines = "", tone = "warn";
    if (u.status === "vesting_complete") {
      title = t("un_latest"); tone = "neutral";
      lines += "<p>" + esc(t("un_complete")) + "</p>";
    } else if (u.status === "schedule_unavailable" || u.status === "schedule_exhausted" || u.status === "current_time_unavailable") {
      lines += '<p class="warn-text">' + esc(t("un_unavailable", { reason: reason(u.reason || u.status) })) + "</p>";
    }
    if (isNum(u.zro) || u.date) {
      value = isNum(u.zro) ? fmtZro(u.zro) : "—";
      if (u.occurred === true) title = u.days_to === 0 ? t("un_today") : t("un_latest");
      const when = u.time_status === "date_only" || !u.unlock_at_iso_utc ? fmtDay(u.date) : fmtStamp(u.unlock_at_iso_utc);
      let rel = "";
      if (isNum(u.hours_to)) rel = u.hours_to >= 0 ? t("un_in_h", { n: fmtNum(u.hours_to, 0) }) : t("un_ago_h", { n: fmtNum(-u.hours_to, 0) });
      else if (isNum(u.days_to) && u.days_to > 0) rel = t("un_in_d", { n: fmtNum(u.days_to) });
      const share = isNum(u.zro) && isNum(pr.circulating_supply) && pr.circulating_supply > 0 ? t("un_share", { pct: fmtPct(u.zro / pr.circulating_supply * 100, 1) }) : "";
      lines += '<p class="sub">' + esc([when, rel, share].filter(Boolean).join(" · ")) + "</p>";
      if (isNum(u.zro_low) && isNum(u.zro_high) && u.zro_low !== u.zro_high) lines += '<p class="sub muted">' + esc(t("un_range", { low: compact(u.zro_low), high: fmtZro(u.zro_high) })) + "</p>";
      if (isNum(u.remaining_scheduled_events) && u.remaining_scheduled_events > 1) lines += row(t("un_further"), esc(t("un_further_v", { date: fmtDay(u.schedule_last_event_iso_utc), n: fmtNum(u.remaining_scheduled_events) })));
    }
    const stake = unscheduled(u, "zero_genesis_staking_release");
    if (stake && stake.release_at_iso_utc) lines += row(t("un_stake"), esc(fmtDay(stake.release_at_iso_utc)));
    const fnd = unscheduled(u, "foundation_locked_until_zero_mainnet");
    if (fnd && isNum(fnd.zro)) lines += row(t("un_foundation"), esc(t("un_terms_unknown", { zro: fmtZro(fnd.zro) })));
    if (u.schedule_last_reviewed_iso_utc) lines += '<p class="note">' + esc(t("un_reviewed", { date: fmtDay(u.schedule_last_reviewed_iso_utc) })) + "</p>";
    return '<article class="tile tone-' + tone + '" data-tile="unlock">'
      + tileHead(title, "un") + '<div class="tile-v">' + esc(value) + "</div>" + lines + "</article>";
  }

  function priceTile(d) {
    const pr = obj(d.price), zb = obj(obj(d.trajectories).zro_btc);
    const tone = toneOf(pr.zro_change_24h_pct);
    const series = arr(zb.series).filter(isNum);
    let lines = row("24\u00a0h", esc(fmtPct(pr.zro_change_24h_pct, 2, true)), tone);
    const has7 = isNum(pr.zro_change_7d_pct), has30 = isNum(pr.zro_change_30d_pct);
    lines += row(t("pr_7d30d"), has7 || has30
      ? '<span class="' + toneOf(pr.zro_change_7d_pct) + '">' + esc(fmtPct(pr.zro_change_7d_pct, 1, true)) + '</span> / <span class="' + toneOf(pr.zro_change_30d_pct) + '">' + esc(fmtPct(pr.zro_change_30d_pct, 1, true)) + "</span>"
      : '<span class="muted">' + esc(t("pr_not_collected")) + "</span>");
    lines += row("ZRO/BTC", esc(fmtNum(pr.zro_btc_sat) + "\u00a0sat") + (isNum(zb.off_floor_pct) ? ' <span class="muted">· ' + esc(t("pr_above_low", { pct: fmtPct(zb.off_floor_pct, 0) })) + "</span>" : ""));
    lines += row(t("pr_vs"), esc(fmtPp(pr.outperform_vs_btc_pp) + " / " + fmtPp(pr.outperform_vs_eth_pp)));
    return '<article class="tile tone-' + (tone || "neutral") + '" data-tile="price">'
      + tileHead(t("pr_title"), "pr")
      + '<div class="tile-v">' + esc(isNum(pr.zro_usd) ? "$" + fmtNum(pr.zro_usd, 4) : "—") + sparkline(series, tone, t("pr_spark", { n: series.length })) + "</div>" + lines + "</article>";
  }

  // ── key dates ─────────────────────────────────────────────────────────────
  function keyDate(x) {
    const p = x.date_precision;
    if (!x.date || p === "undated") return t("dp_undated");
    if (p === "after") return t("dp_after", { date: fmtDay(x.date) });
    if (p === "month") return t("dp_month", { date: fmtMonth(x.date) });
    return fmtDay(x.date);
  }
  function keyDates(d) {
    const k = obj(d.key_dates), items = arr(k.items).filter((x) => obj(x).title);
    if (!items.length) return "";
    const rows = items.map((x) => {
      const url = safeUrl(x.source_url);
      const src = (url ? '<a href="' + esc(url) + '" rel="noopener noreferrer" target="_blank">' + esc(x.source || url) + "</a>" : esc(x.source || "—")) + (x.verification ? '<br><span class="muted">' + esc(x.verification) + "</span>" : "");
      return "<tr>" + td(esc(keyDate(x)), "nowrap strong") + td(esc(x.title) + (x.detail ? '<br><span class="muted">' + esc(x.detail) + "</span>" : "")) + td(src, "small") + "</tr>";
    });
    return '<article class="card wide" data-card="dates">' + table([t("dt_date"), t("dt_what"), t("dt_source")], rows, { cls: "dates" }) + "</article>";
  }

  // ── supply and selling pressure ───────────────────────────────────────────
  function trendPair(tr, fmt, invert) {
    const a = obj(tr.d7), b = obj(tr.d30);
    const one = (x) => (x.status === "available" && isNum(x.delta_zro) ? '<span class="' + toneOf(x.delta_zro, invert) + '">' + esc(fmt(x.delta_zro)) + "</span>" : '<span class="muted">' + esc(t("cex_history")) + "</span>");
    return one(a) + " / " + one(b);
  }
  function cexCard(d) {
    const cx = obj(d.cex_aggregate), co = obj(obj(d.trajectories).cex_overhang);
    if (!isNum(cx.total_zro)) return "";
    let b = '<div class="big">' + esc(fmtZro(cx.total_zro)) + '</div><p class="sub muted">' + esc(t("cex_sub", { pct: fmtPct(cx.pct_circulating, 2), n: fmtNum(cx.tracked_hot_wallets) })) + "</p>";
    if (Object.keys(obj(cx.trend)).length) b += row(t("cex_trend"), trendPair(obj(cx.trend), (v) => fmtZro(v, true), true));
    b += row(t("cex_24h"), co.delta_vs_24h_status === "available" ? esc(fmtPp(co.delta_vs_24h_pp, 3)) : '<span class="muted">' + esc(t("cex_wait")) + "</span>", co.delta_vs_24h_status === "available" ? toneOf(co.delta_vs_24h_pp, true) : "");
    b += row(t("cex_flow"), esc(fmtZro(cx.net_flow_run, true)), toneOf(cx.net_flow_run, true));
    return card(t("cex_title"), b, { key: "cex", info: "cex", note: t("cex_note") });
  }
  const T1_CLASSES = [["cex", "t1_cex", "bad"], ["tier1_internal", "t1_internal", ""], ["bridge_out", "t1_bridge", ""], ["custody", "t1_custody", ""], ["unresolved", "t1_unresolved", "warn"]];
  function tier1Card(d) {
    const f = obj(d.tier1_flow);
    if (!f.status) return "";
    const w7 = obj(obj(obj(f.summary).windows)["7d"]), w30 = obj(obj(obj(f.summary).windows)["30d"]), by = obj(w7.by_class_zro);
    if (f.status !== "active" || !isNum(w7.outflow_zro)) return card(t("t1_title"), "<p class=\"muted\">" + esc(t("t1_unavailable", { status: humanCode(f.error_code || f.status) })) + "</p>", { key: "tier1", info: "t1" });
    const total = w7.outflow_zro;
    const share = (v) => (isNum(v) && total > 0 ? v / total * 100 : null);
    let bar = '<div class="stack" aria-hidden="true">';
    for (const [k, , tone] of T1_CLASSES) { const s = share(by[k]); if (isNum(s) && s > 0) bar += '<i class="' + (tone || "plain") + '" style="width:' + s.toFixed(2) + '%"></i>'; }
    bar += "</div>";
    const rows = T1_CLASSES.filter(([k]) => isNum(by[k])).map(([k, label, tone]) => "<tr>" + td(esc(t(label)), tone) + td(esc(compact(by[k])), "num") + td(esc(fmtPct(share(by[k]), 0)), "num") + "</tr>");
    rows.push('<tr class="total">' + td(esc(t("t1_total"))) + td(esc(compact(total)), "num") + td(esc(total > 0 ? "100%" : "—"), "num") + "</tr>");
    let b = bar + table([t("t1_dest"), "ZRO", t("t1_share")], rows, { num: [1, 2] });
    if (isNum(w30.outflow_zro)) b += '<p class="note">' + esc(t("t1_30d", { zro: fmtZro(w30.outflow_zro), n: fmtNum(w30.items) })) + "</p>";
    return card(t("t1_title"), b, { cls: "wide", key: "tier1", info: "t1", note: t("t1_note") });
  }
  function sellersCard(d) {
    const se = obj(obj(d.price_outlook).seller_exhaustion);
    if (!isNum(se.total_remaining_zro)) return "";
    let b = '<div class="big">' + esc(fmtZro(se.total_remaining_zro)) + '</div><p class="sub muted">' + esc(t("rs_sub", { pct: fmtPct(se.total_pct_distributed, 1) })) + "</p>";
    b += row(t("rs_largest"), esc(fmtZro(se.main_seller_remaining_zro)));
    b += row(t("rs_empty"), esc(fmtNum(se.sellers_near_empty)));
    return card(t("rs_title"), b, { key: "sellers", info: "rs", note: t("rs_note") });
  }
  function whalesCard(d) {
    const fb = obj(d.flow_breadth), br = obj(fb.breadth_holders), wq = obj(obj(d.market_interpretation).whale_flow_quality);
    let b = "";
    if (fb.status === "active") {
      if (isNum(wq.directional_classified_net_whale_flow_24h_zro)) b += row(t("wh_backed"), esc(fmtZro(wq.directional_classified_net_whale_flow_24h_zro, true)), toneOf(wq.directional_classified_net_whale_flow_24h_zro));
      if (isNum(wq.unclassified_net_whale_flow_24h_zro)) {
        const u = wq.unclassified_net_whale_flow_24h_zro;
        b += row(t("wh_unclassified"), esc(u === 0 ? fmtZro(0) : t("wh_range", { zro: fmtZro(u, true) })), "muted");
      }
      b += row(t("wh_breadth"), esc(t("wh_breadth_v", { up: fmtNum(br.accumulating), down: fmtNum(br.distributing), total: fmtNum(br.total) })));
      if (isNum(wq.classified_abs_flow_pct)) b += '<p class="note">' + esc(t("wh_explained", { pct: fmtPct(wq.classified_abs_flow_pct, 0) })) + "</p>";
    } else b = '<p class="muted">' + esc(t("wh_incomplete")) + "</p>";
    return card(t("wh_title"), b, { key: "whales", info: "wh", note: t("wh_note") });
  }

  // ── demand and value ──────────────────────────────────────────────────────
  function balanceCard(d) {
    const m = obj(d.zro_monthly_balance), items = arr(m.items).filter((x) => obj(x).id);
    if (m.status !== "active" || !items.length) return "";
    const rows = items.map((x) => {
      const amount = isNum(x.zro) ? (x.estimate ? "≈\u00a0" : "") + compact(x.zro)
        : isNum(x.zro_low) && isNum(x.zro_high) ? compact(x.zro_low) + "–" + compact(x.zro_high) : "—";
      const known = isNum(x.zro) || isNum(x.zro_high);
      const effect = !known ? "" : x.effect === "increase" ? '<span class="bad">' + esc(t("bal_up")) + "</span>" : x.effect === "decrease" ? '<span class="good">' + esc(t("bal_down")) + "</span>" : "";
      return "<tr>" + td(esc(BALANCE_ITEMS[x.id] || x.label || humanCode(x.id))) + td(esc(amount), "num") + td(effect) + td(esc(known ? x.basis || "—" : t("bal_no_source")), "small muted") + "</tr>";
    });
    const net = obj(m.net);
    if (isNum(net.zro)) {
      rows.push('<tr class="total">' + td(esc(t("bal_net"))) + td(esc("≈\u00a0" + compact(net.zro, true)), "num") + td(net.zro > 0 ? '<span class="bad">' + esc(t("bal_up")) + "</span>" : '<span class="good">' + esc(t("bal_down")) + "</span>")
        + td(isNum(net.offset_pct) ? esc(t("bal_offset", { pct: fmtPct(net.offset_pct, 1) })) : "", "small") + "</tr>");
    }
    return card(t("bal_title", { month: fmtMonth(m.month) }), table([t("bal_item"), t("bal_zro"), t("bal_effect"), t("bal_basis")], rows, { num: [1] }), { cls: "wide", key: "balance", info: "bal", note: m.note || null });
  }
  function atlasCard(d) {
    const a = obj(d.atlas);
    if (!a.status) return "";
    if (a.status === "unavailable") return card(t("at_title"), '<p class="muted">' + esc(t("at_unavailable", { reason: humanCode(a.error_code || a.reason || a.status) })) + "</p>", { key: "atlas", info: "at" });
    const v = obj(a.volume_usd);
    let b = '<div class="big">' + esc(fmtUsd(v.d30)) + '</div><p class="sub muted">' + esc(t("at_vol30")) + "</p>";
    b += row(t("at_7d24h"), esc(fmtUsd(v.d7) + " / " + fmtUsd(v.d1)));
    if (isNum(a.volume_change_7d_vs_prev_pct)) b += row(t("at_vs_week"), esc(fmtPct(a.volume_change_7d_vs_prev_pct, 0, true)), toneOf(a.volume_change_7d_vs_prev_pct));
    if (isNum(a.open_interest_usd)) b += row(t("at_oi"), esc(fmtUsd(a.open_interest_usd)));
    if (isNum(a.traders_24h) || isNum(a.markets)) b += row(t("at_traders"), esc(fmtNum(a.traders_24h) + " · " + fmtNum(a.markets)));
    const burn = obj(a.burn_estimate_30d);
    if (isNum(burn.zro_low) && isNum(burn.zro_high)) b += row(t("at_burn"), esc(compact(burn.zro_low) + "–" + fmtZro(burn.zro_high)));
    b += '<p class="note">' + esc(t("at_source", { source: a.source_label || humanCode(a.source), time: fmtStamp(a.as_of_iso_utc) })) + "</p>";
    return card(t("at_title"), b, { key: "atlas", info: "at" });
  }
  function zeroCard(d) {
    const z = obj(obj(obj(d.cross_chain_supply).chains).zero_native), u = obj(d.unlock_calendar);
    if (!isNum(z.total_supply_zro)) return "";
    let b = '<div class="big">' + esc(fmtZro(z.total_supply_zro)) + '</div><p class="sub muted">' + esc(t("ze_sub", { pct: fmtPct(z.total_supply_zro / TOTAL_SUPPLY_ZRO * 100, 1) })) + "</p>";
    if (isNum(z.net_supply_change_24h_zro)) b += row(t("ze_24h"), esc(fmtZro(z.net_supply_change_24h_zro, true)), toneOf(z.net_supply_change_24h_zro));
    const tr = obj(obj(d.cross_chain_supply).zero_native_trend);
    if (Object.keys(tr).length) b += row(t("ze_trend"), trendPair(tr, (v) => fmtZro(v, true), false));
    const stake = unscheduled(u, "zero_genesis_staking_release");
    if (stake && stake.release_at_iso_utc) b += row(t("ze_lock"), esc(fmtDay(stake.release_at_iso_utc)));
    return card(t("ze_title"), b, { key: "zero", info: "ze", note: t("ze_note") });
  }
  function lzCard(d) {
    const lz = obj(d.lz_network), m = obj(lz.messages), vol = obj(lz.volume_usd), cw = obj(obj(d.price_outlook).catalyst_watch), rev = obj(cw.stargate_revenue_usd);
    const bb = obj(obj(d.cex_aggregate).buyback), fp = obj(obj(d.price_outlook).float_pressure);
    let b = "";
    if (isNum(m.d30)) b += row(t("lz_messages"), esc(compact(m.d30)));
    if (isNum(vol.d30)) b += row(t("lz_volume"), esc(fmtUsd(vol.d30)));
    if (isNum(rev.d30)) {
      const trend = { softening: t("trend_softening"), stable: t("trend_stable"), rising: t("trend_rising") }[cw.revenue_proxy_trend];
      b += row(t("lz_revenue"), esc(fmtUsd(rev.d30) + (trend ? " · " + trend : "")));
    }
    if (isNum(bb.mtd) && !(obj(d.zro_monthly_balance).status === "active")) b += row(t("lz_buyback"), esc(t("lz_buyback_v", { zro: fmtZro(bb.mtd), pct: fmtPct(fp.buyback_mtd_vs_ref_pct, 1, true) })));
    const fees = obj(d.lz_application_fees), w24 = obj(obj(fees.windows)["24h"]);
    if (fees.status) b += row(t("lz_fees"), w24.complete && isNum(w24.known_usd) ? esc(fmtUsd(w24.known_usd)) : '<span class="muted">' + esc(t("lz_fees_wait")) + "</span>");
    return b ? card(t("lz_title"), b, { key: "lz", info: "lz" }) : "";
  }

  // ── market (one card) ─────────────────────────────────────────────────────
  function marketCard(d) {
    const pi = obj(d.price_intelligence), comp = obj(pi.derivatives_composite), tr = obj(obj(d.trajectories).derivatives);
    const spot = obj(obj(obj(obj(pi.spot_execution).binance).windows)["24h"]);
    const mi = obj(d.market_interpretation), regime = obj(mi.price_regime), h24 = obj(obj(obj(obj(d.market_regime_evaluation).aggregates).by_horizon)["24h"]);
    let lev = '<p class="muted">' + esc(t("mk_unavailable")) + "</p>";
    if (comp.status === "active" && isNum(comp.oi_change_24h_pct)) {
      const extreme = Math.abs(comp.oi_change_24h_pct) >= OI_EXTREME_PCT;
      lev = '<div class="mid ' + (extreme ? "warn" : "") + '">' + esc(t("mk_oi", { pct: fmtPct(comp.oi_change_24h_pct, 1, true) })) + "</div>"
        + '<p class="sub muted">' + esc(t("mk_oi_sub", { usd: fmtUsd(comp.open_interest_usd_total), funding: isNum(tr.funding_now_pct) ? fmtPct(tr.funding_now_pct, 3, true) : "—" })) + "</p>";
    }
    let cvd = '<p class="muted">' + esc(t("mk_unavailable")) + "</p>";
    if (spot.status === "active" && isNum(spot.cvd_quote_usd)) {
      cvd = '<div class="mid ' + toneOf(spot.cvd_quote_usd) + '">' + esc(fmtUsd(spot.cvd_quote_usd, true)) + "</div>"
        + '<p class="sub muted">' + esc(t("mk_cvd_sub", { pct: fmtPct(isNum(spot.taker_buy_quote_ratio) ? spot.taker_buy_quote_ratio * 100 : null, 0) })) + "</p>";
    }
    let reg = '<p class="muted">' + esc(t("mk_unavailable")) + "</p>";
    if (regime.status === "active") {
      reg = '<div class="mid">' + esc(REGIMES[regime.regime] || humanCode(regime.regime)) + "</div>"
        + (isNum(h24.continuation_rate_pct) ? '<p class="sub muted">' + esc(t("mk_hit", { pct: fmtPct(h24.continuation_rate_pct, 0), n: fmtNum(h24.eligible_outcomes) })) + "</p>" : "");
    }
    const col = (k, body, key) => '<div class="col"><div class="col-h"><div class="col-k">' + esc(k) + "</div>" + info(key, k) + "</div>" + body + "</div>";
    return '<article class="card wide" data-card="market"><div class="cols">' + col(t("mk_lev"), lev, "mk_lev") + col(t("mk_cvd"), cvd, "mk_cvd") + col(t("mk_regime"), reg, "mk_reg") + "</div></article>";
  }

  // ── events ────────────────────────────────────────────────────────────────
  function eventImpact(e) {
    const sev = { HIGH: t("sev_high"), CRITICAL: t("sev_high"), MEDIUM: t("sev_medium"), LOW: t("sev_low") }[e.severity] || "";
    const dir = { BULLISH: "positive", BEARISH: "negative", NEUTRAL_MIXED: "mixed" }[e.sentiment] || "";
    const tone = dir === "positive" ? "good" : dir === "negative" ? "bad" : "";
    return '<span class="' + tone + '">' + esc([sev, dir ? t("dir_" + dir) : ""].filter(Boolean).join(" · ") || "—") + "</span>";
  }
  function events(d) {
    const e = obj(d.intelligence_events), items = arr(e.items).filter((x) => obj(x).title);
    if (!items.length) return "";
    const rows = items.map((x) => {
      const url = safeUrl(x.primary_source);
      const types = arr(x.types);
      const hit = EVENT_AREAS.find(([k]) => types.includes(k));
      const area = hit ? hit[1] : humanCode(types[0] || "");
      return "<tr>" + td(esc(fmtDay(x.event_date, false)), "nowrap") + td(esc(area), "nowrap")
        + td(url ? '<a href="' + esc(url) + '" rel="noopener noreferrer" target="_blank">' + esc(x.title) + "</a>" : esc(x.title)) + td(eventImpact(x), "nowrap") + "</tr>";
    });
    return '<article class="card wide" data-card="events">' + table([t("ev_date"), t("ev_area"), t("ev_event"), t("ev_impact")], rows, { cls: "events" }) + "</article>";
  }

  // ── details (collapsed) ───────────────────────────────────────────────────
  const short = (a) => (typeof a === "string" && a.length > 12 ? a.slice(0, 6) + "…" + a.slice(-4) : a || "");
  function details(d) {
    let out = "";
    const nm = obj(d.named_movers_rolling_24h), movers = arr(nm.reducing).concat(arr(nm.adding)).filter((m) => isNum(obj(m).delta));
    const seen = new Set(movers.map((m) => String(m.address || "").toLowerCase()));
    const alerts = arr(d.alerts_detail).filter((a) => a.direction !== "TIER1" && !seen.has(String(a.address || "").toLowerCase()));
    const lines = movers.map((m) => ({ label: m.label, address: m.address, kind: t("d_balance"), delta: m.delta }))
      .concat(alerts.map((a) => ({ label: a.label, address: a.address, kind: t("d_alert", { severity: String(a.severity || "").toLowerCase() }), delta: isNum(a.zro) ? (a.direction === "OUT" ? -Math.abs(a.zro) : Math.abs(a.zro)) : null })))
      .sort((a, b) => Math.abs(b.delta || 0) - Math.abs(a.delta || 0)).slice(0, 15);
    const sellers = arr(d.new_sellers).filter((s) => isNum(obj(s).total_to_cex)).slice(0, 5);
    if (lines.length || sellers.length) {
      out += '<div class="drow"><details><summary>' + esc(t("d_movers", { n: fmtNum(lines.length) })) + "</summary>";
      if (lines.length) out += table([t("d_wallet"), t("d_kind"), t("d_change")], lines.map((m) => "<tr>" + td(esc(m.label) + '<br><span class="muted mono">' + esc(short(m.address)) + "</span>") + td(esc(m.kind)) + td(esc(fmtZro(m.delta, true)), "num " + toneOf(m.delta)) + "</tr>"), { num: [2] });
      if (sellers.length) out += '<p class="sub strong">' + esc(t("d_new_sellers")) + '</p><ul class="list">' + sellers.map((s) => '<li><span class="mono">' + esc(short(s.address)) + "</span> " + esc(t("d_to_cex", { zro: fmtZro(s.total_to_cex), n: fmtNum(s.num_txs) })) + "</li>").join("") + "</ul>";
      out += "</details>" + info("d_mov", t("d_movers", { n: fmtNum(lines.length) })) + "</div>";
    }
    const t1 = obj(d.tier1_integrity), br = arr(t1.breached).slice().sort((a, b) => (a.drift_pct || 0) - (b.drift_pct || 0));
    if (br.length) {
      out += '<div class="drow"><details><summary>' + esc(t("d_t1", { date: localDate(t1.captured_at), n: fmtNum(br.length) })) + "</summary>"
        + table([t("d_entity"), t("d_change"), t("d_runs")], br.map((x) => "<tr>" + td(esc(x.entity)) + td(esc(fmtPct(x.drift_pct, 1, true)), "num bad") + td(esc(fmtNum(x.stable_count)), "num") + "</tr>"), { num: [1, 2] })
        + '<p class="note">' + esc(t("d_t1_note")) + "</p></details>" + info("d_t1", t("d_t1", { date: localDate(t1.captured_at), n: fmtNum(br.length) }), { date: localDate(t1.captured_at) }) + "</div>";
    }
    const hc = obj(d.holder_composition), bk = obj(hc.buckets), xs = obj(d.cross_chain_supply);
    const hrows = Object.keys(bk).map((k) => [k, obj(bk[k])]).filter(([, v]) => isNum(v.pct)).sort((a, b) => b[1].pct - a[1].pct);
    const chains = Object.keys(obj(xs.chains)).map((k) => [k, obj(xs.chains[k])]).map(([k, c]) => [k, isNum(c.total_supply_zro) ? c.total_supply_zro : c.supply_zro, c.status]).filter(([, v]) => isNum(v)).sort((a, b) => b[1] - a[1]);
    if (hrows.length || chains.length) {
      const ok = xs.supply_invariant_status === "consistent";
      out += '<div class="drow"><details><summary>' + esc(t("d_holders", { status: xs.supply_invariant_status ? (ok ? t("d_reconciles", { total: fmtZro(xs.global_supply_zro) }) : t("d_not_reconciled")) : "—" })) + "</summary>";
      if (hrows.length) out += '<div class="bars">' + hrows.map(([k, v]) => '<div class="bar"><span>' + esc(BUCKETS[k] || humanCode(k)) + '</span><span class="bar-t"><i style="width:' + Math.max(0, Math.min(100, v.pct)).toFixed(1) + '%"></i></span><span class="num">' + esc(fmtPct(v.pct, 1)) + "</span></div>").join("") + "</div>";
      if (chains.length) out += '<ul class="list compact">' + chains.map(([k, v, s]) => "<li><span>" + esc(CHAINS[k] || humanCode(k)) + '</span><span class="' + (s === "ok" ? "muted" : "warn") + '">' + esc(fmtZro(v)) + "</span></li>").join("") + "</ul>";
      out += '<p class="note">' + esc(t("d_holders_note")) + "</p></details>" + info("d_hold", t("d_holders", { status: "" }).replace(/\s*\(\)$/, "")) + "</div>";
    }
    const zb = obj(d.zero_native_balances), groups = obj(zb.by_group_zro);
    if (zb.status) {
      const status = isNum(zb.addresses_read) && isNum(zb.addresses_total) && zb.addresses_read < zb.addresses_total
        ? t("d_zero_partial", { read: fmtNum(zb.addresses_read), total: fmtNum(zb.addresses_total) }) : t("d_zero_complete", { read: fmtNum(zb.addresses_read) });
      out += '<div class="drow"><details><summary>' + esc(t("d_zero", { status })) + "</summary>"
        + '<ul class="list compact">' + Object.keys(groups).map((k) => "<li><span>" + esc(ZERO_GROUPS[k] || humanCode(k)) + '</span><span>' + esc(fmtZro(groups[k])) + "</span></li>").join("") + "</ul>"
        + '<p class="note">' + esc(t("d_zero_note")) + "</p></details>" + info("d_zero", t("d_zero", { status })) + "</div>";
    }
    const ak = obj(obj(d.github_core).akita), mi = obj(ak.momentum_info), hz = obj(obj(obj(d.market_regime_evaluation).aggregates).by_horizon);
    const horizons = ["2h", "6h", "24h"].filter((h) => isNum(obj(hz[h]).continuation_rate_pct));
    if (isNum(ak.commits_7d) || horizons.length) {
      out += '<div class="drow"><details><summary>' + esc(t("d_akita")) + "</summary>";
      if (isNum(ak.commits_7d)) {
        out += row(t("d_commits"), esc(fmtNum(ak.commits_7d) + " (" + fmtNum(mi.baseline_7d) + ")"));
        if (isNum(ak.days_since_commit)) out += row(t("d_last_commit"), esc(t("d_days_ago", { n: fmtNum(ak.days_since_commit) })));
      }
      if (horizons.length) out += table([t("d_horizon"), t("d_continued"), t("d_cases")], horizons.map((h) => "<tr>" + td(esc(h)) + td(esc(fmtPct(hz[h].continuation_rate_pct, 1)), "num") + td(esc(fmtNum(hz[h].eligible_outcomes)), "num") + "</tr>"), { num: [1, 2] });
      out += "</details>" + info("d_ak", t("d_akita")) + "</div>";
    }
    return out;
  }

  // ── page ──────────────────────────────────────────────────────────────────
  function sections(d, nowMs) {
    return {
      status: header(d, nowMs),
      attention: attention(d, nowMs),
      now: decisionTile(d) + unlockTile(d) + priceTile(d),
      dates: keyDates(d),
      info_dates: info("dt", t("sec_dates")),
      info_events: info("ev", t("sec_events")),
      supply: cexCard(d) + tier1Card(d) + sellersCard(d) + whalesCard(d),
      value: balanceCard(d) + atlasCard(d) + zeroCard(d) + lzCard(d),
      market: marketCard(d),
      events: events(d),
      details: details(d),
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
    for (const k of Object.keys(STRINGS)) out[k] = t(k, { h: EXPECTED_RUN_INTERVAL_H });
    return out;
  }

  const api = {
    render, staticText, LANGUAGES, STRINGS,
    freshness: (iso, nowMs, language) => { setLanguage(language); return freshness(iso, nowMs); },
    attentionItems: (d, nowMs, language) => { setLanguage(language); return attentionItems(d || {}, nowMs); },
    EXPECTED_RUN_INTERVAL_H, FRESH_MAX_AGE_H, DELAYED_MAX_AGE_H, BUY_THRESHOLD, SELL_THRESHOLD,
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.ZroDashboard = api;
})(typeof window !== "undefined" ? window : globalThis);
