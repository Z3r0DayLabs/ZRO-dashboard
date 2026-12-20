# ZRO Dashboard

Static dashboard for the production **ZRO Tracker**. This repository holds only the presentation layer and the latest published digest; analytical calculations, scoring and data collection happen in the source repository **`Z3r0DayLabs/ZRO_monitoring`**.

The dashboard is published through GitHub Pages from the **`main`** branch at <https://z3r0daylabs.github.io/ZRO-dashboard/>.

## Architecture

- **Source of truth:** `Z3r0DayLabs/ZRO_monitoring`
- **Production input:** `analysis_digest.json`
- **Published snapshot:** `digest.json`
- **Page:** `index.html` (structure and styles) + `app.js` (theme, language, a single digest load) + `dashboard-v5.js` (rendering) + `decision-support.js` (checks that the decision signal belongs to the run)
- **Hosting:** GitHub Pages, branch `main`
- **Production cycle:** since 2026-12-20 every **4 hours** through the GitHub Actions `schedule` in `ZRO_monitoring/zro-tracker.yml` (03:17, 07:17, 11:17, 15:17, 19:17 and 23:17 UTC); before that every 8 hours through cron-job.org
- **UI languages:** 15; English first and the default (see Languages)
- **Theme:** dark by default, with a switch to light

After a successful `run-tracker` job, `analysis_digest.json` is passed through a short-lived GitHub Actions artifact to a separate `publish-dashboard` job, which publishes it to this repository as `digest.json`. The site shows only values published by the tracker; it does not build a parallel scoring of its own. A failed publish job does not block the next analytical `run-tracker`.

If `run-tracker` fails, the `publish-dashboard` job is skipped and the dashboard stays on the last successful digest until the next successful run. Missed runs are not backfilled.

## What the dashboard shows (v5, since 2026-12-20)

v5 has the same content as v4 but shows it as charts instead of text; explanations are in the "i" icons. All charts are inline SVG or CSS, without libraries, and each has a text description for screen readers.

1. **Header:** freshness, run number and run time in the reader's time zone, the number of missing signal inputs (listed in a tooltip) and the Dark | Light switch. The tracker version is in the footer.
2. **Needs attention:** only items that need action. When there is nothing, the section is hidden.
3. **Now:** the decision signal (score bands against the 60 thresholds, buy blockers as lock badges, a strip of signals over 30 days), price (24 h, 7 d and 30 d badges and an area chart of ZRO/BTC over the last 12 runs) and the unlock (a ring with the share of circulating supply and a strip of the remaining monthly tranches).
4. **Supply vs demand this month:** the monthly ZRO balance as two bars on one scale (added and removed), the net change and a legend of the items.
5. **Selling pressure:** exchanges (share of circulating supply), Tier 1 outflows (bar stacked by destination), repeat sellers (ring), large wallets (flow around zero with an uncertainty band).
6. **Demand and value:** ATLAS (daily volume as bars, open interest, traders, markets, upper bound of the burn), ZRO by chain (ring chart) and LayerZero with Stargate (daily revenue as bars).
7. **Market:** three cards: leverage (position of the OI change on a ±20 % scale), spot flow (share of buyers and sellers) and regime (hit rate at 2, 6 and 24 h as rings with a 50 % mark).
8. **Key dates:** a timeline with marks for the monthly tranches and the dates from the `key_dates` block; "after" as a dashed band. Below 700 px a list. Each description links to its source.
9. **Events:** a coloured dot by impact, the area and "high" for high impact; the first 7, the rest after expanding.
10. **Details (collapsed):** movements above the threshold, price after each signal (7 d and 30 d medians), Tier 1 deviations from the baseline, holder structure and supply by chain, balances on Zero, Akita.

**The "i" icon:** every tile, card, Details subsection and the Key dates and Events sections have an "i" icon. A click shows what the card shows (Shows), where the data comes from (Source), how often it is refreshed (Updated) and what to keep in mind (Keep in mind). The texts live in `STRINGS` under the keys `<card>_i_what`, `_i_src`, `_i_upd`, `_i_note`, so they are translated like the rest of the text. When a data source changes in the tracker, the matching text must be updated too. At most one is open at a time; a click outside it or Escape closes it.

A card or section whose block is missing from the digest is not shown; a missing value in an existing card is shown as "—" or "not collected yet", never as zero. The Zero launch thesis, the six posterior dimensions, the V1 indicator, order books and regime confidence are not shown since v4. The technical view `legacy.html` was removed; all data remain in the raw `digest.json`.

## Source of truth and scoring

The site is a **presentation-only** layer. It does not calculate Buy Readiness, Sell Risk, wallet classifications, the derivatives regime, Tier 1 status, the supply check, the price regime or the ATLAS and monthly balance estimates. Authoritative values are read from `digest.json`. A missing primary v2 signal is never replaced with HOLD.

The 60 thresholds in the signal card (`BUY_THRESHOLD`, `SELL_THRESHOLD` in `dashboard-v5.js`) only describe the rule in `zro_decision_v2.py`; when the rule changes in the tracker, they must be updated.

## Interpretation guardrails

- A change in a wallet balance is not a confirmed buy or sale.
- A transfer to an exchange is not a confirmed sale.
- Unclassified large-wallet flow is an uncertainty band, not a direction.
- A Tier 1 outflow with the destination "Unknown" is not a sale.
- The ATLAS burn estimate is an upper bound until LayerZero publishes the burn address.
- Data freshness is judged by `meta.run_time_iso_utc`, not by the time the page was loaded.

### Freshness indicator

`dashboard-v5.js` contains the constant `EXPECTED_RUN_INTERVAL_H` with the expected gap between production runs in hours (4) and the tolerance `SCHEDULE_TOLERANCE_H` (1 h), because GitHub Actions starts scheduled runs late under high load and may skip some. Both the thresholds and the interval text in the footer are derived from them:

| Age of the last run | State | Meaning |
|---|---|---|
| up to `EXPECTED_RUN_INTERVAL_H` + tolerance (5 h) | fresh | the last scheduled run happened |
| up to 2 × `EXPECTED_RUN_INTERVAL_H` + tolerance (9 h) | delayed | one run is missing |
| more | stale | at least two runs are missing |

When the schedule in `zro-tracker.yml` changes, update the constant and the expected values in `tests/test_dashboard_v5.py`.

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
