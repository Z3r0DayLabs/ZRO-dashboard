# ZRO Dashboard

Static dashboard for the production **ZRO Tracker**. This repository holds only the presentation layer and the latest published digest; analytical calculations, scoring and data collection happen in the source repository **`Z3r0DayLabs/ZRO_monitoring`**.

The dashboard is published through GitHub Pages from the **`main`** branch at <https://z3r0daylabs.github.io/ZRO-dashboard/>.

## Architecture

- **Source of truth:** `Z3r0DayLabs/ZRO_monitoring`
- **Production input:** `analysis_digest.json`
- **Published snapshot:** `digest.json`
- **Page:** `index.html` (structure and styles) + `app.js` (theme, language, a single digest load) + `dashboard-v5.js` (rendering) + `decision-support.js` (checks that the decision signal belongs to the run)
- **Hosting:** GitHub Pages, branch `main`
- **Production cycle:** started by the external scheduler cron-job.org every **4 hours** (00:00, 04:00, 08:00, 12:00, 16:00 and 20:00 `Europe/Bratislava`) since 2026-12-21 16:00 Bratislava time; GitHub's own schedule was tried on 2026-12-20/21 and removed (events hours late or missing); before 2026-12-20 every 8 hours
- **UI languages:** 15; English first and the default (see Languages)
- **Theme:** dark by default, with a switch to light

After a successful `run-tracker` job, `analysis_digest.json` is passed through a short-lived GitHub Actions artifact to a separate `publish-dashboard` job, which publishes it to this repository as `digest.json`. The site shows only values published by the tracker; it does not build a parallel scoring of its own. A failed publish job does not block the next analytical `run-tracker`.

If `run-tracker` fails, the `publish-dashboard` job is skipped and the dashboard stays on the last successful digest until the next successful run. Missed runs are not backfilled.

## What the dashboard shows (v5, since 2026-12-20)

v5 replaced the texts of v4 with charts and has gained new cards since; explanations are in the "i" icons. All charts are inline SVG or CSS, without libraries, and each has a text description for screen readers.

1. **Header:** freshness, run number and run time in the reader's time zone, the number of missing signal inputs (listed in a tooltip) and the Dark | Light switch. The tracker version is in the footer.
2. **Needs attention:** only items that need action, including a new large wallet the tracker does not follow and a jump of the circulating supply figure. When there is nothing, the section is hidden.
3. **Now:** the decision signal (score bands against the 60 thresholds, buy blockers as lock badges, a strip of signals over 30 days), the price and the unlock (a ring with the share of circulating supply, a strip of the remaining monthly tranches, who receives them and how much is still to be unlocked). The price tile has 24 h, 7 d and 30 d badges and a chart of daily closing prices over three months (`price_forecast.series.actual`) with the price of the run as the last point. BTC is redrawn from the starting price of ZRO, so both lines share one axis and the gap between them is what ZRO did better or worse. Dashed lines mark the monthly unlocks, dots the days when ZRO from the followed wallets reached exchanges. Below the chart stand the 80 % range of the 7-day test forecast and ZRO/BTC. BTC needs ZRO_monitoring v2.39.0; without it the chart shows ZRO alone.
4. **Market context:** ZRO, BTC and Nasdaq 100 futures over the same periods, an estimated split of the ZRO move and dated events (`market_context`).
5. **Supply vs demand this month:** the monthly ZRO balance as two bars on one scale (added and removed), the net change and a legend of the items.
6. **Selling pressure:** one card for the followed large wallets, with a column for each holder: the wallets probably of FTX/Alameda (`estate_wallets`; the owner is inferred) and two wallets whose ZRO came from LayerZero while their owner is not known (`watched_wallets`). Each column shows the ZRO left, the last delivery and the last move with its split by exchange. Below stands one list of the latest moves of all holders by date, with the share that reached exchanges. Report only. A new move of any of these wallets, also a small test transfer, appears under "Needs attention" for 72 hours.
7. **Key dates:** a timeline with marks for the monthly tranches and the dates from the `key_dates` block; "after" as a dashed band. The date on which the stake on Zero unlocks (`unscheduled_supply` in `unlock_calendar`) also names all ZRO on that chain (`cross_chain_supply`, `zero_native`), staked and unstaked together, because the tracker does not know how much is staked. Below 700 px a list. Each description links to its source.
8. **Events:** a coloured dot by impact, the area and "high" for high impact; the first 7, the rest after expanding.
9. **Details (collapsed):** the 19 cards that say less about the price, in six closed groups. Each group names its cards, so nothing has to be opened to find one. They were moved here on 2026-12-30 after an audit of all cards against the later price of ZRO (the owner's decision: hide, delete nothing). The data are still collected, and the decision signal reads the same inputs as before.
   - **Signal in detail and test forecasts:** what the sell risk consists of (points of each input and the course over 30 days as a band with the threshold, `sell_risk`), and two tests that the decision signal does not use: the price forecast with the Claude signal (`price_forecast`: exact price, 80 % range and chance of a rise for 24 h, 7 d and 30 d, a chart of the forecasts against the real price, and their accuracy next to that of a simple guess), and a vote of five common price indicators with its results so far (`indicator_vote`).
   - **Exchanges and sellers:** ZRO on exchanges in one card (the total over Ethereum and six other chains; below it the Ethereum balances with their share of circulating supply and trends from `cex_aggregate`, the 24-hour change on each exchange from `exchange_changes_24h`, and the other chains from `other_chains`; without one of the two amounts there is no total), Tier 1 outflows (bar stacked by destination, amount counted by the buy rule and its limit) and repeat sellers (ring for the addresses that still hold ZRO; addresses that moved 95 % or more are counted apart, because most of them only pass ZRO on to an exchange).
   - **Large wallets and holders:** large wallets (flow around zero with an uncertainty band), the largest moves of other wallets (`wallet_moves_24h`), who holds the ZRO on Ethereum with the recipients of monthly unlocks (`holder_groups`, `vesting_recipients`). Names appear only where the tracker's wallet register has evidence; an inferred one says "probably". A group also grows when the tracker identifies more wallets, and the card says so.
   - **Trading:** spot buying and selling by exchange, open interest by exchange with the funding rate (both `market_sources`), market depth against its usual size (`market_depth`) and regime. When one exchange alone decides how the open interest is read, the headline shows the change with and without it. The rings of the regime card count the cases in which the price kept moving the same way against those in which it turned; cases without a clear move are left out, and the time under a ring is the median time after which a later run read the price (`median_observed_elapsed_hours`, since ZRO_monitoring v2.39.0; no ring without it).
   - **Demand and value:** LayerZero with Stargate (the last 24 h against the 30-day average, daily revenue as bars), who pays for LayerZero messages (`lz_application_fees`; an incomplete period is marked as a lower bound with "≥"), ATLAS (daily volume as bars, open interest, traders, markets, upper bound of the burn), ZRO by chain (ring chart), and new LayerZero clients in preparation (`new_clients`: tokens whose issuer registered a contract before an announcement, with verifiers, networks, the first transfer and the announcement if one is known; report only). Only candidates whose token address was found on the issuer's own page are shown. The tracker removes the others before it publishes the digest, and the card checks it once more.
   - **Data completeness:** the share of each input the tracker sees (largest wallets, exchanges, open interest, spot buying and selling, circulating supply against LayerZero's schedule) and the largest wallets it does not follow. Report only (`input_coverage` block). An unchecked input says so and has no bar; values with a date come from the weekly comparison with independent sources (`input_coverage_reference_v1.json` in the tracker) and expire after 10 days. The card also names inputs that stand still and rules that cannot fire. New large holders, large transfers to wallets that are not followed, a missing source and a frozen input appear under "Needs attention".
   - Below the groups: movements above the threshold (wallets of exchanges come last and carry no alert, because exchanges move ZRO between their own wallets), price after each signal (7 d and 30 d medians), Tier 1 deviations from the baseline, holder structure and supply by chain, balances on Zero, Akita.

All cards name every exchange or chain that was not read, and a block without values says "not checked".

**The "i" icon:** every tile, card, Details subsection and the Key dates and Events sections have an "i" icon. A click shows what the card shows (Shows), where the data comes from (Source), how often it is refreshed (Updated) and what to keep in mind (Keep in mind). The texts live in `STRINGS` under the keys `<card>_i_what`, `_i_src`, `_i_upd`, `_i_note`, so they are translated like the rest of the text. When a data source changes in the tracker, the matching text must be updated too. At most one is open at a time; a click outside it or Escape closes it.

A card or section whose block is missing from the digest is not shown; a missing value in an existing card is shown as "—" or "not collected yet", never as zero. The Zero launch thesis, the six posterior dimensions, the V1 indicator and regime confidence are not shown since v4. Order books returned as the market depth card on 2026-12-28. The technical view `legacy.html` was removed; all data remain in the raw `digest.json`.

## Source of truth and scoring

The site is a **presentation-only** layer. It does not calculate Buy Readiness, Sell Risk, wallet classifications, the derivatives regime, Tier 1 status, the supply check, the price regime or the ATLAS and monthly balance estimates. Authoritative values are read from `digest.json`. A missing primary v2 signal is never replaced with HOLD.

The 60 thresholds in the signal card (`BUY_THRESHOLD`, `SELL_THRESHOLD` in `dashboard-v5.js`) only describe the rule in `zro_decision_v2.py`; when the rule changes in the tracker, they must be updated. The sentence `fc_verdict` in the forecast card describes the results of the model `claude_signal_v1_20261228` on past data; when the tracker publishes another `model_id`, it must be checked.

## Interpretation guardrails

- A change in a wallet balance is not a confirmed buy or sale.
- A transfer to an exchange is not a confirmed sale.
- Unclassified large-wallet flow is an uncertainty band, not a direction.
- A Tier 1 outflow with the destination "Unknown" is not a sale.
- The ATLAS burn estimate is an upper bound until LayerZero publishes the burn address.
- Data freshness is judged by `meta.run_time_iso_utc`, not by the time the page was loaded.

### Freshness indicator

The production runs are started by a cron-job.org job; its times are declared in `Z3r0DayLabs/ZRO_monitoring`, in `scripts/tracker_schedule.py` (`DECLARED`). Every production run publishes them here as `schedule.json` (schema `zro_tracker_schedule_v1`: trigger, time zone, local slot hours, minute, the UTC hours of the publishing day, `interval_hours` and the source commit). `app.js` loads it with `digest.json`, and `dashboard-v5.js` takes the interval from it; the page has no interval of its own. The tolerance `SCHEDULE_TOLERANCE_H` (1 h) lets a run that starts up to an hour late count as on time. With `interval_hours` = 4:

| Age of the last run | State | Meaning |
|---|---|---|
| up to interval + tolerance (5 h) | fresh | the last expected run happened |
| up to 2 × interval + tolerance (9 h) | delayed | one run is missing |
| more | stale | at least two runs are missing |

If `schedule.json` is missing or invalid, the chip shows "schedule unknown" with the age of the last run, and texts that mention the interval show "?". Changing the run times needs no change here: the next production run publishes the new `schedule.json`.

## Theme

- The first visit opens in the dark theme regardless of the browser setting.
- The **Dark | Light** switch in the header stores the choice in `localStorage` under the key `zro-ui-theme`.
- `app.js` loads in `<head>`, so the stored theme applies before the first render.

## Languages

- The first visit opens in English regardless of the browser language. English is always complete and stands in for every missing translation.
- The texts are in the `STRINGS` table in `dashboard-v5.js`; static headings in `index.html` carry a `data-i18n` attribute with the key.
- Published languages, in the order of the picker: English, then by total speakers (Ethnologue 2026): Chinese (Simplified), Spanish (Latin American), French, Portuguese (Brazil), Indonesian, Russian, German, Japanese, Vietnamese, Turkish, Korean, Italian, Czech, Slovak.
- Each translation is `i18n/<code>.json` with every key of `STRINGS`. The translations were made and reviewed by Claude, not by native speakers (the owner's decision of 2026-12-20). The review covered: the same keys and `{placeholders}` as English, one glossary of crypto and finance terms per language, back-translation of sample texts (negations and number statements first), and the layout in every language at widths from 390 to 1440 px.
- Numbers, percentages, currency and dates are formatted for each language with `Intl` (locale in `LANGUAGES`), for example `23,63 Mio. ZRO` in German, `2363万 ZRO` in Chinese, `%2,4` in Turkish.
- Not translated: tracker data (event and key-date titles, wallet labels, alert texts), addresses, tickers, proper names and machine identifiers.
- Changing or adding text: add the English text to `STRINGS`, then the same key to every `i18n/<code>.json`. The tests fail when a file misses a key or a placeholder, when a page shows English interface text in another language, or when a language renders `undefined`, `NaN` or an unfilled placeholder.
- Adding a language: save `i18n/<code>.json`, add the language to `LANGUAGES` in `dashboard-v5.js` (code, name in that language, locale, and `html` when the page's `lang` attribute differs) and to `LANGUAGE_ORDER` in the tests.
- The language picker in the header stores the choice under the key `zro-ui-language`; the link `?lang=<code>` opens that language. If a translation file fails to load, the page falls back to English.

## Digest publication

Publication is done by the workflow in `Z3r0DayLabs/ZRO_monitoring` with the secret `ZRO_WEB_PAT`.

Recommended minimal permissions of the fine-grained PAT:

- **Resource owner:** `Z3r0DayLabs`
- **Repository access:** only `Z3r0DayLabs/ZRO-dashboard`
- **Contents:** Read and write
- **Metadata:** Read-only

The token belongs in the GitHub Actions secrets of the source tracker repository. Neither the token nor any other secret may be stored in this repository.

After a production run, check that:

1. the `run-tracker` job finished successfully;
2. the `publish-dashboard` job passed without an HTTP 403, clone or push error;
3. `main` in this repository contains a new `digest.json` with the expected `meta.run_number` and `meta.run_time_iso_utc`.

## Files

- `index.html` — page, dark and light theme styles, Content-Security-Policy
- `app.js` — theme, language, digest loading, freshness refresh every minute
- `i18n/<code>.json` — translations of the interface texts, one file per language
- `dashboard-v5.js` — renders every section from the digest, texts, testable in Node
- `decision-support.js` — checks the run identity and the rule version of the v2 decision signal
- `digest.json` — the last published production digest
- `layerzero_favicon_v1.svg` — local favicon
- `tests/` — contract tests
- `CHANGELOG.md` — history of significant changes

## Validation

```bash
python -m unittest discover -s tests
```

The tests run the rendering in Node on the published digest and on synthetic digests. When the look changes, check the page in a browser in both the dark and the light theme at widths of 1280 and 390 px. Validating a production publish does not end with a green tracker run; a new `digest.json` in `ZRO-dashboard/main` must be confirmed too.

## Hosting

GitHub Pages: **Settings → Pages → Source: `main` (root)**. Static hosting without a server-side layer.
