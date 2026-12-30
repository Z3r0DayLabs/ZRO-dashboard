# Changelog

## 2026-12-30 — One card for followed wallets, one for exchanges, and the ZRO on Zero

- Asked for by the owner, the three proposals left from the audit of the cards. Seven cards now stand on top and 19 in the groups under Details. No value was dropped, and the decision signal does not change.
- "Followed large wallets" replaces the card of the wallets probably of FTX/Alameda and the card of two wallets with an unknown owner. Each holder has its own column, and the latest moves of all of them stand in one list by date.
- "ZRO on exchanges" joins the balances on Ethereum, the 24-hour change by exchange and the balances on six other chains. The new headline is their total; when one of the two amounts is missing, there is no total, only the part that was read.
- The key date on which the stake on Zero unlocks (31 March 2027) names how much ZRO is on that chain now, staked and unstaked together. The tracker does not know how much of it is staked, and the text says so.
- Three new texts, three merged explanations and three changed texts in 15 languages, three new tests.

## 2026-12-30 — The page opens with what says most about the price

- Owner's decision after an audit of all 29 cards against the later price of ZRO: eight cards stay on top (signal, price, unlock, market context, monthly balance, two cards of followed wallets, key dates). The other 21 moved to Details, into six closed groups that name their cards. Nothing was deleted, the tracker collects the same data, and the decision signal does not change.
- The price tile has a chart of daily closing prices over three months instead of ZRO/BTC over the last 12 runs (two days). BTC starts at the same height, monthly unlocks and transfers from the followed wallets to exchanges are marked, and the 80 % range of the 7-day test forecast stands below. BTC needs ZRO_monitoring v2.39.0; without it the chart shows ZRO alone.
- Corrected: the regime rings counted cases without a clear move as misses and named 2, 6 and 24 h although the price was read later (now the measured median time; needs ZRO_monitoring v2.39.0). The headline of the open interest card shows the change with and without the exchange that alone decides how it is read. Wallets of exchanges no longer carry an alert in "Movements above threshold", because exchanges move ZRO between their own wallets. The payers card marks an incomplete total as a lower bound. The holders card says that a group also grows when the tracker identifies more wallets.
- 15 new and 6 changed texts in 15 languages, one text removed, three new tests.

## 2026-12-30 — New clients: weaker traces and a shorter list

- Asked for by the owner, ZRO_monitoring v2.36.0 (`weaker` in `digest.new_clients.candidates`): a token whose verifiers only repeat the default setting of LayerZero is labelled "weaker trace" instead of "strong trace". A token that is already in use keeps "in use" and carries the label below it. Digests without the field look as before.
- The card shows the first six tokens; the others open under "more", because the number of verified issuers grows.
- One new text and a longer explanation in 15 languages, one new test.

## 2026-12-30 — Two large wallets with an unknown owner

- Asked for by the owner, ZRO_monitoring v2.37.0 (`digest.watched_wallets`): a new card in "Selling pressure" follows two wallets the same way as the wallets probably of FTX/Alameda: 0xa958…c30d (29M ZRO from a LayerZero fund) and 0x8dab…ac99 (ZRO from LayerZero's initial token distribution, 6.06M sent to Binance on 29 Nov 2026). It shows the balance, the last delivery, the last move and the exchanges it reached.
- Only the origin of the tokens is verified. The card says that the owner is not known and that a transfer to an exchange is a possible sale, not a proven one.
- A new move, also a small test transfer, appears under "Needs attention" for 72 hours. Transfers that could not be read are named, never shown as "no move". Digests without the field show no card.
- The last move and the list of moves are now shared by both wallet cards; the FTX/Alameda card looks as before. 11 new texts in 15 languages, two new tests.

## 2026-12-29 — New LayerZero clients in preparation

- Asked for by the owner, ZRO_monitoring v2.35.0 (`digest.new_clients`): a new card in "Demand and value" lists tokens whose issuer registered a contract with LayerZero on Ethereum: stage, deployment, verifiers, networks, first transfer and the announcement if one is known.
- Only candidates whose token address was found on the page of the issuer are shown, with the sentence "Technical trace, not an announcement of a partnership." The tracker leaves the others out of the public digest, and the card does not show them either.
- Report only, the decision signal does not use it. Digests without the field show no card; blocks that were not read are named.
- 22 new texts in 15 languages, two new tests.

## 2026-12-29 — A signal must hold without the one exchange that decides it

- Since ZRO_monitoring v2.34.0 a signal counts only if it also holds without the exchange that alone decides how open interest is read (owner's decision). The note on the open interest card says so, in 15 languages.

## 2026-12-29 — Price forecast with the Claude signal (test)

- Asked for by the owner, ZRO_monitoring v2.33.0 (`digest.price_forecast`): a new card in "Now" shows the forecast of the ZRO price for 24 h, 7 d and 30 d with an exact price, an 80 % range and the chance of a rise, the test signal that follows from the 7-day chance, and a chart of the forecasts against the real price. A dotted line marks the day from which every forecast was saved before the real price was known.
- The card says that on past data neither the price nor the direction was better than a simple guess, and shows the numbers next to those of the guess. Results of the running test have their own table and are never mixed with past data.
- Report only, the decision signal does not use it. Digests without the field show no card. The horizon is chosen by radio buttons, without script.
- 36 new texts in 15 languages, two new tests.

## 2026-12-28 — Source of the Stargate revenue

- Since ZRO_monitoring v2.31.0 the Stargate revenue comes from the page of Stargate on DefiLlama. The former page was that of the parent LayerZero and has contained the ZRO buyback since 26 December.
- The test of retired content no longer looks for order books: the owner brought them back as market depth, and the first digest with them failed it.

## 2026-12-28 — Market context

- "Market" starts with a new card: how ZRO, BTC and Nasdaq 100 futures moved over the same 4 h, 24 h, 7 d and 30 d, and an estimate of how much of the ZRO move matches BTC, how much the Nasdaq 100 adds and what is specific to ZRO, with betas and R². When the futures do not trade, the card says "market closed", never 0 %; a price that could not be read is "missing". Events with an exact time and a source are placed before or after the start of the move, and an event after it is never named as its trigger. The price tile shows the 24-hour change of BTC and the Nasdaq 100 next to that of ZRO, with its own end time, because the futures prices come delayed and these periods end about half an hour before the run. Needs ZRO_monitoring v2.32.0; older digests show no card.
- 29 new texts in 15 languages, two new tests.

## 2026-12-28 — Wallets probably of FTX/Alameda

- Owner's decision, ZRO_monitoring v2.30.0 (`digest.estate_wallets`): a new card in "Selling pressure" shows the ZRO left in three wallets that most likely belong to the FTX/Alameda estate, the last move with its split by exchange, and the latest nine moves with the share that reached exchanges. Tokens that went back to the wallets are shown as such. The owner is inferred, and the split behind a market maker is an estimate; the card says both. Moves that went to Coinbase Prime are named, because it also stores tokens for clients and a sale is less certain there.
- "Needs attention" reports a move for 72 hours after its last step: a small test transfer first, then the amount that left and what has reached exchanges. It also reports transfers that could not be read, so a gap is not taken for calm.
- Report only, the decision signal does not use it. Digests without the field show no card, an unread balance says so instead of showing zero.
- 23 new texts in 15 languages, three new tests.

## 2026-12-28 — Collected data that was not visible

- Asked for by the owner: data that the tracker collects and that matters must be visible at first glance. "Now" shows what the sell risk consists of and its course over 30 days, how much ZRO is still to be unlocked and who receives it. "Selling pressure" shows the 24-hour change on each exchange, the largest moves of other wallets, who holds the ZRO on Ethereum and the recipients of monthly unlocks. "Demand and value" compares the last 24 hours of LayerZero with the 30-day average and shows who pays for its messages. "Market" adds up the buy and sell orders at most 2 % from the price on Binance, OKX and Coinbase and compares the buy orders with the median of the last seven days. Needs ZRO_monitoring v2.31.0; older digests show no new card, and a published block without values says "not checked".
- "Market" now has the cards of all exchanges for spot trading and open interest, which were under "Data completeness". They replace the two narrow cards (OKX + Gate, Binance), which stay only for digests without `market_sources`. When the exchanges could not be read, the cards say so, as the signal does not fall back to the narrow figures either.
- Inputs missing in a run have names instead of codes ("Open interest", not "oi unavailable").
- 85 new texts in 15 languages, eight new tests.

## 2026-12-28 — 24-hour change on the exchange card

- "On exchanges" said "not yet" in the 24-hour row since 20 December, although the tracker had a validated value in most runs. The card waited for the status "available"; the tracker publishes "active". The row now shows the change in ZRO and in percentage points, and "not yet" only when the tracker has no validated comparison. One new test.

## 2026-12-28 — The cards say what the signal reads

- Prepared for ZRO_monitoring v2.29.0, in which the decision reads all exchanges and six more chains. The cards take it from the data of the run, so digests before that release still show the narrower set: "The signal reads all of them", a list of exchanges, or that the signal could not use the input in this run.
- "Data completeness": once the signal counts all known exchange balances, the row shows their amount instead of a share, because a share of known balances would always be 100 %. Next to it stands how many exchanges trade ZRO and have no known wallet.
- "Open interest by exchange": when the direction of the total depends on one exchange, the card names it and shows the change without it. The 24-hour changes of `market_sources` 1.0.0 are hidden, because that version compared OKX and Gate in USD and the other exchanges in ZRO.
- Ten new texts and three changed texts in 15 languages, one new test. The English text of the spot card and the Italian text of "Repeat sellers" were reworded; both had failed the checks since the digest carries the new data.

## 2026-12-27 — More exchanges, six other chains, repeat sellers that still hold ZRO

- ZRO_monitoring v2.28.0 publishes `digest.market_sources` and `digest.other_chains`. "Data completeness" has three new cards: open interest on up to nine exchanges with its 24-hour change, bought minus sold on eight spot exchanges (Bybit publishes finished days only and is a separate line), and ZRO in exchange wallets on Arbitrum, Optimism, BNB Smart Chain, Polygon, Base and Avalanche. Report only: the decision signal still reads OKX and Gate, Binance ZRO/USDT and Ethereum. The cards name what was not read; a published block without values says "not checked". Older digests show no new card.
- "Repeat sellers" shows the addresses that still hold ZRO and counts the empty ones apart (`seller_exhaustion.by_balance`). A check on 27 December 2026 found that the empty ones are mostly personal deposit addresses at exchanges, so they have nothing left to sell.
- 25 new texts and three changed texts in 15 languages, three new tests.

## 2026-12-26 — Warnings about suspicious inputs

- ZRO_monitoring v2.25.0 adds warnings to `digest.input_coverage`. "Needs attention" reports a transfer of 1M ZRO or more from a followed wallet to one that is not followed, a move split among several such wallets, an exchange whose open interest is missing, and an input that has not changed for unusually long.
- The "Data completeness" card lists what adds no information right now: inputs known to stand still, the number of runs with a BUY block, and the rule that cannot fire in the current version. It also shows the total moved to wallets that are not followed and how often the set of open interest exchanges changed.
- The market share of open interest now compares amounts counted the same way (one side of each position, nine large exchanges). Values with a date are measured every week and expire after 10 days.
- 14 new texts and two changed texts in 15 languages; `cov_oi_changed` is gone.

## 2026-12-26 — Data completeness and official unlock amounts

- ZRO_monitoring v2.24.0 publishes `digest.input_coverage`. A new section "Data completeness" shows what share of each input the tracker sees: the 100 largest wallets, ZRO on exchanges, open interest, spot buying and selling, and the circulating supply figure next to LayerZero's own schedule. A table lists the largest wallets on Ethereum that the tracker does not follow. An input that could not be checked says "not checked" and has no bar. Report only, the decision signal does not use it; digests without the field show no section.
- "Needs attention" now reports a new large wallet outside the tracker's lists, a jump of the circulating supply figure between two runs, an input whose completeness was not checked, and an outdated manual measurement.
- Unlock tile: the amount is 31.25M ZRO a month, calculated from LayerZero's official totals, and the lower DefiLlama figure (without the Foundation) stays as the range. The Foundation row says that its 183M ZRO are unlocked and 100M of them staked instead of "terms unknown"; older digests keep the former row.
- 30 new texts and two changed texts in 15 languages. `app.js` skips a section that a cached, older `index.html` does not have.

## 2026-12-26 — Test signal and market direction apart from the buy block

- Owner's decision, ZRO_monitoring v2.23.0: a new card in "Now" shows the test signal `digest.indicator_vote`, a vote of five price indicators on daily candles under two rules (3 of 5, 4 of 5): the current result and since when it holds, each vote, the votes of the last 90 days, and the average price change in the 7 days after each signal next to all days. The card is marked as a test, the decision signal does not use it. Digests without the field show no card.
- The decision signal card shows the confirmed market direction and the state of buying as two values. `REVIEW_REQUIRED` and `BUY_BLOCKED` only say that buying is blocked, so they no longer hide the direction; the published signal stays visible as a label. Nothing in the signal itself changed. A verified STRONG_SELL stays the headline.
- 22 new texts and one changed text in 15 languages; `sig_market_pill` is gone. Tests for both cards.

## 2026-12-26 — Complete exchange set and DEX in the Tier 1 card

- Owner's decision, ZRO_monitoring v2.22.0: 64 more exchange wallets are tracked, and Tier 1 outflow to DEX contracts counts together with exchanges towards the limit that blocks buying. The Tier 1 card shows the class "DEX" and one line with the sum of both (new keys `t1_dex`, `t1_rule_dex`; older digests keep the exchange-only line). The "i" texts and the blocker text name DEX, and the source text of the exchange card says that wallets come from the tracker's address lists (15 languages).
- The jump of the exchange balance in run #1626 or later comes from the larger wallet set, not from deposits. Trends are computed on the same set, because the tracker restates earlier runs.

## 2026-12-25 — Balance changes on Zero

- The Zero row in "Details" lists the largest balance changes of tracked addresses on Zero in the last 7 days, read from `zero_native_balances.movements` (ZRO_monitoring v2.21.0). They are differences between two runs, single transfers are not visible, and the row says since when it tracks while the 7 days are not complete. Older digests without the field show the row as before.
- The group `bridge_beneficiary` has a name in all 15 languages (it was shown as raw text), and the source text gives the current limit of 500 addresses per run (it said 250).
- Tests: a change, an empty complete window, and a digest without the field.

## 2026-12-23 — Exchange outflow no longer adds to sell risk

- Owner's decision, ZRO_monitoring v2.20.1: confirmed Tier 1 arrivals on exchanges only block buying from the tracker's limit; they do not raise sell risk. The "i" text of the Tier 1 card says so in all 15 languages. Outflow with an unknown destination still only widens the risk range. This replaces the first sentence of the entry below.

## 2026-12-23 — Tier 1 outflow rule for buying

- ZRO_monitoring v2.20.0 replaces the manual Tier 1 review: confirmed arrivals on exchanges within 7 days add to sell risk and block buying from the tracker's limit; outflow with an unknown destination only widens the risk range. The "Now" card names the two new blockers (`TIER1_CONFIRMED_CEX_OUTFLOW`, `TIER1_FLOW_UNAVAILABLE`), and the "i" text of the Tier 1 card no longer says "report only" (15 languages). The text for the former blocker stays for older digests.
- The Tier 1 card adds one line with the amount the rule counts and its limit, read from `decision_support.guardrails.tier1_cex_rule` (new key `t1_rule`). The rule counts by arrival on an exchange, the bar by departure from Tier 1, so the two amounts can differ. Without the field, or without a valid signal of the same run, the line is left out.
- Tests: both blockers, the amount line, and its absence with an older digest. Checked in Chromium with a mock digest (en, sk, de, fr, vi, ja at 390 px, sk at 1280 px): no page errors, no horizontal overflow. The schedule test expected the source file name used before ZRO_monitoring v2.19.1 and failed on the published `schedule.json`; it now expects the current one.

## 2026-12-21 — Runs started by cron-job.org again

- The owner switched the cron-job.org job back on (every 4 hours, 00, 04, 08, 12, 16 and 20 h Bratislava time, first run 2026-12-21 16:00) and had GitHub's schedule removed from ZRO_monitoring (v2.19.1). The run times are now declared in `ZRO_monitoring/scripts/tracker_schedule.py`; `schedule.json` keeps schema `zro_tracker_schedule_v1` and `interval_hours`, so the page needs no code change. README updated.

## 2026-12-21 — App fees without BNB Smart Chain

- Owner's decision (audit P4): the tracker leaves BNB Smart Chain out of the application fees from ZRO_monitoring v2.19.1 on, because its keyless public RPC returns logs for only about the last hour and an 8-hour slot never completes. The digest names the left-out chain in `lz_application_fees.excluded_chains`; when the 24-hour window is complete the row "App fees, 24 h" shows the total followed by "without BNB Smart Chain" (new key `lz_fees_excl`, 15 languages). The "i" source text (`lz_i_src`) lists six chains and says why BNB Chain is not included.
- Test: the label appears with `excluded_chains` and not without it. Checked in Chromium with a mock digest (en, de, vi, ja at 390 px, sk at 1280 px): no page errors, no horizontal overflow.

## 2026-12-21 — App fees name a failing source

- Audit of 2026-12-21 (P4): the LayerZero application-fee reader in ZRO_monitoring failed on BNB Smart Chain in all 15 published digests (#1560 to #1585), so the 24-hour window can never be complete. The row "App fees, 24 h" said "being collected, windows incomplete" every time. It now says "incomplete, source failing: BNB Smart Chain" when the latest run reports an error for a chain other than an unfinished read at the cut-off (`pending_at_cutoff`), and keeps "being collected" otherwise. New text `lz_fees_failing` in all 15 languages; chain keys from the digest map to names (`CHAIN_NAMES`), unknown keys are shown escaped.
- Test: a failing chain, a chain still pending, and an escaped unknown key.

## 2026-12-20 — Run interval from schedule.json

- The owner wants the run schedule recorded only in code. It now lives in `ZRO_monitoring/.github/workflows/zro-tracker.yml` (every 4 hours at minute 17 UTC, with a catch-up check at minute 47), and every production run publishes it here as `schedule.json`. This commit adds the first `schedule.json`, generated from ZRO_monitoring commit f7c4534.
- `dashboard-v5.js` no longer has `EXPECTED_RUN_INTERVAL_H`; `setSchedule()` takes `interval_hours` from `schedule.json`, and the fresh, delayed and stale limits, the footer and the "i" texts follow it. `SCHEDULE_TOLERANCE_H` (1 h) stays. Without a valid `schedule.json` the chip says "schedule unknown" (new text in all 15 languages) instead of guessing.
- `app.js` loads `schedule.json` together with the language file, before `digest.json`. The static footer in `index.html` no longer names an interval.
- Tests: the published `schedule.json` drives the freshness test; new tests for a 6-hour schedule and for missing or invalid files.

## 2026-12-20 — Runs come from cron-job.org again

- GitHub Actions did not start the first slot of its schedule, so cron-job.org starts the tracker again, now every 4 hours (00:00, 04:00, 08:00, 12:00, 16:00, 20:00 Europe/Bratislava). Owner's choice on 2026-12-20. `EXPECTED_RUN_INTERVAL_H` (4) and `SCHEDULE_TOLERANCE_H` (1 h) stay; only comments and README describe the scheduler.

## 2026-12-20 — 15 languages

- The language picker is live with 15 languages: English first, then by total speakers (Ethnologue 2026): Chinese (Simplified), Spanish, French, Portuguese (Brazil), Indonesian, Russian, German, Japanese, Vietnamese, Turkish, Korean, Italian, Czech, Slovak.
- Decision 9 of the approved v4 proposal (native-speaker review before publishing) was replaced by the owner on 2026-12-20: Claude translates and reviews the languages itself.
- Review done: keys and `{placeholders}` identical to English in all 14 files (356 texts each); one glossary per language for unlock, exchange, open interest, funding, buyback, burn, staking, vesting and tranche; back-translation of sample texts, negations and number statements first. Fixed after the review: signal names in French (Achat, Alléger), Spanish, Portuguese, Italian and Indonesian; "trader" in Turkish (the first draft meant "processor"); net supply labels in German, French and Turkish; the Japanese note on zero balances on Zero (the first draft weakened "is not zero").
- Signal names, reasons, blockers, missing inputs, market regimes, holder groups, monthly balance items, event areas, alert severities and units are now text keys (they were English-only maps). Numbers, percentages, currency and dates follow the language (`Intl`).
- Layout: a long value next to a ring (repeat sellers, unlock) moves under the ring instead of running out of the card; this also happened in English at about 1100 px. Chinese, Japanese and Korean no longer break a number from its unit ("2171万"). The Russian ATLAS burn label is shorter.
- The page's `lang` attribute follows the language (`zh-Hans`, `pt-BR`). A translation that fails to load falls back to English; a slow reply for a language the reader already left is ignored.
- English text fix: the price info box said "about 4 days" for the last 12 runs; at a run every 4 hours that is about 2 days. The text now follows `EXPECTED_RUN_INTERVAL_H`.
- Tests: `test_english_is_the_only_published_language` is replaced by checks of the language order, complete files and placeholders, rendering in every language without leaks, no English interface text in other languages, and number formats per language (35 tests).
- Checked locally with Playwright with the published digest and a digest with the tracker v2.19.0 blocks: all 15 languages without script errors or horizontal overflow at 390, 600, 768, 900, 1024, 1100, 1280 and 1440 px, and without text outside its card at 390, 768, 1024 and 1280 px; language switch, stored choice, info box and light theme checked in Russian and Chinese.
- Not translated: tracker data (event and key-date titles, wallet labels, alert texts).

## 2026-12-20 — README in English

- README translated from Slovak to English at the owner's request (all project READMEs in English). Content unchanged; no code or data change.

## 2026-12-20 — Dashboard v5: charts instead of text

- Built from the v5 sketch the owner approved on 2026-12-20 (feedback: too much text, too few graphics). Same content as v4; text is replaced by charts and the explanations sit in the "i" boxes.
- Now: score ranges against the thresholds, buy blockers as lock chips (full reason in the tooltip), a 30-day signal strip, price change pills with a ZRO/BTC area chart, an unlock ring (share of circulating supply) and a strip of the remaining monthly tranches.
- New section "Supply vs demand this month": added and removed ZRO as two bars on one scale, net change and a legend; ranges count at their midpoint, like the tracker's net.
- Selling pressure: exchange share meter, Tier 1 outflows as a stacked bar, repeat sellers as a ring, large-wallet flow around zero with the hatched uncertainty band.
- Demand and value: ATLAS volume per day as bars with open interest, traders and markets; "Where ZRO sits" donut by chain (Ethereum, Zero, other chains) replaces the Zero card; Stargate revenue per day as bars.
- Market: three cards (OI change on a ±20 % scale, spot buyers vs sellers, regime hit rate for 2, 6 and 24 h as rings with a 50 % tick). The regime hit-rate table left Details.
- Key dates: timeline with monthly tranche ticks, linked labels and a dashed "after" band; a list below 700 px. Events: coloured impact dots, "high" tag, first 7 shown, the rest behind "N more".
- Details: new "Price after each signal" row (7 d and 30 d medians with n) moved out of the decision tile.
- Header: status chips next to the theme toggle; missing inputs as a count with the list in the tooltip; tracker version in the footer. Compact numbers use 3 significant digits below 10 million.
- Every chart has a text alternative (`role="img"` with `aria-label`); the events list names the impact for screen readers.
- `dashboard-v4.js` became `dashboard-v5.js`; `tests/test_dashboard_v4.py` became `tests/test_dashboard_v5.py` (29 tests, one new: every chart has a text alternative). 50 text keys that nothing used any more were removed.
- Removed Python cache files (`tests/__pycache__/*.pyc`) that had been committed; `.gitignore` now keeps them out.
- Checked locally with the published digest (run #1570) and a digest with the tracker v2.19.0 blocks, dark and light at 1280 px and dark at 390 px: no script errors, no horizontal overflow.

## 2026-12-20 — Runs every 4 hours

- The tracker now runs every 4 hours from the GitHub Actions schedule of `ZRO_monitoring/zro-tracker.yml` (03:17, 07:17, 11:17, 15:17, 19:17 and 23:17 UTC) instead of every 8 hours from cron-job.org. Asked for by the owner on 2026-12-20.
- `EXPECTED_RUN_INTERVAL_H` is 4. A new `SCHEDULE_TOLERANCE_H` of 1 hour replaces the fixed half hour, because GitHub starts scheduled runs late under load and can drop some: fresh up to 5 h, delayed up to 9 h (one missed run), stale beyond. The footer and the info boxes say "about every 4 h".
- Tests updated for the new thresholds and footer text.

## 2026-12-20 — "i" info boxes

- Every tile, card, market column, Details subsection and the Key dates and Events sections have an "i" button. It opens a short box: what the card shows, where the data comes from (API or file in the tracker), how often it updates and what to keep in mind. Asked for by the owner on 2026-12-20.
- Sources were checked against the tracker code (ZRO_monitoring main 49ac759): CoinGecko, Ethereum RPC and the Etherscan transfer ledger, ATLAS public API with DefiLlama fallback, LayerZero Scan API, DefiLlama Stargate fees, LayerZero public Zero RPC, OKX/Gate/Binance/Bybit public market APIs, GitHub API, and the curated files `unlock_schedule_v1.json`, `dashboard_key_dates_v1.json` and the intelligence register.
- Native `<details>` element, so it works by click, tap and keyboard; `app.js` keeps one box open at a time and closes it on a click elsewhere or Escape. Texts live in `STRINGS` and translate like the rest.
- Tests: 28 (two new: every block has an info box with Shows, Source and Updated; every info text has a source). Checked in dark and light at 1280 and 390 px: boxes stay inside the screen, no script errors.

## 2026-12-20 — Dashboard v4

- New page built from the approved v4 proposal: `index.html` + `app.js` + `dashboard-v4.js`. Order: status line, items that need action, Now (decision signal, next unlock, price), key dates, supply and selling pressure, demand and value for ZRO, one market context card, events, collapsed details.
- English is the default and the only published language. Translations into 14 more languages wait for native-speaker review and are not in this repository; `LANGUAGES` and `i18n/<code>.json` add a reviewed language without code changes elsewhere. A first visit opens in English whatever the browser language.
- Dark theme by default with a Dark/Light toggle stored under `zro-ui-theme`; the stored theme applies before the first paint. The page no longer follows `prefers-color-scheme`.
- Decision tile: score intervals drawn against the policy thresholds (60), buy blockers in words, signal counts and price outcomes over 30 days when the tracker publishes `signal_history`.
- Shown for the first time: Tier 1 outflows by destination (`tier1_flow`), ZRO on Zero with its 24 h change and staking lock date, Zero Tier 1 and exchange balances (`zero_native_balances`, partial), unscheduled supply (Foundation 183M, staking release).
- Ready for tracker v2.19.0 blocks, shown only when present: `atlas`, `zro_monthly_balance`, `signal_history`, `intelligence_events`, `key_dates`, `price.zro_change_7d_pct` / `zro_change_30d_pct`, `cex_aggregate.trend`, `cross_chain_supply.zero_native_trend`.
- Removed: Zero launch thesis and posterior dimensions, regime confidence, V1 indicator, order books, reading guide, and the technical view `legacy.html` with `market-intelligence.js` and `market-intelligence-ui-v1.js`. `dashboard-v3.js` replaced by `dashboard-v4.js`. `decision-support.js` keeps only the run and policy check.
- Timestamps in the reader's time zone with the zone named; numbers in compact form.
- Content-Security-Policy: scripts only from this site, no inline scripts.
- Follow-up the same day: event areas and impact use the tracker register vocabulary (BULLISH/BEARISH/NEUTRAL_MIXED, CUSTOMER_*, COMPETITOR_*, MIGRATION_OUT, ...); events and key dates stack into two lines per row below 760 px; the monthly balance names its column "Effect" (adds/removes) because a buyback reduces the float, not the total supply; signal outcomes name the date they are measured from.
- Tests: `tests/test_dashboard_v4.py` and a reduced `tests/test_decision_support_ui.py` (26 tests) replace the v3, legacy and market add-on tests. Local render of the published run #1570 digest in dark and light at 1280 and 390 px: no script errors; page height 2 191 px on desktop (v3: 4 228 px) and 3 907 px on mobile (v3: 6 905 px).

## 2026-12-18 — Redesigned overview

- `index.html` is a new overview built on `dashboard-v3.js`: decision signal, Zero launch probability and price first; a list of what needs attention; then the thesis, market, network and value capture; details collapsed. Mobile first, SK/EN, light and dark mode.
- The previous dashboard is kept unchanged as `legacy.html` (technical view) and linked from the footer. Its tests now target `legacy.html`.
- Shown for the first time: the posterior review's recommendation (for run #1562: 87 → 85 % for a sustained Akita build stall), cross-chain supply check with per-chain supply, LayerZero application fees, Zero staking, and the historical continuation rate of price regimes.
- Fixed in the overview compared with the previous page: one derivatives source (OKX + Gate composite) instead of two cards with opposite conclusions; Tier 1 deviations listed once with entity names; no empty unlock card; buyback compared with the tracker's reference month instead of a fixed "June" label; local times from the tracker shown without a second time-zone shift; unambiguous percentage formatting.
- `tests/test_dashboard_v3.py`: render of the published digest in both languages, freshness thresholds, decision signal states, run identity, review recommendation, attention items, missing data and escaping.

## 2026-12-18 — Primary decision signal visible again

- `decision-support.js` accepted only the decision policies of 2026-10-14. The tracker publishes `zro_decision_v2_20261024_observation1` since run #1393 (2026-10-24) and `zro_decision_v2_20261207_verified_staking` since 2026-12-09, so the card showed `SIGNAL UNAVAILABLE / PRIMARY_POLICY_UNSUPPORTED` for every run since then.
- Across runs #1393–#1560, 141 of the 161 affected digests carried a real primary signal: 115× REVIEW_REQUIRED, 18× BUY_BLOCKED, 5× CONFIRMATION_PENDING and 3× SELL (runs #1400, #1401, #1489).
- Any well-formed `zro_decision_v2_*` policy of schema v2 is now rendered as published; run identity and timestamp checks are unchanged. Malformed or foreign policy IDs stay unavailable.
- Verified by rendering the published digests of runs #1489 (SELL), #1532 (BUY_BLOCKED) and #1556 (REVIEW_REQUIRED) and the current run. UI tests extended.

## 2026-12-18 — Repository moved to Z3r0DayLabs/ZRO-dashboard

- The dashboard is now published from the public repository `Z3r0DayLabs/ZRO-dashboard` at <https://z3r0daylabs.github.io/ZRO-dashboard/>. The repository starts from the dashboard files of 2026-12-18; earlier history is not carried over. The entries below describe changes made before the move, when the repository was called ZRO-web.
- README: `ZRO_WEB_PAT` is a fine-grained PAT whose resource owner is `Z3r0DayLabs`, limited to this repository.

## 2026-12-18 — Freshness indicator follows the eight-hour cycle

- The freshness chip used fixed thresholds of an earlier, shorter cycle (delayed above 3 h, stale above 4.5 h). With runs every eight hours it reported delayed or stale data for five of every eight hours of normal operation, so a real outage looked the same.
- Thresholds now derive from one constant, `EXPECTED_RUN_INTERVAL_H=8`: fresh up to 8.5 h, delayed up to 16.5 h (one missed run), stale beyond (two or more missed runs).
- The footer interval text derives from the same constant. It previously said every 2 h and was rewritten to 4 h at runtime by `decision-support.js`; that rewrite is removed.
- Added three UI contract tests, including a Node evaluation of the freshness states. All 58 local tests passed.
- A headless render with the published run #1560 digest showed the expected chip and footer in Slovak and English at simulated ages of 0.5, 9 and 20 hours, with all cards mounted and no script errors. The hosted Pages deployment is verified separately.
- No digest, scoring or backend change.

## 2026-12-18 — README cadence and outage behaviour

- Production cycle documented as set by the external scheduler: eight hours as of 2026-12-18 (previously stated as four).
- Documented that a failed `run-tracker` skips `publish-dashboard`, so the dashboard keeps the last successful digest; observed for tracker runs #1557 to #1559.
- Documented a known limitation: the freshness thresholds (3 h / 4.5 h) and the footer interval text in the UI still assume a shorter cycle.
- Documentation only. No UI, digest or test changes; all 55 local UI contract tests passed.

## 2026-10-14 — v2.12.1 shared-snapshot and diagnostic fixes

- Removed the independent market telemetry digest fetch; every card uses the core `LAST_DIGEST` snapshot.
- Refresh/language re-renders use the current shared run rather than the module's earlier cached payload.
- Validate real UTC dates, workflow attempts and supported primary policy IDs, not merely equal strings.
- Preserve persistence-error messages when the primary result is unavailable; no legacy HOLD fallback.
- Added deterministic shared-snapshot source guards and expanded invalid-date/attempt/error UI cases.
- Missing numeric telemetry remains unavailable instead of zero; invalid CVD windows cannot display retained values as current execution pressure.
- No index/digest mutation, scoring, posterior, secrets or production data changes.
- Local Chromium validation covers one fetch, consistent identity across refresh, SK/EN and narrow layout; hosted Pages deployment remains a separate verification.

## 2026-10-14 — primary decision v2 presentation

- Separate final action, raw/confirmed market direction, dip/trend scores and entry blockers.
- Missing primary data never fall back to legacy HOLD; validate run identity and timestamp.
- Label old accumulation card as comparison; separate launch probability from HOLD.
- Preserve original telemetry UI byte-for-byte behind a stable loader.
- New renderer reuses the already fetched dashboard digest; no extra JSON fetch.
- Correct visible operational cadence to 4h in the addon presentation.
- Add decision UI contract tests; all 53 local UI tests passed, including JavaScript syntax and escaping.
- Local Chromium checks passed for desktop/mobile and SK/EN. Hosted production readback is separate from these local checks.
- No production digest or backend state is modified by this change.

## 2026-10-04 — Isolated dashboard publish job

- Documented the new two-job production flow: `run-tracker` produces and persists analytics, then `publish-dashboard` receives `analysis_digest.json` through a short-lived Actions artifact and updates `digest.json`.
- Clarified that dashboard publication has its own concurrency group and 5-minute timeout.
- Clarified validation semantics: a green `run-tracker` confirms analytical execution; dashboard freshness is confirmed separately by `publish-dashboard` and the resulting `ZRO-web/main` commit.
- A failed dashboard publish can leave the web snapshot stale but does not block the next production tracker run.

## 2026-10-04 — README / production architecture refresh

### Updated

- Reworked `README.md` to reflect the current ZRO Web production architecture.
- Corrected the source repository to `Z3r0DayLabs/ZRO_monitoring`.
- Corrected the production cadence from approximately 2 hours to approximately 4 hours.
- Documented `analysis_digest.json` → `digest.json` publication and the presentation-only frontend contract.
- Added current market, Tier-1, Akita/build, cross-chain supply, Buy Readiness/Sell Risk and Price Intelligence coverage.
- Added interpretation guardrails for whale flow, CEX deposits, OI, liquidation data and stale catalysts.
- Documented minimum fine-grained `ZRO_WEB_PAT` permissions and post-run publish validation.
- Clarified that a green tracker run alone does not prove that `ZRO-web/main` was successfully updated.

## 2026-08-16 — v2.10.0 Price Intelligence dashboard

### Added

- New fail-safe `market-intelligence.js` presentation module for the tracker v2.10.0 `market_interpretation` contract.
- New **Prečo sa cena hýbe / Why price is moving** section after the existing market-context divider.
- Price Regime card with tracker confidence and explicit zero scoring/posterior impact.
- Up to four tracker-ranked market drivers with direction, strength, and claim type.
- Spot CVD telemetry for 2h/6h/24h windows.
- OKX + Gate multi-venue derivatives composite and per-venue OI windows.
- Gate liquidation cross-check status, `regime_eligible`, public `liq_orders` event/segment coverage, and source-difference display.
- Whale-flow economic-quality summary that never equates a balance increase with a confirmed spot purchase.
- Binance/OKX/Coinbase order-book snapshot with imbalance, spread, and $250k slippage context.
- Slovak and English labels for the new interpretation layer.

### Safety / compatibility

- The module only presents tracker output; it does not calculate Buy Readiness, Sell Risk, or the Zero launch posterior.
- Pre-v2.10 digests remain supported: Price Intelligence v2.9.2 telemetry is rendered while Price Regime, ranked drivers, and whale-flow quality explicitly wait for a v2.10 digest.
- Missing addon data cannot break the existing dashboard; digest-fetch errors remain owned by the core page.
- Liquidation UI exposes the tracker verification contract rather than inferring liquidation eligibility in the browser.

### Validation

- Existing UI contract suite remains enabled.
- Added `tests/test_market_intelligence_ui.py` for module loading, JavaScript syntax, v2.10 contract fields, fail-closed liquidation semantics, bilingual copy, and no frontend writes to launch/accumulation state.
- CI now runs all tests via unittest discovery and watches `market-intelligence.js` changes.

## 2026-08-08 — Tracker v2.8 contract alignment

### Fixed

- Derivatives UI now treats `derivatives.observed_regime` from the tracker as the authoritative regime.
- The browser-side price/OI classifier is retained only as a backward-compatible fallback for older digests.
- The fallback OI flat deadband is inclusive (`|OI change| <= 0.5%`), matching tracker semantics.
- Monthly buyback rendering now consumes the v2.8 event contract: `event_status`, `should_report_event`, and `repeat_event_suppressed`.
- A completed monthly buyback is no longer presented as a fresh catalyst on every routine tracker run.
- Stargate revenue remains a continuous context/leading metric and is displayed separately from the monthly buyback event semantics.
- SK/EN UI copy and contract tests were extended for the new behavior.

### Validation

- Guarded patch assertions: PASS.
- UI contract tests: PASS.
- JavaScript `node --check`: PASS.
- GitHub Actions `Web UI tests` run #36: SUCCESS.

### Repository operations

- Production data and GitHub Pages use branch `main`.
- At the time of this historical change, the repository default branch was still `claude/dashboard`; the default branch is now `main`.

## 2026-08-10 — Historical decision snapshot wording

- Mark the analyst decision record explicitly as a historical snapshot, separate from current Tier-1 state.
- Translate legacy `0 breaches` in Slovak and convert raw `breached=[]` into human-readable historical wording.
- Add UI contract coverage for snapshot labeling and legacy breach-array rendering.

## 2026-08-10 — Tier-1 healing-status rendering

- Stop rendering `stable_count=12` as `heal 12/12`; a stable breach is not automatically healed.
- Read the causal entity `persistent.healing_status` and show blocked healing explicitly.
- Keep stable-run count as observability context while separating it from lifecycle/healing state.
- Add UI contract coverage for the blocked-healing case.
