# ZRO Dashboard

Statický SK/EN dashboard pre produkčný **ZRO Tracker**. Repo obsahuje iba prezentačnú vrstvu a najnovší publikovaný digest; analytické výpočty, scoring a zber dát vznikajú v zdrojovom repozitári **`Z3r0DayLabs/ZRO_monitoring`**.

Dashboard je verejne publikovaný cez GitHub Pages z vetvy **`main`** na adrese <https://z3r0daylabs.github.io/ZRO-dashboard/>.

## Architektúra

- **Zdroj pravdy:** `Z3r0DayLabs/ZRO_monitoring`
- **Produkčný vstup:** `analysis_digest.json`
- **Publikovaný snapshot:** `digest.json`
- **Prehľad (hlavná stránka):** `index.html` + `dashboard-v3.js`
- **Technický pohľad so všetkými kartami:** `legacy.html` (+ `market-intelligence.js`, `market-intelligence-ui-v1.js`)
- **Validácia rozhodovacieho signálu:** `decision-support.js` (zdieľajú obe stránky)
- **Hosting:** GitHub Pages, vetva `main`
- **Produkčný cyklus:** určuje externý plánovač cron-job.org; k 2026-12-18 beží každých **8 hodín** (00:00, 08:00 a 16:00 `Europe/Bratislava`)
- **Jazyky UI:** slovenčina a angličtina

Po úspešnom `run-tracker` jobe sa `analysis_digest.json` prenesie cez krátkodobý GitHub Actions artifact do samostatného `publish-dashboard` jobu, ktorý ho publikuje do tohto repozitára ako `digest.json`. Web následne zobrazuje iba hodnoty publikované trackerom; nevytvára vlastný paralelný scoring. Zlyhanie publish jobu neblokuje ďalší analytický `run-tracker`.

Ak zlyhá `run-tracker`, job `publish-dashboard` sa preskočí a dashboard ostáva na poslednom úspešnom digeste, kým neprebehne ďalší úspešný beh. Zmeškané behy sa nedopĺňajú.

## Čo dashboard zobrazuje

Od 2026-12-18 má dashboard dve stránky. **Prehľad** (`index.html`) ukazuje len to, čo má význam pre rozhodovanie, v tomto poradí:

1. **Prehľad:** rozhodovací signál s blokátormi, Zero launch pravdepodobnosť a cena.
2. **Čo vyžaduje pozornosť:** zoznam odvodený iba z polí digestu (odporúčanie revízie posterioru, odchýlky Tier 1 čakajúce na revíziu, staré overenie zdrojov, Akita bez commitu, chýbajúce vstupy signálu, nové launch signály, nekonzistentná zásoba, staré dáta).
3. **Zero launch téza:** šesť dimenzií, Akita, launch signály, záznam analytika.
4. **Trh:** režim a faktory s historickou úspešnosťou režimov, spotové CVD, deriváty iba zo súhrnu OKX + Gate, zásoba na burzách, veľké peňaženky, opakovaní predajcovia.
5. **Sieť a hodnota pre ZRO:** používanie LayerZero, poplatky aplikácií, Stargate a spätný odkup, zásoba naprieč reťazcami, staking na Zero, štruktúra držiteľov.
6. **Podrobnosti (zbalené):** odchýlky Tier 1, najväčšie zmeny zostatkov, upozornenia, order booky, indikátor V1, návod na čítanie.

`dashboard-v3.js` iba formátuje hodnoty z digestu; nič neprepočítava a chýbajúci údaj zobrazí ako „—“ alebo „nedostupné“. **Technický pohľad** (`legacy.html`) je pôvodný dashboard so všetkými kartami a technickými príznakmi. Obsahovo pokrýva:

- cenu ZRO a relatívnu silu voči BTC;
- whale flow, breadth a ekonomickú kvalitu klasifikácie;
- CEX inventory, flow a supply overhang;
- spot execution vrátane CVD;
- deriváty, funding a OI podľa dostupných venue dát;
- recurring seller pressure a float bias;
- Tier-1 integrity a causal stav;
- Akita/build evidence;
- cross-chain supply invariant;
- hlavný `decision_support` vrátane trhového kandidáta, potvrdenia, nákupných blokátorov a nedostupnosti;
- starší Buy Readiness / Sell Risk model ako explicitné LEGACY V1 porovnanie;
- Price Intelligence a trackerom zoradené market drivers;
- analytický Zero L1 launch posterior a oddelené automatické evidence skóre.

Ak niektorá povinná dátová vrstva nie je dostupná alebo dostatočne kvalitná, UI musí zobraziť stav typu `SIGNAL_UNAVAILABLE`, `unavailable`, `partial` alebo ekvivalentný trackerový status. Chýbajúce dáta sa nesmú interpretovať ako neutrálne alebo negatívne dáta.

## Zdroj pravdy a scoring

Web je **presentation-only** vrstva.

Nevypočítava vlastné:

- Buy Readiness;
- Sell Risk;
- whale alebo CEX klasifikácie;
- derivatives regime;
- Tier-1 stav;
- supply invariant;
- Price Regime;
- ranked market drivers;
- launch posterior.

Autoritatívne hodnoty sa čítajú z `digest.json`. Frontend môže obsahovať iba explicitne označené backward-compatible fallbacky pre staršie digests. Chýbajúci hlavný v2 signál sa však nikdy nenahrádza starým HOLD.

Cena, flow, deriváty a CEX metriky sú market context. Automaticky nemenia analyst-owned Zero L1 launch posterior.

## Market / Price Intelligence

`market-intelligence.js` načíta zachovaný modul `market-intelligence-ui-v1.js`, ktorý zobrazuje trackerové bloky `price_intelligence` a `market_interpretation`.

Medzi podporované vrstvy patria:

- spot CVD pre natívne trackerové časové okná;
- per-venue OI a derivatives composite;
- funding a long/short kontext;
- liquidation verification a source-quality stav;
- order-book imbalance, spread a slippage;
- whale-flow quality;
- ranked drivers a descriptive Price Regime.

Prezentačný modul je deskriptívny. Nevykonáva obchody a nemení scoring ani launch posterior v prehliadači. Backend v2 môže používať tieto pozorovania ako vstupy do samostatného `decision_support`.

## Interpretačné guardraily

- Zmena wallet balance nie je automaticky potvrdený nákup alebo predaj.
- CEX deposit nie je automaticky spot sale.
- Whale accumulation/distribution sa označuje podľa trackerovej ekonomickej klasifikácie; neklasifikovaný flow zostáva unresolved.
- OI samotné nepotvrdzuje smer pozície.
- Liquidation interpretácia sa používa iba pri dostatočnej source/coverage kvalite.
- Tier-1 baseline drift a nový transakčný event sú rozdielne typy signálu.
- Staré udalosti sa nemajú opakovane prezentovať ako nové katalyzátory.
- Čerstvosť dát sa vyhodnocuje podľa `meta.run_time_iso_utc`, nie podľa času načítania stránky.

### Indikátor čerstvosti

`dashboard-v3.js` aj `legacy.html` obsahujú konštantu `EXPECTED_RUN_INTERVAL_H` s očakávaným odstupom produkčných behov v hodinách. Počítajú sa z nej prahy aj text o intervale v pätičke:

| Vek posledného behu | Stav | Význam |
|---|---|---|
| do `EXPECTED_RUN_INTERVAL_H` + 0,5 h | čerstvé | posledný plánovaný beh prebehol |
| do 2 × `EXPECTED_RUN_INTERVAL_H` + 0,5 h | oneskorené | jeden beh chýba |
| viac | zastarané | chýbajú aspoň dva behy |

Dashboard rozvrh z dát neodvodzuje. Pri zmene rozvrhu v externom plánovači uprav obe konštanty a očakávané hodnoty v `tests/test_dashboard_v3.py` a `tests/test_ui_contract.py`.

## Jazykové verzie

- Prepínač **SK | EN** je v hlavičke.
- Predvolený jazyk je slovenčina.
- Voľba sa uchováva v `localStorage` pod kľúčom `zro-ui-language`.
- Číselné formáty používajú `sk-SK` alebo `en-US`.
- Adresy, tickery, vlastné názvy a strojové identifikátory sa neprekladajú.

## Publikovanie digestu

Publikovanie vykonáva workflow v `Z3r0DayLabs/ZRO_monitoring`.

Používa secret:

`ZRO_WEB_PAT`

Odporúčané minimálne oprávnenia fine-grained PAT:

- **Resource owner:** `Z3r0DayLabs`
- **Repository access:** iba `Z3r0DayLabs/ZRO-dashboard`
- **Contents:** Read and write
- **Metadata:** Read-only

Token patrí do GitHub Actions secrets zdrojového tracker repozitára. Token ani iné secrets sa nesmú ukladať do tohto repozitára.

Po produkčnom rune je vhodné overiť tri veci:

1. `run-tracker` job skončil úspešne — to potvrdzuje analytický výpočet/persistenciu a vytvorenie digest artifactu;
2. samostatný `publish-dashboard` job prešiel bez HTTP 403, clone alebo push chyby;
3. `main` v tomto repozitári obsahuje nový `digest.json` s očakávaným `meta.run_number` a `meta.run_time_iso_utc`.

`publish-dashboard` má vlastnú concurrency skupinu a 5-minútový timeout. Jeho zlyhanie preto môže zanechať dashboard dočasne zastaraný, ale neblokuje ďalší produkčný tracker run ani ďalšiu analýzu.

## Súbory

- `index.html` — prehľad (v3)
- `dashboard-v3.js` — vykreslenie prehľadu z digestu, testovateľné v Node
- `legacy.html` — technický pohľad (pôvodný dashboard)
- `market-intelligence.js` — stabilný loader prezentačných doplnkov
- `market-intelligence-ui-v1.js` — zachovaný Price Intelligence modul
- `decision-support.js` — prezentácia hlavného rozhodovacieho kontraktu v2
- `digest.json` — posledný publikovaný produkčný digest
- `layerzero_favicon_v1.svg` — lokálny favicon asset
- `tests/` — UI a contract testy
- `CHANGELOG.md` — história významných zmien

## Validácia

Kontraktové testy:

```bash
python -m unittest discover -s tests
```

Pri zmenách JavaScriptu sa má navyše overiť syntax príslušného modulu cez Node.

Validácia produkčného publishu nie je ukončená iba tým, že tracker run je green; treba potvrdiť aj nový commit/digest v `ZRO-dashboard/main`.

## Hosting

GitHub Pages:

**Settings → Pages → Source: `main` (root)**

Aktuálny dashboard používa statický hosting bez server-side aplikačnej vrstvy.

## Hlavný rozhodovací signál (tracker v2.12+)

`decision_support` je hlavný trhový/akčný ukazovateľ. Pôvodná accumulation karta je
výslovne označená LEGACY V1 — iba porovnanie. BUY_BLOCKED, REVIEW_REQUIRED,
CONFIRMATION_PENDING a SIGNAL_UNAVAILABLE sa nesmú zobrazovať ako neutrálny HOLD.
Launch probability je samostatný ukazovateľ, nie obchodné odporúčanie.

Nový renderer používa existujúci `LAST_DIGEST` hlavného dashboardu; nenačítava JSON
opakovane a nevypočítava signály na klientovi. Chýbajúce alebo identitou/časom
nezodpovedajúce v2 dáta sú explicitne nedostupné. Skóre sú heuristiky, nie kalibrované
pravdepodobnosti alebo garantované výnosy. Veľkosť obchodu model neurčuje.

Okrem kontraktových testov treba overiť oba jazyky, mobilný a desktopový layout a
staré/v2/chýbajúce/chybové payloady v prehliadači. `digest.json` sa ručne nemení.

## Shared snapshot and input-quality companion (v2.12.1)

In `legacy.html`, all UI modules consume the same `LAST_DIGEST` loaded by that page. The market
addon no longer performs an independent `digest.json` fetch. Initial render,
refresh and language changes use that shared object, preventing mixed-run cards.
The decision card validates actual UTC timestamps, matching workflow-attempt
identity and supported policy IDs. A persistence error retains its real cause;
missing primary output is never replaced by legacy HOLD.

The backend validates CVD/OI continuity and freshness and current integrity
evidence. CEX history from before the new per-wallet freshness contract is not
backfilled; a new 24h comparison requires a verified baseline. UI tests use
synthetic data and do not establish production freshness or investment returns.
