# ZRO Dashboard

Statický dashboard pre produkčný **ZRO Tracker**. Repo obsahuje iba prezentačnú vrstvu a najnovší publikovaný digest; analytické výpočty, scoring a zber dát vznikajú v zdrojovom repozitári **`Z3r0DayLabs/ZRO_monitoring`**.

Dashboard je verejne publikovaný cez GitHub Pages z vetvy **`main`** na adrese <https://z3r0daylabs.github.io/ZRO-dashboard/>.

## Architektúra

- **Zdroj pravdy:** `Z3r0DayLabs/ZRO_monitoring`
- **Produkčný vstup:** `analysis_digest.json`
- **Publikovaný snapshot:** `digest.json`
- **Stránka:** `index.html` (štruktúra a štýly) + `app.js` (téma, jazyk, jediné načítanie digestu) + `dashboard-v5.js` (vykreslenie) + `decision-support.js` (kontrola, či rozhodovací signál patrí k behu)
- **Hosting:** GitHub Pages, vetva `main`
- **Produkčný cyklus:** od 2026-12-20 každé **4 hodiny** cez GitHub Actions `schedule` v `ZRO_monitoring/zro-tracker.yml` (03:17, 07:17, 11:17, 15:17, 19:17 a 23:17 UTC); predtým každých 8 hodín cez cron-job.org
- **Jazyk UI:** angličtina; ďalšie jazyky až po kontrole prekladu (pozri Jazyky)
- **Vzhľad:** tmavý predvolený, prepínač na svetlý

Po úspešnom `run-tracker` jobe sa `analysis_digest.json` prenesie cez krátkodobý GitHub Actions artifact do samostatného `publish-dashboard` jobu, ktorý ho publikuje do tohto repozitára ako `digest.json`. Web zobrazuje iba hodnoty publikované trackerom; nevytvára vlastný paralelný scoring. Zlyhanie publish jobu neblokuje ďalší analytický `run-tracker`.

Ak zlyhá `run-tracker`, job `publish-dashboard` sa preskočí a dashboard ostáva na poslednom úspešnom digeste, kým neprebehne ďalší úspešný beh. Zmeškané behy sa nedopĺňajú.

## Čo dashboard zobrazuje (v5, od 2026-12-20)

v5 má rovnaký obsah ako v4, ale namiesto textu ho ukazuje grafmi; vysvetlenia sú v ikonách „i“. Všetky grafy sú inline SVG alebo CSS, bez knižníc, a každý má textový popis pre čítačky obrazovky.

1. **Hlavička:** čerstvosť, číslo a čas behu v časovom pásme čitateľa, počet chýbajúcich vstupov signálu (zoznam v tooltipe) a prepínač Dark | Light. Verzia trackera je v pätičke.
2. **Needs attention:** iba položky, pri ktorých treba konať. Keď nie je nič, sekcia sa nezobrazí.
3. **Now:** rozhodovací signál (pásma skóre proti prahom 60, blokátory nákupu ako štítky so zámkom, pruh signálov za 30 dní), cena (štítky 24 h, 7 d, 30 d a plošný graf ZRO/BTC za posledných 12 behov) a unlock (prstenec s podielom na obehu a pás zostávajúcich mesačných tranží).
4. **Supply vs demand this month:** mesačná bilancia ZRO ako dva pruhy na jednej mierke (pridané a odobraté), čistá zmena a legenda položiek.
5. **Selling pressure:** burzy (podiel na obehu), odlivy Tier 1 (skladaný pruh podľa cieľa), opakovaní predajcovia (prstenec), veľké peňaženky (tok okolo nuly s pásmom neistoty).
6. **Demand and value:** ATLAS (denný objem ako pruhy, open interest, obchodníci, trhy, horná hranica spaľovania), rozdelenie ZRO podľa reťazcov (prstencový graf) a LayerZero so Stargate (denné tržby ako pruhy).
7. **Market:** tri karty: páka (poloha zmeny OI na stupnici ±20 %), spotový tok (podiel kupujúcich a predávajúcich) a režim (úspešnosť za 2, 6 a 24 h ako prstence so značkou 50 %).
8. **Key dates:** časová os so značkami mesačných tranží a dátumami z bloku `key_dates`; „after“ ako prerušované pásmo. Pod 700 px zoznam. Každý popis odkazuje na zdroj.
9. **Events:** farebná bodka podľa dopadu, oblasť a „high“ pri vysokom dopade; prvých 7, zvyšok po rozbalení.
10. **Details (zbalené):** pohyby nad prahom, cena po každom signáli (mediány 7 d a 30 d), odchýlky Tier 1 od baseline, štruktúra držiteľov a zásoba podľa reťazca, zostatky na Zero, Akita.

**Ikona „i“:** každá dlaždica, karta, podsekcia Details a sekcie Key dates a Events majú ikonu „i“. Po kliknutí ukáže, čo karta zobrazuje (Shows), odkiaľ sú dáta (Source), ako často sa obnovujú (Updated) a na čo si dať pozor (Keep in mind). Texty sú v `STRINGS` pod kľúčmi `<karta>_i_what`, `_i_src`, `_i_upd`, `_i_note`, takže sa prekladajú ako ostatný text. Pri zmene zdroja dát v trackeri treba upraviť aj príslušný text. Otvorená je vždy najviac jedna; zatvorí ju klik mimo nej alebo Escape.

Karta alebo sekcia, ktorej blok v digeste chýba, sa nezobrazí; chýbajúca hodnota v existujúcej karte sa ukáže ako „—“ alebo „not collected yet“, nikdy ako nula. Zero launch téza, šesť dimenzií posterioru, indikátor V1, order booky a dôvera režimu sa od v4 nezobrazujú. Technický pohľad `legacy.html` bol odstránený; všetky údaje ostávajú v surovom `digest.json`.

## Zdroj pravdy a scoring

Web je **presentation-only** vrstva. Nevypočítava Buy Readiness, Sell Risk, klasifikácie peňaženiek, režim derivátov, stav Tier 1, kontrolu zásoby, režim ceny ani odhady ATLAS či mesačnej bilancie. Autoritatívne hodnoty sa čítajú z `digest.json`. Chýbajúci hlavný v2 signál sa nikdy nenahrádza HOLD.

Prahy 60 v karte signálu (`BUY_THRESHOLD`, `SELL_THRESHOLD` v `dashboard-v5.js`) sú iba popis pravidla v `zro_decision_v2.py`; pri zmene pravidla v trackeri ich treba upraviť.

## Interpretačné guardraily

- Zmena zostatku peňaženky nie je potvrdený nákup ani predaj.
- Presun na burzu nie je potvrdený predaj.
- Neklasifikovaný tok veľkých peňaženiek je pásmo neistoty, nie smer.
- Odliv Tier 1 s cieľom „Unknown“ nie je predaj.
- Odhad spaľovania z ATLAS je horná hranica, kým LayerZero nezverejní adresu spaľovania.
- Čerstvosť dát sa vyhodnocuje podľa `meta.run_time_iso_utc`, nie podľa času načítania stránky.

### Indikátor čerstvosti

`dashboard-v5.js` obsahuje konštantu `EXPECTED_RUN_INTERVAL_H` s očakávaným odstupom produkčných behov v hodinách (4) a toleranciu `SCHEDULE_TOLERANCE_H` (1 h), lebo GitHub Actions spúšťa plánované behy pri vysokej záťaži neskôr a niektoré môže vynechať. Počítajú sa z nich prahy aj text o intervale v pätičke:

| Vek posledného behu | Stav | Význam |
|---|---|---|
| do `EXPECTED_RUN_INTERVAL_H` + tolerancia (5 h) | fresh | posledný plánovaný beh prebehol |
| do 2 × `EXPECTED_RUN_INTERVAL_H` + tolerancia (9 h) | delayed | jeden beh chýba |
| viac | stale | chýbajú aspoň dva behy |

Pri zmene rozvrhu v `zro-tracker.yml` uprav konštantu a očakávané hodnoty v `tests/test_dashboard_v5.py`.

## Vzhľad

- Prvá návšteva sa otvorí v tmavom vzhľade bez ohľadu na nastavenie prehliadača.
- Prepínač **Dark | Light** v hlavičke ukladá voľbu do `localStorage` pod kľúčom `zro-ui-theme`.
- `app.js` sa načítava v `<head>`, takže uložený vzhľad platí ešte pred prvým vykreslením.

## Jazyky

- Prvá návšteva sa otvorí v angličtine bez ohľadu na jazyk prehliadača. Angličtina je vždy kompletná a slúži ako náhrada za každý chýbajúci preklad.
- Texty sú v tabuľke `STRINGS` v `dashboard-v5.js`; statické nadpisy v `index.html` majú atribút `data-i18n` s kľúčom.
- Preklady do 14 ďalších jazykov existujú mimo tohto repozitára a čakajú na kontrolu rodeným hovoriacim. Kým nie sú skontrolované, nezverejňujú sa.
- Pridanie skontrolovaného jazyka:
  1. ulož preklad ako `i18n/<kód>.json` s rovnakými kľúčmi ako `STRINGS` (chýbajúci kľúč sa zobrazí po anglicky);
  2. pridaj jazyk do zoznamu `LANGUAGES` v `dashboard-v5.js` (kód, názov v danom jazyku, locale pre čísla a dátumy) v poradí podľa počtu hovoriacich;
  3. uprav test `test_english_is_the_only_published_language`.
- Keď je v `LANGUAGES` viac ako jeden jazyk, v hlavičke sa zobrazí výber jazyka. Voľba sa ukladá pod kľúčom `zro-ui-language`; odkaz `?lang=<kód>` otvorí daný jazyk, ak je zverejnený.
- Adresy, tickery, vlastné názvy a strojové identifikátory sa neprekladajú.

## Publikovanie digestu

Publikovanie vykonáva workflow v `Z3r0DayLabs/ZRO_monitoring` so secretom `ZRO_WEB_PAT`.

Odporúčané minimálne oprávnenia fine-grained PAT:

- **Resource owner:** `Z3r0DayLabs`
- **Repository access:** iba `Z3r0DayLabs/ZRO-dashboard`
- **Contents:** Read and write
- **Metadata:** Read-only

Token patrí do GitHub Actions secrets zdrojového tracker repozitára. Token ani iné secrets sa nesmú ukladať do tohto repozitára.

Po produkčnom behu over:

1. `run-tracker` job skončil úspešne;
2. `publish-dashboard` job prešiel bez HTTP 403, clone alebo push chyby;
3. `main` v tomto repozitári obsahuje nový `digest.json` s očakávaným `meta.run_number` a `meta.run_time_iso_utc`.

## Súbory

- `index.html` — stránka, štýly tmavého a svetlého vzhľadu, Content-Security-Policy
- `app.js` — vzhľad, jazyk, načítanie digestu, obnovenie čerstvosti každú minútu
- `dashboard-v5.js` — vykreslenie všetkých sekcií z digestu, texty, testovateľné v Node
- `decision-support.js` — kontrola identity behu a verzie pravidiel rozhodovacieho signálu v2
- `digest.json` — posledný publikovaný produkčný digest
- `layerzero_favicon_v1.svg` — lokálny favicon
- `tests/` — kontraktové testy
- `CHANGELOG.md` — história významných zmien

## Validácia

```bash
python -m unittest discover -s tests
```

Testy spúšťajú vykreslenie v Node nad publikovaným digestom aj nad syntetickými digestami. Pri zmene vzhľadu over stránku v prehliadači v tmavom aj svetlom vzhľade pri šírke 1280 a 390 px. Validácia produkčného publishu nie je ukončená iba tým, že tracker beh je zelený; treba potvrdiť aj nový `digest.json` v `ZRO-dashboard/main`.

## Hosting

GitHub Pages: **Settings → Pages → Source: `main` (root)**. Statický hosting bez server-side vrstvy.
