"""Contract tests for the v5 dashboard (index.html + app.js + dashboard-v5.js).

The page is presentation only: every value comes from digest.json. These tests run the
render function in Node against the published digest and against small synthetic digests.
"""
import json
import re
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = (ROOT / "index.html").read_text(encoding="utf-8")
APP = (ROOT / "app.js").read_text(encoding="utf-8")
SCRIPT = (ROOT / "dashboard-v5.js").read_text(encoding="utf-8")
FAVICON_PATH = ROOT / "layerzero_favicon_v1.svg"
# Published by ZRO_monitoring with every production run (scripts/tracker_schedule.py).
SCHEDULE = json.loads((ROOT / "schedule.json").read_text(encoding="utf-8"))
NODE = shutil.which("node")

RUNNER = r"""
const api = require(process.argv[1] + '/dashboard-v5.js');
let input = '';
process.stdin.on('data', c => input += c);
process.stdin.on('end', () => {
  const job = JSON.parse(input);
  api.setSchedule(job.schedule);
  const out = {
    parts: api.render(job.digest, job.lang || 'en', job.now),
    attention: api.attentionItems(job.digest, job.now, 'en'),
    freshness: job.ages.map(h => api.freshness(new Date(job.now - h * 3.6e6).toISOString(), job.now, 'en').tone),
    freshLabel: api.freshness(new Date(job.now - 3.6e6).toISOString(), job.now, 'en').label,
    schedule: api.schedule(),
    future: api.freshness(new Date(job.now + 3.6e6).toISOString(), job.now, 'en').tone,
    blank: api.freshness('', job.now, 'en').tone,
    constants: [api.BUY_THRESHOLD, api.SELL_THRESHOLD],
    languages: api.LANGUAGES.map(l => l.code),
    stringKeys: Object.keys(api.STRINGS),
    staticText: api.staticText('en'),
  };
  process.stdout.write(JSON.stringify(out));
});
"""

GROUPS = ("grp_signal", "grp_exchanges", "grp_holders", "grp_trading", "sec_value", "sec_coverage")
NOW = 1797757200000  # 2026-12-20T09:00:00Z


def run(digest, ages=(0.1,), lang="en", schedule=SCHEDULE):
    job = {"digest": digest, "now": NOW, "ages": list(ages), "lang": lang, "schedule": schedule}
    result = subprocess.run([NODE, "-e", RUNNER, str(ROOT)], input=json.dumps(job),
                            text=True, capture_output=True, check=False)
    if result.returncode != 0:
        raise AssertionError(result.stderr)
    out = json.loads(result.stdout)
    # Closed groups of cards under Details; a group without a card is "".
    found = {part.split('"', 1)[0]: part.split('class="drow"', 1)[0] for part in out["parts"]["details"].split('<details class="grp" data-group="')[1:]}
    unknown = set(found) - set(GROUPS)
    if unknown:
        raise AssertionError(f"unknown groups {unknown}")
    out["groups"] = {name: found.get(name, "") for name in GROUPS}
    return out


def html(out):
    return "".join(out["parts"].values())


def cards(text):
    """Cards of one section by their key, in order."""
    return {key: part for key, part in re.findall(r'<article[^>]*data-card="([\w-]+)".*?>(.*?)</article>', text, re.S)}


def meta(run_time="2026-12-20T07:01:31Z"):
    return {"run_id": "github-actions:1", "run_number": 1570, "run_time_iso_utc": run_time, "tracker_version": "2.19.0",
            "wallets_ok": 975, "wallets_total": 975, "github_workflow_run_attempt": 1}


def decision(signal="REVIEW_REQUIRED", **extra):
    value = {"schema_version": 2, "policy_id": "zro_decision_v2_20261219_whale_evidence_interval", "status": "active", "signal": signal,
             "market_signal": "HOLD", "raw_candidate_signal": signal, "run_id": "github-actions:1", "run_attempt": 1,
             "captured_at_iso_utc": "2026-12-20T07:01:31Z", "guardrails": {"buy_blockers": []}, "data_gaps": []}
    value.update(extra)
    return value


LEAKS = ("undefined", "NaN", "[object", "null", "Infinity")


def vote_window(n, first="2025-12-26"):
    cell = lambda mean, count: {"n": count, "mean_pct": mean}
    rule = {"by_signal": {"BUY": cell(0.68, 119 if n else 0), "HOLD": cell(None, 0), "SELL": cell(-0.44, 246 if n else 0)}}
    return {"first_day": first, "all_days": cell(-0.08 if n else None, n), "rules": {"three_of_five": rule, "four_of_five": rule}}


def indicator_vote():
    """digest.indicator_vote as published by ZRO_monitoring v2.23.0, shortened."""
    return {"status": "active", "test_started_day": "2026-12-26", "last_closed_day": "2026-12-25",
            "indicators": [{"id": "macd", "vote": "BUY"}, {"id": "ema", "vote": "SELL"}, {"id": "donchian", "vote": "NEUTRAL"},
                           {"id": "rsi", "vote": "SELL"}, {"id": "cvd", "vote": "SELL"}],
            "rules": {"three_of_five": {"need": 3, "signal": "SELL", "since_day": "2026-11-04", "days_in_signal": 52, "change_since_start_pct": -65.26},
                      "four_of_five": {"need": 4, "signal": "HOLD", "since_day": "2026-12-18", "since_day_is_lower_bound": True, "days_in_signal": 8, "change_since_start_pct": -6.49}},
            "series": {"first_day": "2026-12-23", "buy": [5, 2, 1], "sell": [0, 3, 3]},
            "evaluation": {"since_test_start": vote_window(0, None), "last_365d": vote_window(365)}}


NEW_HOLDER = "0x" + "c1" * 20


def input_coverage(**changes):
    """digest.input_coverage as published by ZRO_monitoring v2.25.0, shortened."""
    holder = lambda address, zro, sender=None: {"address": address, "zro": zro, "received_from": sender}
    new = holder(NEW_HOLDER, 29e6, {"address": "0x" + "d2" * 20, "label": "LayerZero 1", "zro": 29e6})
    block = {"status": "active", "decision_effect": "none", "inputs": {
        "large_holders": {"status": "active", "covered_pct": 90.7, "holders_checked": 100, "untracked": 9, "untracked_zro": 54.9e6,
                          "largest_untracked": [new, holder("0x" + "e3" * 20, 5.2e6, {"address": "0x" + "f4" * 20, "label": None, "zro": 1e6}), holder("0x" + "a5" * 20, 4e6)],
                          "new": [{**new, "first_seen_iso_utc": "2026-12-20T07:01:31Z"}], "wallets_total": 1042, "wallets_empty": 707,
                          "wider_check": {"measured": "2026-12-26", "holders_checked": 300, "untracked": 160, "untracked_zro": 126.03e6, "untracked_pct_of_ethereum": 17.4}},
        "exchanges": {"status": "active", "covered_pct": 81.7, "visible_zro": 100.2e6, "other_chains_zro": 22.4e6, "other_chains_measured": "2026-12-26"},
        "circulating_supply": {"status": "active", "zro": 655.6e6, "official_unlocked_zro": 812.25e6, "difference_pct": -19.3, "jump": None},
        "open_interest": {"status": "active", "venues": ["gate", "okx"], "covered_pct": 12.1, "market_usd": 39.3e6, "market_venues": 9, "market_measured": "2026-12-26",
                          "source_changes": 15, "runs_compared": 42, "missing_sources": []},
        "spot_cvd": {"status": "active", "venue": "binance", "symbol": "ZROUSDT", "covered_pct": 8.5, "market_volume_24h_usd": 25.7e6}},
        "transfers": {"status": "active", "window_hours": 47.9, "threshold_zro": 1e6, "part_zro": 1e5, "recipients": 10, "total_zro": 3.33e6, "to_untracked": []},
        "constant_inputs": [{"input": "tier1_panel", "runs": 120, "missing": False, "known": True}, {"input": "price_btc", "runs": 8, "missing": True, "known": False},
                            {"input": "buy_block", "runs": 232, "missing": False, "known": True}],
        "unreachable_rules": ["TIER1_CRITICAL_STRONG_SELL"],
        "warnings": [{"code": "NEW_LARGE_HOLDER", **new}]}
    block.update(changes)
    return block


def market_sources(**changes):
    """digest.market_sources as published by ZRO_monitoring v2.28.0, shortened."""
    oi = lambda venue, usd, used, change: {"venue": venue, "zro": usd * 2, "usd": usd, "source": venue, "in_signal": used, "change_24h_pct": change}
    flow = lambda venue, volume, net: {"venue": venue, "in_signal": venue == "binance", "volume_zro_24h": volume, "net_zro_24h": net}
    block = {"status": "partial", "decision_effect": "none",
             "open_interest": {"status": "partial", "total_usd": 24.2e6, "signal_usd": 5.2e6, "change_24h_pct": 1.4, "change_venues": 2,
                               "venues": [oi("binance", 14.1e6, False, None), oi("okx", 2.9e6, True, 3.8), oi("gate", 2.3e6, True, -2.8)],
                               "missing": [{"venue": "bybit", "errors": {"coingecko": "HTTP_429"}}]},
             "spot_flow": {"status": "active", "covered_pct": 19.3, "net_zro_24h": -206e3, "missing": [],
                           "venues": [flow("binance", 2.43e6, -45.1e3), flow("upbit", 1.16e6, 305e3)],
                           "closed_day": {"venue": "bybit", "day": "2026-12-26", "volume_zro": 5.91e6, "net_zro": 95.8e3, "error_code": None}}}
    block.update(changes)
    return block


def other_chains(**changes):
    chain = lambda name, zro, pct: {"chain": name, "exchange_zro": zro, "exchange_pct_of_supply": pct}
    block = {"status": "partial", "decision_effect": "none", "exchange_zro": 16.8e6, "exchange_change_24h_zro": 30e3,
             "chains": [chain("arbitrum", 13.5e6, 55.2), chain("bsc", 2.5e6, None)], "missing": [{"chain": "base", "error_code": "HTTP_500"}]}
    block.update(changes)
    return block


def holder_blocks():
    """Blocks of ZRO_monitoring v2.31.0 (zro_holder_view_v1), values from its trial run of 2026-12-28."""
    part = lambda name, low, high, most: {"id": name, "low": low, "high": high, "max": most}
    move = lambda digit, zro, direction, **extra: {"address": "0x" + digit * 40, "label": None, "name": None, "name_certain": None, "group": None, "delta_zro": zro, "direction": direction, **extra}
    return {"sell_risk": {"status": "active", "window_days": 30, "parts": [
                part("price", 25.0, 25.0, 30), part("spot", 11.6, 11.6, 25), part("holders", 15.0, 20.0, 20), part("leverage", 0.0, 0.0, 15), part("supply", 10.0, 10.0, 10), part("tier1", 0.0, 10.0, 10)],
                "history": [{"at": "2026-11-28T15:01:27Z", "lower": 39.5, "upper": 39.5}, {"at": "2026-12-10T07:01:00Z", "lower": 12.0, "upper": 30.0}, {"at": "2026-12-28T07:01:35Z", "lower": 61.6, "upper": 76.6}]},
            "holder_groups": {"status": "active", "ethereum_supply_zro": 723.6e6, "identified_wallets": 140, "groups": [
                {"id": name, "zro": zro} for name, zro in (("strategic_partner", 157.9e6), ("exchanges", 121.7e6), ("layerzero", 94.3e6), ("contributor_or_grant", 82e6), ("coinbase_prime_client", 81.3e6),
                                                           ("layerzero_fund_recipient", 66.8e6), ("buyers", 26.4e6), ("ftx_alameda", 12.3e6), ("other_known", 6.6e6), ("rest", 74.3e6))]},
            "vesting_recipients": {"status": "active", "wallets": 14, "monthly_zro": 7.84e6, "waiting_wallets": 7, "waiting_zro": 3.08e6},
            "exchange_changes_24h": {"status": "active", "net_zro": 366e3, "exchanges": [{"id": "upbit", "delta_zro": 710e3}, {"id": "binance", "delta_zro": -480e3}, {"id": "other", "delta_zro": 136e3}]},
            "wallet_moves_24h": {"status": "active", "threshold_zro": 25000.0, "wallets": [
                move("a", -561e3, "to_exchange", label="Unknown #40", name="Wintermute 4", name_certain=True), move("b", -315e3, "unknown", label="nansen_mysterious_2026q1_member_165"),
                move("c", 295e3, "from_exchange", label="nansen_mysterious_2026q1_member_14", group="coinbase_prime_client"), move("d", 105e3, "mixed", label="GSR Markets (0xe92)"),
                move("e", -90e3, "to_exchange", name="FTX/Alameda estate", name_certain=False, group="ftx_alameda")]}}


def movement(**changes):
    move = {"id": "m1", "level": "on_exchange", "first_iso_utc": "2026-12-18T18:07:11Z", "main_iso_utc": "2026-12-19T00:49:23Z", "last_iso_utc": "2026-12-19T22:31:00Z",
            "zro": 2.05e6, "exchange_zro": 1.845e6, "exchange_pct": 90.0, "returned_zro": 0.0, "dex_zro": 0.0,
            "exchanges": [{"name": "Kraken", "zro": 1.23e6}, {"name": "Bybit", "zro": 0.41e6}, {"name": "OKX", "zro": 0.123e6}, {"name": "Gate", "zro": 0.041e6}, {"name": "KuCoin", "zro": 0.041e6}],
            "via": ["Wintermute"], "estimated": True, "between_own_wallets": False, "tx": "0x" + "8f" * 32}
    move.update(changes)
    return move


def estate_wallets(**changes):
    block = {"status": "active", "decision_effect": "none", "error_code": None, "owner": "ftx_alameda_estate", "owner_certainty": "inferred",
             "wallets": [{"address": "0x" + "c2" * 20, "zro": 12.3e6}], "total_zro": 12.3e6, "pct_circulating": 1.88, "missing": None,
             "movements": [movement(), movement(id="m0", main_iso_utc="2026-06-03T08:00:00Z", last_iso_utc="2026-06-04T08:00:00Z", zro=5.71e6, exchange_zro=0.4e6, exchange_pct=7.0, returned_zro=5.3e6)]}
    block.update(changes)
    return block


FUND, GENESIS = "0xa9" + "58" * 19, "0x8d" + "ab" * 19


def watched_wallets(fund=None, genesis=None, **changes):
    """Block of ZRO_monitoring v2.37.0: two holders whose owner is not known."""
    holder = lambda origin, address, zro, pct, got, day, moves: {"origin": origin, "owner_certainty": "unknown", "wallets": [{"address": address, "zro": zro}], "total_zro": zro, "pct_circulating": pct,
                                                                 "movements": moves, "movements_total": len(moves), "last_received": {"zro": got, "iso_utc": day}}
    sale = movement(id="g1", first_iso_utc="2026-11-29T05:51:11Z", main_iso_utc="2026-11-29T05:51:11Z", last_iso_utc="2026-11-29T06:00:23Z", zro=6056250.0, exchange_zro=6056250.0, exchange_pct=100.0,
                    exchanges=[{"name": "Binance", "zro": 6056250.0}], via=[], estimated=False)
    block = {"status": "active", "version": "2.37.0", "decision_effect": "none", "error_code": None, "missing": None, "holders": [
        {**holder("layerzero_fund_recipient", FUND, 28999991.0, 4.43, 28999988.0, "2026-11-30T09:17:35Z", []), **(fund or {})},
        {**holder("genesis_recipient", GENESIS, 356250.0, 0.05, 356250.0, "2026-12-24T09:35:47Z", [sale]), **(genesis or {})}]}
    block.update(changes)
    return block


def market_context(**changes):
    """Block of ZRO_monitoring v2.32.0 (zro_market_context_v1): two open periods, two in which NQ did not trade."""
    ok = lambda pct: {"status": "ok", "change_pct": pct}
    shut = {"status": "market_closed", "change_pct": None, "reason": "weekend"}
    part = lambda btc, nq, own, **more: {"status": "estimated", "btc_pp": btc, "nq_pp": nq, "zro_specific_pp": own, "nq_status": "ok" if nq is not None else "market_closed",
                                         "beta_btc": 0.85, "beta_nq": 0.54 if nq is not None else None, "r2": 0.37, "specific_vs_usual": 1.2, **more}
    event = lambda title, at, windows, url="https://example.org/e": {"id": title, "time_iso_utc": at, "earliest_iso_utc": None, "category": "geopolitical", "title": title,
                                                                     "source": "Source A", "url": url, "time_basis": "x", "windows": windows}
    late, early = {"order": "after_move_started", "cause_excluded": True}, {"order": "before_move", "cause_excluded": False}
    block = {"status": "active", "version": "1.0.0", "decision_effect": "none", "kind": "estimate", "window_end_iso_utc": "2026-12-20T06:30:00Z",
             "nq": {"market": "closed", "closed_reason": "weekend", "status": "ok", "last_price": 25000.0, "last_price_iso_utc": "2026-12-18T22:00:00Z", "source": "yahoo", "is_future": True},
             "windows": {"4h": {"zro": ok(1.0), "btc": ok(0.2), "nq": shut, "split": part(0.17, None, 0.83)}, "24h": {"zro": ok(-8.78), "btc": ok(-2.85), "nq": shut, "split": part(-3.02, None, -5.76)},
                         "7d": {"zro": ok(-15.1), "btc": ok(7.2), "nq": ok(-1.0), "split": part(5.2, -0.6, -19.7)}, "30d": {"zro": ok(-48.1), "btc": ok(-18.4), "nq": ok(3.5), "split": {"status": "unavailable", "reason": "SHORT_HISTORY"}}},
             "events": {"status": "active", "items": [event("Strike announced", "2026-12-20T05:08:03Z", {"4h": {"order": "unclear"}, "24h": late}), event("Rate decision", "2026-12-16T19:00:00Z", {"7d": early}),
                                                      event("Older one", "2026-12-02T19:47:00Z", {}), event("Unsafe link", "2026-12-01T10:00:00Z", {}, "javascript:alert(1)")]}}
    block.update(changes)
    return block


def price_forecast(saved=True, **changes):
    """Block of ZRO_monitoring v2.33.0 (zro_price_forecast_v1), shortened to six closed days up to 2026-12-19."""
    none = {"n": 0, "error_pct": None, "error_no_change_pct": None, "direction_pct": None, "down_pct": None, "in_band_pct": None}
    past = {"n": 795, "error_pct": 11.5, "error_no_change_pct": 12.0, "direction_pct": 56.2, "down_pct": 57.0, "in_band_pct": 77.9}
    line = lambda h, live: {"first_day": "2026-12-14", "live_from_day": live if saved else None, "price": [0.7 - 0.01 * i for i in range(6 + h)],
                            "low": [0.6 - 0.01 * i for i in range(6 + h)], "high": [0.8 - 0.01 * i for i in range(6 + h)]}
    row = lambda h, day, up: {"days": h, "target_day": day, "price_usd": 0.65, "low_usd": 0.55, "high_usd": 0.75, "chance_up_pct": up, "change_pct": -2.4}
    block = {"status": "active", "error_code": None, "decision_effect": "none", "recorded_total": 1, "forecast_day": "2026-12-19", "close_usd": 0.666, "signal": "SELL",
             "horizons": [row(1, "2026-12-20", 48.0), row(7, "2026-12-26", 38.2), row(30, "2027-01-18", 35.0)],
             "live": {"first_day": "2026-12-19", "forecasts": 1, "1": none, "7": none, "30": none}, "backtest": {"first_day": "2024-10-17", "last_day": "2026-12-19", "1": {**past, "n": 801}, "7": past, "30": {**past, "n": 772}},
             "series": {"actual": {"first_day": "2026-12-14", "close": [0.71, 0.72, None, 0.69, 0.68, 0.666]}, "1": line(1, "2026-12-20"), "7": line(7, "2026-12-26"), "30": line(30, "2027-01-18")}}
    if not saved:
        block.update(status="unavailable", error_code="RECORD_WINDOW_CLOSED", horizons=[], recorded_total=0, live={**block["live"], "first_day": None, "forecasts": 0})
        for key in ("forecast_day", "close_usd", "signal"):
            del block[key]
    block.update(changes)
    return block


def new_client(**changes):
    """A candidate of ZRO_monitoring v2.35.0 (zro_new_client_v1) with a verified issuer, real values of CADC."""
    row = {"token": "0x49a6f6aeab68ea001beaa4815186eb22fbdccf2a", "symbol": "CADC", "name": "CADC", "stage": "live", "deployed_iso_utc": "2026-07-08T04:24:47Z",
           "contracts": ["0xe0f9483de044b8e0c069a8561bdb580778854143"], "watch_since_iso_utc": "2026-07-09T03:29:47Z", "strong_since_iso_utc": "2026-08-20T13:59:11Z",
           "verifiers": ["LayerZero Labs", "Fidelity Center for Applied Technology"], "networks": ["Base", "Polygon"], "networks_total": 2,
           "first_transfer": {"iso_utc": "2026-11-12T15:50:39Z", "amount": 0.1, "direction": "in", "network": "Polygon", "status": "DELIVERED", "tx": "0x" + "4b" * 32},
           "issuer_verified": True, "issuer": {"issuer": "Loon", "url": "https://loon.finance/cadc", "checked_date": "2026-12-29"},
           "announcement": {"announced": True, "date": "2026-10-29", "source": "https://layerzero.network/blog/loon-cadc-oft-standard"}}
    return {**row, **changes}


def new_clients(*rows, **changes):
    return {"status": "active", "error_code": None, "decision_effect": "none", "note": "Technická stopa, nie oznámenie partnerstva.",
            "candidates": list(rows) or [new_client()], **changes}


def new_blocks():
    return {"meta": meta(), "estate_wallets": estate_wallets(), "watched_wallets": watched_wallets(), "new_clients": new_clients(), "indicator_vote": indicator_vote(), "market_sources": market_sources(), "other_chains": other_chains(), "input_coverage": input_coverage(warnings=[
                {"code": "NEW_LARGE_HOLDER", "address": NEW_HOLDER, "zro": 29e6},
                {"code": "CIRCULATING_SUPPLY_JUMP", "from_zro": 399.9e6, "to_zro": 655.3e6, "change_pct": 63.9, "at_iso_utc": "2026-12-19T07:00:00Z"},
                {"code": "INPUT_CHECK_UNAVAILABLE", "input": "spot_cvd"}, {"code": "REFERENCE_OUTDATED", "reference": "market_open_interest", "measured": "2026-10-01"},
                {"code": "LARGE_TRANSFER_TO_UNTRACKED", "address": NEW_HOLDER, "zro": 2.05e6, "received_from": {"address": "0x" + "d2" * 20, "label": "BitGo 7", "zro": 2.05e6}},
                {"code": "SPLIT_TRANSFER_TO_UNTRACKED", "recipients": 8, "zro": 2.86e6}, {"code": "SOURCE_MISSING", "input": "open_interest", "source": "okx"},
                {"code": "CONSTANT_INPUT", "input": "price_usd", "runs": 9}, {"code": "CONSTANT_INPUT", "input": "spot_cvd", "runs": 7}]), "price": {"zro_usd": 0.7189, "zro_change_24h_pct": -1.18, "zro_change_7d_pct": 4.21, "zro_change_30d_pct": -12.5},
            "cex_aggregate": {"total_zro": 49.9e6, "pct_circulating": 7.62, "tracked_hot_wallets": 65, "net_flow_run": -2133.6,
                              "trend": {"d7": {"status": "available", "delta_zro": 1.2e6}, "d30": {"status": "collecting"}}},
            "atlas": {"status": "active", "source": "atlas_rpc", "source_label": "ATLAS API", "as_of_iso_utc": "2026-12-20T07:00:00Z",
                      "volume_usd": {"d1": 2.1e6, "d7": 15.4e6, "d30": 73.7e6}, "volume_change_7d_vs_prev_pct": -8.0,
                      "open_interest_usd": 4.4e6, "traders_24h": 812, "markets": 41, "burn_estimate_30d": {"zro_low": 16000, "zro_high": 36000}},
            "zro_monthly_balance": {"status": "active", "month": "2026-12", "items": [
                {"id": "unlock", "effect": "increase", "zro": 23.63e6, "basis": "unlock calendar"},
                {"id": "stargate_buyback", "effect": "decrease", "zro": 153785.0, "basis": "month to date"},
                {"id": "interop_burn", "effect": "decrease", "zro": None}], "net": {"zro": 23.47e6, "offset_pct": 0.7}},
            "zero_native_balances": {"status": "ok", "addresses_read": 334, "addresses_total": 334, "by_group_zro": {"cex": 0.0, "bridge_beneficiary": 1950.8},
                "movements": {"status": "active", "tracking_since_iso_utc": "2026-12-19T23:02:00Z", "windows": {
                    "24h": {"window_covered": True, "movements": 0, "net_by_group_zro": {}, "largest": []},
                    "7d": {"window_covered": False, "movements": 1, "net_by_group_zro": {"tier1_cluster": -1500.5}, "largest": [
                        {"address": "0x" + "ab" * 20, "group": "tier1_cluster", "label": "x", "from_iso_utc": "2026-12-19T23:02:00Z",
                         "to_iso_utc": "2026-12-20T03:02:00Z", "delta_zro": -1500.5, "balance_zro": 10.0}]}}}},
            **holder_blocks(), "market_context": market_context(), "price_forecast": price_forecast(),
            "key_dates": {"status": "active", "items": [{"date": "2027-03-31", "date_precision": "after", "title": "Fee switch vote on Zero", "source": "The Defiant", "source_url": "https://thedefiant.io/x"}]},
            "intelligence_events": {"status": "active", "items": [{"event_date": "2026-12-18", "title": "USD.AI moves to CCIP", "types": ["CUSTOMER_LOSS", "MIGRATION_OUT", "COMPETITOR_WIN"], "sentiment": "BEARISH", "severity": "HIGH", "primary_source": "https://example.org/a"}]}}


LANGUAGE_ORDER = ["en", "zh", "es", "fr", "pt", "id", "ru", "de", "ja", "vi", "tr", "ko", "it", "cs", "sk"]
I18N = ROOT / "i18n"
PLACEHOLDER = re.compile(r"\{([a-z0-9_]+)\}")

I18N_RUNNER = r"""
const api = require(process.argv[1] + '/dashboard-v5.js');
const fs = require('fs');
let input = '';
process.stdin.on('data', c => input += c);
process.stdin.on('end', () => {
  const job = JSON.parse(input);
  api.setSchedule(JSON.parse(fs.readFileSync(process.argv[1] + '/schedule.json', 'utf8')));
  const out = {};
  for (const l of api.LANGUAGES) {
    const dict = l.code === 'en' ? {} : JSON.parse(fs.readFileSync(process.argv[1] + '/i18n/' + l.code + '.json', 'utf8'));
    out[l.code] = { digests: job.digests.map(d => api.render(d, l.code, job.now, dict)), staticText: api.staticText(l.code, dict) };
  }
  process.stdout.write(JSON.stringify(out));
});
"""


@unittest.skipIf(NODE is None, "node is not installed")
class PublishedDigestTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.digest = json.loads((ROOT / "digest.json").read_text(encoding="utf-8"))
        cls.out = run(cls.digest)

    def test_every_section_renders_without_leaks(self):
        text = html(self.out)
        for leak in LEAKS:
            self.assertNotIn(leak, text)
        self.assertIsNone(re.search(r"\{[a-z_0-9]+\}", text), "unfilled placeholder")
        for part in ("status", "now", "market", "balance", "supply", "dates", "details"):
            self.assertTrue(self.out["parts"][part], part)

    def test_retired_content_is_gone(self):
        text = html(self.out)
        for retired in ("Zero launch", "posterior", "confidence", "Legacy"):  # order books came back on 2026-12-28 (owner), as market depth
            self.assertNotIn(retired, text)

    def test_every_card_tile_and_column_has_an_info_box(self):
        parts = self.out["parts"]
        for name in ("now", "market", "supply", "details"):
            text = parts[name]
            blocks = len(re.findall(r'<article class="(?:tile|card)\b', text)) + text.count('class="drow"')
            infos = text.count('<details class="info">')
            self.assertGreater(blocks, 0, name)
            self.assertEqual(infos, blocks, name)
        for name in ("info_dates", "info_events"):
            self.assertIn('<details class="info">', parts[name], name)
        for box in re.findall(r'<details class="info">.*?</details>', html(self.out)):
            self.assertIn("<b>Shows</b>", box)
            self.assertIn("<b>Source</b>", box)
            self.assertIn("<b>Updated</b>", box)
            self.assertRegex(box, r'<summary aria-label="About [^"]+"')

    def test_every_chart_has_a_text_alternative(self):
        text = html(self.out)
        charts = re.findall(r'role="img"( aria-label="[^"]*")?', text)
        self.assertGreater(len(charts), 5)
        for label in charts:
            self.assertRegex(label, r'aria-label="[^"]{3,}"')

    def test_info_texts_are_complete_pairs(self):
        keys = set(self.out["stringKeys"])
        for key in (k for k in keys if k.endswith("_i_what")):
            self.assertIn(key.replace("_i_what", "_i_src"), keys, key)

    def test_every_text_key_used_exists_in_english(self):
        used = set(re.findall(r'\bt\("([a-z0-9_]+)"[,)]', SCRIPT))
        used |= {k for k in re.findall(r'data-i18n(?:-label)?="([a-z0-9_]+)"', INDEX)}
        missing = sorted(k for k in used if k not in self.out["stringKeys"])
        self.assertEqual(missing, [])


@unittest.skipIf(NODE is None, "node is not installed")
class BehaviourTests(unittest.TestCase):
    def test_freshness_follows_the_published_schedule_with_tolerance(self):
        self.assertEqual(SCHEDULE["schema"], "zro_tracker_schedule_v1")
        self.assertEqual(SCHEDULE["source"], "scripts/tracker_schedule.py (DECLARED)")
        out = run({"meta": meta()}, ages=(0.1, 3.9, 4.9, 5.1, 8.9, 9.1, 27.2))
        self.assertEqual(out["schedule"]["intervalH"], SCHEDULE["interval_hours"])
        self.assertEqual([out["schedule"]["freshMaxAgeH"], out["schedule"]["delayedMaxAgeH"]], [5, 9])
        self.assertEqual(out["freshness"], ["good", "good", "good", "warn", "warn", "bad", "bad"])
        self.assertEqual([out["future"], out["blank"]], ["warn", "warn"])
        self.assertEqual(out["constants"], [60, 60])

    def test_interval_comes_from_schedule_json_not_from_the_page(self):
        six = dict(SCHEDULE, interval_hours=6, slot_hours_utc=[3, 9, 15, 21])
        out = run({"meta": meta()}, ages=(5.9, 6.9, 7.1, 13.1), schedule=six)
        self.assertEqual(out["freshness"], ["good", "good", "warn", "bad"])
        self.assertIn("about every 6\u00a0h", out["staticText"]["foot_data"])

    def test_missing_or_invalid_schedule_says_so(self):
        for bad in (None, {}, dict(SCHEDULE, schema="other"), dict(SCHEDULE, interval_hours=0),
                    dict(SCHEDULE, interval_hours="4")):
            out = run({"meta": meta()}, ages=(0.1, 27.2), schedule=bad)
            self.assertIsNone(out["schedule"]["intervalH"], bad)
            self.assertEqual(out["freshness"], ["warn", "warn"])
            self.assertTrue(out["freshLabel"].startswith("schedule unknown"), out["freshLabel"])
            self.assertIn("about every ?\u00a0h", out["staticText"]["foot_data"])

    def test_language_order_is_english_then_ethnologue(self):
        out = run({"meta": meta()})
        self.assertEqual(out["languages"], LANGUAGE_ORDER)

    def test_footer_uses_the_published_interval(self):
        out = run({"meta": meta()})
        self.assertIn("about every 4\u00a0h", out["staticText"]["foot_data"])

    def test_active_signal_shows_score_bands_thresholds_and_blockers(self):
        d = {"meta": meta(), "unlock_calendar": {"status": "scheduled", "hours_to": -5, "zro": 23.63e6, "occurred": True, "days_to": 0},
             "decision_support": decision("REVIEW_REQUIRED", guardrails={"buy_blockers": ["TIER1_NEGATIVE_BREACH_REQUIRES_REVIEW", "NEAR_TERM_KNOWN_AMOUNT_UNLOCK"]},
                                          scores={"trend_readiness": {"lower": 30.2, "upper": 45.2}, "dip_readiness": {"score": 12.0},
                                                  "market_sell_risk": {"lower": 28.0, "upper": 43.0}})}
        now = run(d)["parts"]["now"]
        self.assertIn('<div class="cap">Market direction</div><div class="fact-v "><span class="tile-v">Hold</span>', now)
        self.assertRegex(now, r'<div class="cap">Buying</div><div class="fact-v bad"><svg.*?</svg>Blocked</div>')
        self.assertIn("published signal: review", now)
        self.assertIn('class="tile tone-neutral" data-tile="decision"', now)
        self.assertIn("30.2–45.2", now)
        self.assertIn("threshold 60", now)
        self.assertIn("reduce from 60", now)
        self.assertIn('title="unresolved Tier 1 outflows (automated review, phase 2)"', now)
        self.assertIn(">Tier 1 outflows<", now)
        self.assertIn("unlock 5\u00a0h ago", now)
        self.assertIn("Buying blocked by", now)
        self.assertNotIn("TIER1_NEGATIVE_BREACH_REQUIRES_REVIEW", now)

    def test_market_direction_is_separate_from_the_buy_block(self):
        def now(signal, blockers=(), **extra):
            return run({"meta": meta(), "decision_support": decision(signal, guardrails={"buy_blockers": list(blockers)}, **extra)})["parts"]["now"]
        blocked = now("BUY_BLOCKED", ["TIER1_FLOW_UNAVAILABLE"], market_signal="BUY", raw_candidate_signal="BUY")
        self.assertIn('<span class="tile-v">Buy</span>', blocked)
        self.assertIn("Blocked</div>", blocked)
        self.assertIn("published signal: blocked", blocked)
        pending = now("BUY_BLOCKED", ["TIER1_FLOW_UNAVAILABLE"], market_signal="CONFIRMATION_PENDING", raw_candidate_signal="BUY")
        self.assertIn('<span class="tile-v">Awaiting confirmation</span>', pending)
        self.assertIn("before guards: buy", pending)
        free = now("SELL", market_signal="SELL")
        self.assertIn('<span class="tile-v">Reduce</span>', free)
        self.assertIn(">Not blocked</div>", free)
        self.assertNotIn("published signal", free)
        # Verified critical evidence overrides the market candidate and must stay in the headline.
        self.assertIn('<span class="tile-v">Strong reduce</span>', now("STRONG_SELL", ["TIER1_FLOW_UNAVAILABLE"], market_signal="HOLD"))

    def test_price_forecast_card(self):
        now = lambda block: run({"meta": meta(), "price_forecast": block})["groups"]["grp_signal"]
        card = now(price_forecast())
        self.assertIn('<span class="vote-v bad">Reduce</span><span class="sub">chance of a rise in 7\u00a0d: 38%</span>', card)
        for text in ("This is a test, not advice.", "Dec 26 <", "<b>$0.6500</b>", "−2.4%", "From the closing price of Dec 19, 2026: $0.6660",
                     "Dotted line, Dec 26, 2026: from here on, every forecast was saved before the real price was known.", "12.0%", "57.0%", "77.9%",
                     "The test has no result yet. The first one comes after Dec 20, 2026."):
            self.assertIn(text, card)
        # One chart for each horizon, seven days shown first; a day without a real price leaves a gap instead of a zero.
        self.assertEqual((card.count("<svg viewBox"), card.count(' checked>'), card.count('id="fc-h7" checked')), (3, 1, 1))
        self.assertEqual(re.findall(r'class="fc-r" d="([^"]*)"', card)[0].count("M"), 2)
        self.assertIn("<title>Dec 16, 2026: forecast $0.6800, range $0.5800 to $0.7800</title>", card)
        self.assertIn("<title>Dec 19, 2026: real price $0.6660, forecast $0.6500, range $0.5500 to $0.7500</title>", card)
        self.assertIn("Last 5 days in numbers", card)

    def test_price_forecast_says_what_is_missing(self):
        now = lambda block: run({"meta": meta(), "price_forecast": block})["groups"]["grp_signal"]
        first = now(price_forecast(saved=False))
        self.assertIn("The test has not started yet. The first forecast is made after midnight UTC.", first)
        self.assertNotIn("Dotted line", first)
        self.assertNotIn("vote-v", first)
        self.assertIn("Past data", first)
        self.assertIn("A new forecast could not be made. This is the last one, from Dec 19, 2026.", now(price_forecast(status="stale", error_code="MARKET_UNAVAILABLE")))
        failed = now({"status": "unavailable", "error_code": "FORECAST_UNEXPECTED"})
        self.assertIn("The forecast is unavailable in this run.", failed)
        self.assertNotIn("<svg", failed)
        self.assertNotIn('data-card="forecast"', run({"meta": meta()})["groups"]["grp_signal"])
        live = {**price_forecast()["live"], "1": {"n": 3, "error_pct": 4.2, "error_no_change_pct": 4.3, "direction_pct": 66.7, "down_pct": 33.3, "in_band_pct": 100.0}}
        tested = now(price_forecast(live=live))
        self.assertIn("66.7%", tested)
        self.assertNotIn("no result yet", tested)

    def test_indicator_vote_card(self):
        vote = indicator_vote()
        now = run({"meta": meta(), "indicator_vote": vote})["groups"]["grp_signal"]
        self.assertIn('data-card="vote"', now)
        self.assertIn('<span class="vote-v bad">Reduce</span><span class="sub">since Nov 4, 2026 (52\u00a0d), price −65.3%</span>', now)
        self.assertIn("since ≤\u00a0Dec 18, 2026", now)
        for text in ("MACD 12/26/9: buy", "EMA 20/50: reduce", "Donchian 20: neutral", "3 of 5, last 365\u00a0days", "all days", "(n\u00a0365)",
                     "The test runs since Dec 26, 2026. Its first 7-day results come after Jan 3, 2027."):
            self.assertIn(text, now)
        self.assertIn('aria-label="Last 3\u00a0days: majority for buying on 1\u00a0days, for reducing on 2\u00a0days"', now)
        self.assertEqual((now.count('class="up"'), now.count('class="down"')), (1, 2))
        self.assertNotIn("3 of 5, test", now)
        vote["evaluation"]["last_365d"]["all_days"]["mean_pct"] = -0.04
        self.assertIn('<td class="num ">0.0% <span', run({"meta": meta(), "indicator_vote": vote})["groups"]["grp_signal"])
        vote["evaluation"]["since_test_start"] = vote_window(12)
        later = run({"meta": meta(), "indicator_vote": vote})["groups"]["grp_signal"]
        self.assertIn("3 of 5, test", later)
        self.assertNotIn("Its first 7-day results", later)
        failed = run({"meta": meta(), "indicator_vote": {"status": "unavailable", "error_code": "CANDLES_UNAVAILABLE"}})["groups"]["grp_signal"]
        self.assertIn("Daily prices are unavailable, so there is no vote.", failed)
        self.assertNotIn('data-card="vote"', run({"meta": meta()})["groups"]["grp_signal"])

    def test_data_completeness_card(self):
        card = run({"meta": meta(), "input_coverage": input_coverage()})["groups"]["sec_coverage"]
        self.assertIn('data-card="coverage"', card)
        self.assertEqual(card.count('<details class="info">'), 1)
        for text in ("100 largest wallets", "Not followed: 9 of 100, 54.9M\u00a0ZRO", "Ethereum only. On other chains: 22.4M\u00a0ZRO (measured Dec 26, 2026)",
                     "Only Gate, OKX. 9 large exchanges together: $39.3M (measured Dec 26, 2026)", "Changes in the exchanges used, last 42 runs: 15",
                     "Only Binance ZROUSDT. Whole market: $25.7M in 24\u00a0h", "Unlocked by LayerZero&#39;s schedule: 812.3M\u00a0ZRO",
                     "160 of the 300 largest wallets on Ethereum are not followed", "707 of 1,042",
                     "wallets that are not followed received 3.33M\u00a0ZRO from followed wallets and kept it. Receiving wallets: 10, each at least 100K\u00a0ZRO",
                     "Tier 1 score in the older signal panel: the same value in the last 120 runs", "ZRO/BTC: no value in the last 8 runs",
                     "Buying was blocked in each of the last 232 runs.", "“Strong reduce” right after a Tier 1 outflow: this rule cannot fire in the current version."):
            self.assertIn(text, card)
        self.assertEqual(re.findall(r'<div class="meter flat" aria-hidden="true"><i class="(\w+)" style="width:([\d.]+)%">', card),
                         [("accent", "90.7"), ("accent", "81.7"), ("warn", "12.1"), ("warn", "8.5")])
        self.assertIn('href="https://etherscan.io/address/' + NEW_HOLDER + '"', card)
        self.assertEqual(card.count(">new</span>"), 1)
        self.assertIn("<td>LayerZero 1</td>", card)
        self.assertIn("<td>0xf4f4…f4f4</td>", card)
        self.assertIn("<td>—</td>", card)
        self.assertEqual(run({"meta": meta()})["groups"]["sec_coverage"], "")

    def test_more_exchanges_and_chains(self):
        d = {"meta": meta(), "input_coverage": input_coverage(), "market_sources": market_sources(), "other_chains": other_chains()}
        groups = run(d)["groups"]
        market, chains = cards(groups["grp_trading"]), cards(groups["grp_exchanges"])
        self.assertEqual((list(market), list(chains)), (["wider-flow", "wider-oi", "regime"], ["cex"]))
        shown = {**market, **chains}
        for key, texts in {
                "wider-oi": ("$24.2M", "24\u00a0h: +1.4%", "3 exchanges together. The signal reads OKX, Gate, 21% of it.", "Not read in this run: Bybit", "+3.8%", "−2.8%", ">—<"),
                "wider-flow": ("−206K\u00a0ZRO", "on 2 exchanges, which carry 19% of the reported volume", "Upbit", "+305K", "Bybit publishes only finished days. Dec 26, 2026: +95.8K\u00a0ZRO, traded 5.91M\u00a0ZRO."),
                "cex": ("Exchange ZRO on other chains", "16.8M\u00a0ZRO", "24\u00a0h: +30K\u00a0ZRO", "Arbitrum", "BNB Smart Chain", "55%", "Not read in this run: Base")}.items():
            self.assertEqual(shown[key].count('<details class="info">'), 1, key)
            for part in texts:
                self.assertIn(part, shown[key], key)
        mixed = run({**d, "market_sources": market_sources(version="1.0.0")})["groups"]["grp_trading"]  # changes in ZRO next to changes in USD
        self.assertNotIn("+3.8%", mixed)
        self.assertNotIn("+1.4%", mixed)
        older = run({"meta": meta(), "input_coverage": input_coverage()})["groups"]
        self.assertEqual((older["grp_exchanges"], list(cards(older["grp_trading"]))), ("", ["leverage", "spot", "regime"]))

    def test_shorter_flow_windows_and_funding_stand_with_all_exchanges(self):
        block = market_sources()
        block["spot_flow"].update(net_zro_2h=12e3, net_zro_6h=-40e3)
        shown = cards(run({"meta": meta(), "market_sources": block, "trajectories": {"derivatives": {"funding_now_pct": -0.0123}}})["groups"]["grp_trading"])
        for part in ("Net in 2\u00a0h", "+12K\u00a0ZRO", "Net in 6\u00a0h", "−40K\u00a0ZRO"):
            self.assertIn(part, shown["wider-flow"])
        self.assertIn("Funding rate", shown["wider-oi"])
        self.assertIn("−0.012%", shown["wider-oi"])

    def test_signal_that_reads_all_exchanges_and_chains(self):
        market = market_sources()
        for row in market["open_interest"]["venues"] + market["spot_flow"]["venues"]:
            row["in_signal"] = True
        block = input_coverage(unreachable_rules=[])
        block["inputs"]["exchanges"].update(covered_pct=None, other_chains_in_signal=True, exchanges_without_wallet=27, exchanges_without_wallet_measured="2026-12-27")
        block["inputs"]["open_interest"].update(venues=["binance", "bingx", "gate", "okx"], covered_pct=100.0)
        block["inputs"]["spot_cvd"] = {"status": "active", "venues": ["binance", "upbit"], "covered_pct": 23.1, "market_volume_24h_usd": 25.7e6}
        d = {"meta": meta(), "input_coverage": block, "market_sources": market, "other_chains": other_chains(),
             "decision_support": decision(observations={"cex_measurement": {"other_chains": {"compared": ["arbitrum"], "missing": []}},
                                                        "wider_market": {"open_interest_decided_by": {"venue": "bingx", "change_without_pct": -6.3}}})}
        both = lambda: run(d)["parts"]["details"]
        text = both()
        for part in ("3 exchanges together. The signal reads all of them.", "The signal reads all of them.</p>", "The signal counts how much it changes.",
                     "24\u00a0h: −6.3% without BingX, +1.4% with it", "BingX alone decides whether the total counts as rising, falling or hardly changed.",
                     "Ethereum: 100.2M\u00a0ZRO. Other chains: 22.4M\u00a0ZRO.", ">122.6M\u00a0ZRO<", "Missing: 27 exchanges that trade ZRO and have no known wallet (checked Dec 27, 2026)",
                     "Exchanges read: 4 of 9 large ones", "Exchanges read: 2. Whole market as reported by exchanges: $25.7M"):
            self.assertIn(part, text)
        for part in ("does not count it", "Ethereum only. On other chains", "not checked", "this rule cannot fire"):
            self.assertNotIn(part, text)
        for row in market["open_interest"]["venues"] + market["spot_flow"]["venues"]:
            row["in_signal"] = False
        self.assertEqual(both().count("The signal could not use this input in this run."), 2)

    def test_more_exchanges_and_chains_without_values_say_so(self):
        for wider in (market_sources(status="unavailable", open_interest=None, spot_flow=None), {"status": "unavailable"}):
            text = run({"meta": meta(), "input_coverage": input_coverage(), "market_sources": wider, "other_chains": {"status": "unavailable", "chains": []}})["parts"]["details"]
            for key in ("wider-oi", "wider-flow", "cex"):
                self.assertRegex(text, r'data-card="' + key + r'"(?:(?!</article>).)*<p class="muted">not checked</p>')

    def test_market_depth_against_its_usual_size(self):
        venue = lambda name, bid, ask, loss: {"venue": name, "bid_usd": bid, "ask_usd": ask, "sale_loss_pct": loss}
        block = {"status": "partial", "decision_effect": "none", "range_pct": 2, "sale_usd": 100000, "bid_usd": 338682, "ask_usd": 329334,
                 "venues": [venue("coinbase", 210327, 119651, 0.53), venue("binance", 128355, 209683, None)], "missing": [{"venue": "okx", "error_code": "HTTP_500"}],
                 "usual": {"status": "available", "days": 7, "runs": 41, "bid_usd": 441000, "ask_usd": 300000, "bid_change_pct": -23.2, "ask_change_pct": 9.8}}
        d = {"meta": meta(), "market_sources": market_sources(), "market_depth": block}
        shown = cards(run(d)["groups"]["grp_trading"])
        self.assertEqual(list(shown), ["wider-flow", "wider-oi", "depth", "regime"])
        for part in ("$339K", "−23% vs the usual $441K", "at most 2% below the price, on 2 exchanges", "buy $339K", "sell $329K", "Loss on a $100K sale", "0.53%", ">—<", "Not read in this run: OKX"):
            self.assertIn(part, shown["depth"])
        block["usual"] = {"status": "collecting", "days": 7, "runs": 3}
        self.assertIn("usual size not known yet", cards(run(d)["groups"]["grp_trading"])["depth"])
        d["market_depth"] = {"status": "unavailable", "error_code": "NO_ORDER_BOOK", "missing": []}
        self.assertIn("not checked", cards(run(d)["groups"]["grp_trading"])["depth"])
        del d["market_depth"]   # digests before v2.31.0
        self.assertNotIn("depth", cards(run(d)["groups"]["grp_trading"]))

    def test_market_context_card(self):
        d = {"meta": meta(), "price": {"zro_usd": 0.5}, "market_sources": market_sources(), "market_context": market_context()}
        parts = run(d)["parts"]
        shown = cards(parts["market"])
        self.assertEqual(list(shown), ["context"])
        card = shown["context"]
        for part in (">estimate<", "−8.8%", "specific to ZRO: −5.8\u00a0pp", "1.2 times its usual size", ">market closed<", "+7.2%", "Beta BTC / Nasdaq: 0.85 / 0.54 · R² 0.37",
                     "Beta BTC / Nasdaq: 0.85 / — · R² 0.37", "It does not prove a cause.", "do not trade right now (weekend)", "After the start of the 24\u00a0h move, so it did not start it.",
                     "Before the start of the 7\u00a0d move. That alone does not prove a cause.", 'href="https://example.org/e"', "Source A"):
            self.assertIn(part, card)
        self.assertNotIn("javascript:", card)
        self.assertNotIn(">0.0%<", card)   # a closed market is never shown as an unchanged price
        self.assertRegex(parts["now"], r"24\u00a0h · [^<]*2026[^<]*: ZRO −8.8% · BTC −2.9% · Nasdaq 100 market closed · specific to ZRO −5.8\u00a0pp \(estimate\)")

    def test_market_context_without_data_says_so(self):
        gone = {"status": "missing", "change_pct": None, "reason": "STALE"}
        block = market_context()
        for row in block["windows"].values():
            row["nq"] = gone
            row["split"].update(nq_pp=None, nq_status="missing")
        block["nq"].update(status="missing", market="open", closed_reason=None)
        block["events"] = {"status": "partial", "items": []}
        card = cards(run({"meta": meta(), "market_context": block})["parts"]["market"])["context"]
        self.assertGreaterEqual(card.count(">missing<"), 5)
        self.assertIn("Not all event sources could be read in this run.", card)
        self.assertNotIn("No event with an exact time", card)
        perpetual = market_context()
        perpetual["nq"].update(source="hyperliquid", is_future=False)
        self.assertIn("perpetual contract on Hyperliquid", cards(run({"meta": meta(), "market_context": perpetual})["parts"]["market"])["context"])
        for row in block["windows"].values():
            row.update(zro=gone, btc=gone)
        for empty in (block, {"status": "unavailable", "error_code": "MARKET_CONTEXT_UNEXPECTED"}):
            self.assertIn('<p class="muted">not checked</p>', cards(run({"meta": meta(), "market_context": empty})["parts"]["market"])["context"])
        self.assertNotIn("context", cards(run({"meta": meta()})["parts"]["market"]))   # digests before v2.32.0

    def test_repeat_sellers_separate_empty_addresses(self):
        seller = {"status": "active", "sellers_tracked": 16, "remaining_zro": 1066605.05, "pct_sold": 61.1}
        hold = {"sellers_with_balance": 3, "remaining_zro": 1066605.05, "sent_zro": 1674888, "pct_sent": 61.1,
                "largest_remaining_zro": 539048.44, "empty_addresses": 13, "empty_sent_zro": 1.5e6}
        text = run({"meta": meta(), "price_outlook": {"seller_exhaustion": {**seller, "by_balance": hold}}})["groups"]["grp_exchanges"]
        self.assertIn("Sellers with a balance: 3. The largest holds 539K\u00a0ZRO.", text)
        self.assertIn("Empty addresses: 13.", text)
        older = run({"meta": meta(), "price_outlook": {"seller_exhaustion": seller}})["groups"]["grp_exchanges"]
        self.assertNotIn("Empty addresses", older)

    def test_estate_wallets_card(self):
        def card(**changes):
            supply = run({"meta": meta(), "estate_wallets": estate_wallets(**changes)})["parts"]["supply"]
            return re.search(r'<article class="card wide"[^>]*data-card="followed".*?</article>', supply, re.S).group(0)
        text = card()
        for part in ("Followed large wallets", "Probably FTX/Alameda", "12.3M\u00a0ZRO", "1.9% of circulating supply", "About 6 times the last move.",
                     'href="https://etherscan.io/tx/0x' + "8f" * 32 + '"', "Last move · Dec 19, 2026", "2.05M\u00a0ZRO", "90% on exchanges",
                     'aria-label="Kraken 60%, Bybit 20%, OKX 6%, Other exchanges (2) 4%, Not seen on an exchange 10%"',
                     "Route through Wintermute. The split by exchange is an estimate.", "Jun 3, 2026", "5.71M · 7%"):
            self.assertIn(part, text)
        self.assertEqual(text.count('<details class="info">'), 1)
        self.assertNotIn("Back in the wallets", text)  # only the move from June went back
        test = card(movements=[movement(level="test", zro=15.0, exchange_zro=0.0, exchange_pct=0.0, exchanges=[], via=[], estimated=False)])
        self.assertIn("Last move · Dec 19, 2026", test)
        self.assertIn(">test transfer</span>", test)
        self.assertNotIn("Latest moves", test)      # one move needs no list
        for part in ("times the last move", "on exchanges</span>", "estimate."):  # the info box names the estimate with a bracket behind it
            self.assertNotIn(part, test)
        moved = card(movements=[movement(level="moved", exchange_zro=0.0, exchange_pct=0.0, exchanges=[], estimated=False)])
        self.assertIn("not on an exchange yet", moved)
        back = card(movements=[movement(exchange_zro=0.0, exchange_pct=0.0, exchanges=[], returned_zro=2.05e6)])
        self.assertIn('aria-label="Back in the wallets 100%"', back)
        self.assertNotIn("Coinbase Prime", text)
        prime = card(movements=[movement(), movement(id="m2", main_iso_utc="2026-09-29T15:53:23Z", exchanges=[{"name": "Coinbase Prime", "zro": 1.845e6}])])
        self.assertIn("Sep 29, 2026: went to Coinbase Prime, which also stores tokens for its clients. A sale is less certain there.", prime)

    def test_watched_wallets_card(self):
        def card(*args, **changes):
            supply = run({"meta": meta(), "watched_wallets": watched_wallets(*args, **changes)})["parts"]["supply"]
            return re.search(r'<article class="card wide"[^>]*data-card="followed".*?</article>', supply, re.S).group(0)
        text = card()
        for part in ("Followed large wallets", "Owner unknown", "ZRO from a LayerZero fund", "29M\u00a0ZRO", "4.4% of circulating supply", "Last received: 29M\u00a0ZRO · Nov 30, 2026",
                     f'href="https://etherscan.io/address/{FUND}"', "No move has been seen yet.", "ZRO from LayerZero&#39;s initial token distribution", "Last move · Nov 29, 2026", "6.06M\u00a0ZRO",
                     "100% on exchanges", 'aria-label="Binance 100%"', "For the other two wallets only the origin of the ZRO is verified, their owner is not known."):
            self.assertIn(part, text)
        self.assertNotIn("Latest moves", text)      # one move needs no list
        self.assertNotIn("Probably FTX/Alameda", text)
        both = card(genesis={"movements": [movement(id="g2"), movement(id="g1", main_iso_utc="2026-11-29T05:51:11Z")]})
        self.assertIn("Latest moves and the share that reached exchanges", both)
        gap = card(fund={"total_zro": None, "pct_circulating": None, "last_received": None}, missing={"from_block": 1, "to_block": 2})
        for part in ("The balance could not be read in this run.", "Some transfers from the two large wallets with an unknown owner could not be read."):
            self.assertIn(part, gap)
        off = run({"meta": meta(), "watched_wallets": {"status": "unavailable", "error_code": "X"}})["parts"]["supply"]
        self.assertIn("This data is unavailable in this run.", off)
        self.assertNotIn('data-card="followed"', run({"meta": meta()})["parts"]["supply"])  # digest older than ZRO_monitoring v2.37.0

    def test_followed_wallets_share_one_list_of_moves(self):
        d = {"meta": meta(), "estate_wallets": estate_wallets(), "watched_wallets": watched_wallets()}
        supply = run(d)["parts"]["supply"]
        self.assertEqual((supply.count("<article"), supply.count('<details class="info">')), (1, 1))
        rows = re.findall(r'<span class="k">([^<]*)</span>.*?<span class="v">([^<]*)</span>', supply.split('class="gap-top fw-moves"')[1])
        self.assertEqual([k for k, _ in rows], ["Dec 19, 2026 · FTX/Alameda", "Nov 29, 2026 · 0x8dab…abab", "Jun 3, 2026 · FTX/Alameda"])
        self.assertEqual(rows[1][1], "6.06M · 100%")
        # One block that failed does not hide the other, and the gap of each is named.
        d["estate_wallets"] = {"status": "unavailable", "error_code": "X"}
        d["watched_wallets"]["missing"] = {"from_block": 1, "to_block": 2}
        supply = run(d)["parts"]["supply"]
        for part in ("Probably FTX/Alameda", "This data is unavailable in this run.", "29M\u00a0ZRO", "Some transfers from the two large wallets with an unknown owner could not be read."):
            self.assertIn(part, supply)

    def test_watched_wallet_move_needs_attention_for_three_days(self):
        def texts(**changes):
            return [i["text"] for i in run({"meta": meta(), "watched_wallets": watched_wallets(fund={"movements": [movement(**changes)]})})["attention"]]
        self.assertTrue(any(re.fullmatch(r"2\.05M\u00a0ZRO left wallet 0xa958…5858, owner unknown \(Dec 1[89], 2026, [^)]+\)\. On exchanges so far: 1\.8[45]M\u00a0ZRO\. "
                                         r"That is a possible sale, not a proven one\.", t) for t in texts()), texts())
        self.assertTrue(any(t.startswith("Test transfer of 15\u00a0ZRO from wallet 0xa958…5858") for t in texts(level="test", zro=15.0, exchange_zro=0.0)))
        self.assertFalse(any("owner unknown" in t for t in texts(last_iso_utc="2026-12-17T08:59:00Z")))
        # Both wallet blocks come from the same transfers: one line about missing blocks, not two.
        hole = {"from_block": 1, "to_block": 2}
        lines = lambda **blocks: sum("could not be read. A new move" in i["text"] for i in run({"meta": meta(), **blocks})["attention"])
        self.assertEqual((lines(estate_wallets=estate_wallets(missing=hole), watched_wallets=watched_wallets(missing=hole)), lines(watched_wallets=watched_wallets(missing=hole))), (1, 1))

    def test_new_clients_card(self):
        def card(block):
            value = run({"meta": meta(), "new_clients": block})["groups"]["sec_value"]
            return re.search(r'<article class="card wide"[^>]*data-card="clients".*?</article>', value, re.S).group(0)
        text = card(new_clients())
        for part in ("Technical trace, not an announcement of a partnership.", 'href="https://etherscan.io/token/0x49a6f6aeab68ea001beaa4815186eb22fbdccf2a"',
                     'href="https://loon.finance/cadc"', "Issuer: Loon, address checked Dec 29, 2026", "Jul 8, 2026", "Base, Polygon", "in use",
                     "LayerZero Labs, Fidelity Center for Applied Technology", "Nov 12, 2026", "0.10 CADC from Polygon", ">Oct 29, 2026</a>"):
            self.assertIn(part, text)
        self.assertNotIn("have not been read yet", text)
        # The page is public: an unverified candidate is not shown even if the tracker published it by mistake.
        hidden = card(new_clients(new_client(symbol="SECRET", issuer_verified=False), new_client(symbol="ALSO", issuer_verified="true")))
        self.assertNotIn("SECRET", hidden)
        self.assertNotIn("ALSO", hidden)
        self.assertIn("No candidate with a verified issuer yet.", hidden)
        waiting = card(new_clients(new_client(stage="strong", first_transfer=None, announcement=None, verifiers=["Canary", "0xf3ba0a3135a46f4782f587bbfffa653499371ff1"])))
        for part in ("strong trace", "none seen yet", "not known", "Canary, 0xf3ba0a…"):
            self.assertIn(part, waiting)

    def test_new_clients_weaker_trace_and_long_list(self):
        def card(*rows):
            value = run({"meta": meta(), "new_clients": new_clients(*rows)})["groups"]["sec_value"]
            return re.search(r'<article class="card wide"[^>]*data-card="clients".*?</article>', value, re.S).group(0)
        strong = card(new_client(stage="strong", weaker=True))
        self.assertIn("weaker trace", strong)
        self.assertNotIn(">strong trace<", strong)
        live = card(new_client(stage="live", weaker=True))   # in use is a fact, the trace stays weaker
        self.assertIn(">in use<", live)
        self.assertIn('<span class="sub">weaker trace</span>', live)
        for unknown in (False, None):
            self.assertNotIn(">weaker trace<", card(new_client(stage="strong", weaker=unknown)))
        rows = [new_client(symbol=f"TOK{i}") for i in range(9)]
        self.assertNotIn('<details class="more"', card(*rows[:6]))
        shown, hidden = card(*rows).split('<details class="more">', 1)
        self.assertEqual([len(re.findall(r">TOK\d<", part)) for part in (shown, hidden)], [6, 3])
        self.assertTrue(hidden.startswith("<summary>3 more</summary>"))

    def test_new_clients_say_what_is_missing(self):
        gap = "Some Ethereum blocks have not been read yet."
        self.assertIn(gap, run({"meta": meta(), "new_clients": new_clients(status="partial", missing={"since_iso_utc": "2026-12-29T19:00:00Z"})})["groups"]["sec_value"])
        off = run({"meta": meta(), "new_clients": {"status": "unavailable", "error_code": "X"}})["groups"]["sec_value"]
        self.assertIn("This data is unavailable in this run.", off)
        self.assertNotIn("No candidate", off)
        self.assertNotIn('data-card="clients"', run({"meta": meta()})["groups"]["sec_value"])  # digest older than ZRO_monitoring v2.35.0

    def test_estate_wallets_say_what_is_missing(self):
        gap = "Some transfers from the wallets probably of FTX/Alameda could not be read. A new move may be missing here."
        out = run({"meta": meta(), "estate_wallets": estate_wallets(total_zro=None, pct_circulating=None, movements=[], missing={"from_block": 1, "to_block": 2})})
        for part in ("The balance could not be read in this run.", "No move has been seen yet.", gap):
            self.assertIn(part, out["parts"]["supply"])
        self.assertNotIn(">0\u00a0ZRO<", out["parts"]["supply"])
        self.assertIn(gap, [i["text"] for i in out["attention"]])
        off = run({"meta": meta(), "estate_wallets": {"status": "unavailable", "error_code": "X"}})["parts"]["supply"]
        self.assertIn("This data is unavailable in this run.", off)
        self.assertNotIn('data-card="followed"', run({"meta": meta()})["parts"]["supply"])  # digest older than ZRO_monitoring v2.30.0

    def test_estate_move_needs_attention_for_three_days(self):
        def texts(**changes):
            return [i["text"] for i in run({"meta": meta(), "estate_wallets": estate_wallets(movements=[movement(**changes)])})["attention"]]
        # The time of day depends on the time zone of the machine, so only its place is checked.
        self.assertTrue(any(re.fullmatch(r"2\.05M\u00a0ZRO left wallets probably of FTX/Alameda \(Dec 1[89], 2026, [^)]+\)\. On exchanges so far: 1\.8[45]M\u00a0ZRO\. "
                                         r"That is a possible sale, not a proven one\.", t) for t in texts()), texts())
        self.assertTrue(any(t.startswith("Test transfer of 15\u00a0ZRO") for t in texts(level="test", zro=15.0, exchange_zro=0.0)))
        self.assertFalse(any("FTX/Alameda" in t for t in texts(last_iso_utc="2026-12-17T08:59:00Z")))

    def test_data_completeness_never_shows_an_unchecked_input_as_covered(self):
        block = input_coverage(status="partial")
        block["inputs"]["large_holders"] = {"status": "unavailable", "covered_pct": None, "untracked": None, "largest_untracked": [], "new": [], "wider_check": None}
        block["inputs"]["open_interest"] = {"status": "unavailable", "venues": [], "covered_pct": None, "market_usd": None, "venues_changed": None}
        card = run({"meta": meta(), "input_coverage": block})["groups"]["sec_coverage"]
        self.assertEqual(card.count("not checked"), 2)
        self.assertEqual(card.count('class="meter flat"'), 2)
        self.assertNotIn("Largest wallets the tracker does not follow", card)
        self.assertNotIn("follows all", card)
        failed = run({"meta": meta(), "input_coverage": {"status": "unavailable", "inputs": {}, "warnings": [{"code": "INPUT_COVERAGE_UNAVAILABLE"}]}})
        self.assertIn("The data completeness check did not run.", failed["groups"]["sec_coverage"])
        self.assertEqual([i["text"] for i in failed["attention"] if "completeness" in i["text"]], ["The data completeness check did not run."])

    def test_data_completeness_warnings_need_attention(self):
        quiet = run({"meta": meta(), "input_coverage": input_coverage(warnings=[])})["attention"]
        self.assertEqual([i for i in quiet if "wallets" in i["text"]], [])
        texts = [i["text"] for i in run(new_blocks())["attention"]]
        for text in ("New large wallets the tracker does not follow: 1, together 29M\u00a0ZRO. Details under Data completeness.",
                     "The circulating supply figure jumped by 63.9% between two runs (Dec 19, 2026): from 399.9M to 655.3M\u00a0ZRO.",
                     "Completeness was not checked in this run: Spot buying and selling.", "A manual measurement is out of date: Open interest.",
                     "2.05M\u00a0ZRO moved from BitGo 7 to 0xc1c1…c1c1, a wallet the tracker does not follow.",
                     "2.86M\u00a0ZRO moved in parts from followed wallets to wallets the tracker does not follow. Receiving wallets: 8, period: 48\u00a0h.",
                     "No open interest from OKX in the last runs, although the tracker usually has it.",
                     "Inputs that have not changed for unusually long and may be broken: ZRO/USD, Spot buying and selling."):
            self.assertIn(text, texts)

    def test_data_completeness_without_weak_spots(self):
        card = run({"meta": meta(), "input_coverage": input_coverage(constant_inputs=[], unreachable_rules=[], transfers={"status": "active", "recipients": 0})})["groups"]["sec_coverage"]
        self.assertNotIn("What currently adds no information", card)
        self.assertNotIn("Large transfers in the last", card)

    def test_foundation_supply_after_the_relock(self):
        d = {"meta": meta(), "unlock_calendar": {"status": "scheduled", "zro": 31.25e6, "date": "2027-01-20", "unscheduled_supply": [
            {"id": "foundation_locked_until_zero_mainnet", "zro": 183e6, "status": "relock_ended", "staked_zro": 100e6}]}}
        now = run(d)["parts"]["now"]
        self.assertIn("Foundation, unlocked", now)
        self.assertIn("183M\u00a0ZRO, 100M of it staked", now)
        self.assertNotIn("terms unknown", now)

    def test_tier1_exchange_rule_blockers_and_amount(self):
        rule = {"confirmed_cex_7d_zro": 1068724.0, "blocking_zro": 1068724.0, "block_from_zro": 1000000.0, "accepted_entities": []}
        flow = {"status": "active", "summary": {"windows": {"7d": {"outflow_zro": 0.0}}}}
        d = {"meta": meta(), "tier1_flow": flow, "decision_support": decision("BUY_BLOCKED", guardrails={
            "buy_blockers": ["TIER1_CONFIRMED_CEX_OUTFLOW", "TIER1_FLOW_UNAVAILABLE"], "tier1_cex_rule": rule})}
        out = run(d)
        parts = out["parts"]
        self.assertIn('title="Tier 1 outflow to exchanges and DEX in 7\u00a0days is above the limit"', parts["now"])
        self.assertIn(">Tier 1 to exchanges<", parts["now"])
        self.assertIn(">Tier 1 register<", parts["now"])
        self.assertIn("Arrived on exchanges in 7\u00a0days: 1.07M\u00a0ZRO. Buying is blocked from 1M\u00a0ZRO.", out["groups"]["grp_exchanges"])
        rule["confirmed_dex_7d_zro"] = 163500.0  # ZRO_monitoring v2.22.0
        flow["summary"]["windows"]["7d"] = {"outflow_zro": 1000.0, "by_class_zro": {"cex": 600.0, "dex": 400.0}}
        both = run(d)["groups"]["grp_exchanges"]
        self.assertIn("Arrived on exchanges and DEX in 7\u00a0days: 1.23M\u00a0ZRO. Buying is blocked from 1M\u00a0ZRO.", both)
        self.assertIn('aria-label="Exchange 60%, DEX 40%"', both)
        old = run({"meta": meta(), "tier1_flow": flow, "decision_support": decision("HOLD")})["groups"]["grp_exchanges"]
        self.assertNotIn("Buying is blocked from", old)

    def test_unavailable_signal_explains_missing_inputs(self):
        d = {"meta": meta(), "decision_support": decision("SIGNAL_UNAVAILABLE", status="partial", data_gaps=["CEX_OVERHANG_UNAVAILABLE"])}
        out = run(d)
        self.assertIn("24-hour exchange balance comparison is missing", out["parts"]["now"])
        self.assertIn(">1 input missing<", out["parts"]["status"])
        self.assertIn('title="missing: the 24-hour exchange balance comparison is missing"', out["parts"]["status"])

    def test_missing_inputs_have_names_and_no_codes(self):
        gaps = ["OI_UNAVAILABLE", "CVD_6H_UNAVAILABLE", "FUNDING_UNAVAILABLE", "ROLLING_BREADTH_UNAVAILABLE"]
        now = run({"meta": meta(), "decision_support": decision("HOLD", data_gaps=gaps)})["parts"]["now"]
        for part in (">Open interest<", ">Spot buying and selling · 6\u00a0h<", ">Funding rate<", ">Whales and exchanges<"):
            self.assertIn(part, now)
        self.assertNotIn("unavailable", now.lower())

    def test_signal_of_another_run_is_not_shown(self):
        d = {"meta": meta(), "decision_support": decision("BUY", run_id="github-actions:0")}
        out = run(d)
        self.assertIn("Unavailable", out["parts"]["now"])
        self.assertNotIn(">Buy<", out["parts"]["now"])
        self.assertIn("does not belong to this run", out["parts"]["attention"])

    def test_signal_history_and_outcomes(self):
        d = {"meta": meta(), "decision_support": decision(),
             "signal_history": {"status": "active", "window_days": 30, "counts": {"REVIEW_REQUIRED": 21, "HOLD": 40, "SELL": 0},
                                "outcomes_since_iso_utc": "2026-10-14T07:00:00Z", "outcomes": {"HOLD": {"d7": {"n": 30, "median_pct": 1.24}, "d30": {"n": 0, "median_pct": None}},
                                             "REVIEW_REQUIRED": {"d7": {"n": 0}, "d30": {"n": 0}}}}}
        out = run(d)
        now, details = out["parts"]["now"], out["parts"]["details"]
        self.assertIn("Last 30\u00a0days: 40 × hold · 21 × review", now)
        self.assertIn("Last 30\u00a0days · 61 runs", now)
        self.assertIn('style="flex:65.574 1 0"', now)
        self.assertNotIn("× reduce", now)
        self.assertIn("Price after each signal (since Oct 14, 2026)", details)
        self.assertIn("+1.2%", details)
        self.assertIn("(n\u00a030)", details)
        self.assertNotIn("since —", details)

    def test_attention_lists_only_actionable_items(self):
        calm = run({"meta": meta(), "decision_support": decision()})
        self.assertEqual(calm["attention"], [])
        self.assertEqual(calm["parts"]["attention"], "")
        d = {"meta": meta("2026-12-19T15:01:00Z"), "cross_chain_supply": {"supply_invariant_status": "discrepancy"},
             "unlock_calendar": {"status": "schedule_unavailable", "reason": "schedule_review_overdue", "review_status": "overdue"}}
        texts = [i["text"] for i in run(d)["attention"]]
        self.assertEqual(len(texts), 3)
        self.assertIn("Data is not current", texts[0])
        self.assertIn("does not reconcile", texts[1])
        self.assertIn("review overdue", texts[2])

    def test_missing_sections_render_as_missing_not_zero(self):
        out = run({"meta": meta()})
        text = html(out)
        for leak in LEAKS:
            self.assertNotIn(leak, text)
        self.assertNotIn("$0.0000", out["parts"]["now"])
        self.assertIn("not collected yet", out["parts"]["now"])
        for part in ("dates", "events"):
            self.assertEqual(out["parts"][part], "")
        self.assertNotIn("data-card=\"cex\"", text)
        self.assertNotIn("data-card=\"atlas\"", text)
        self.assertNotIn("data-card=\"balance\"", text)

    def test_exchange_card_shows_the_validated_24h_change(self):
        def card(**overhang):
            text = html(run({"meta": meta(), "cex_aggregate": {"total_zro": 118.4e6, "pct_circulating": 18.07},
                             "trajectories": {"cex_overhang": overhang}}))
            return text.split('data-card="cex"')[1].split("</article>")[0]
        # Statuses as published by zro_elapsed_cex_v1.py in ZRO_monitoring: "active" or "unavailable".
        shown = card(delta_vs_24h_status="active", delta_vs_24h_pp=0.05008, measurement_24h={"inventory_delta_zro": 328080.44})
        self.assertIn("+328K · +0.050", shown)
        self.assertNotIn("not yet", shown)
        self.assertIn("+0.050", card(delta_vs_24h_status="active", delta_vs_24h_pp=0.05008))
        for missing in ({"delta_vs_24h_status": "unavailable", "delta_vs_24h_pp": None}, {"delta_vs_24h_status": "active"}, {}):
            self.assertIn("not yet", card(**missing))

    def test_exchanges_stand_in_one_card(self):
        d = {"meta": meta(), "cex_aggregate": {"total_zro": 118.4e6, "pct_circulating": 18.07, "tracked_hot_wallets": 180}, "other_chains": other_chains(), **holder_blocks()}
        card = cards(run(d)["groups"]["grp_exchanges"])["cex"]
        self.assertEqual(re.findall(r'data-part="(\w+)"', card), ["stock", "changes", "chains"])
        self.assertIn('<div class="big">135.2M\u00a0ZRO</div><p class="sub">in known exchange wallets on 3 chains</p>', card)   # 118.4M + 16.8M
        self.assertEqual(card.count('<details class="info">'), 1)
        d["other_chains"] = {"status": "unavailable", "chains": []}
        card = cards(run(d)["groups"]["grp_exchanges"])["cex"]
        self.assertNotIn("in known exchange wallets", card)   # no sum when a part is missing
        self.assertIn("118.4M\u00a0ZRO", card)
        self.assertRegex(card, r'data-part="chains"><div class="cap">Exchange ZRO on other chains</div><p class="muted">not checked</p>')

    def test_stake_unlock_names_the_amount_on_zero(self):
        items = [{"date": "2027-03-31", "date_precision": "day", "title": "Zero upgrade"}, {"date": "2027-03-31", "date_precision": "after", "title": "Vote"}, {"date": "2027-06-20", "date_precision": "day", "title": "Last tranche"}]
        d = {"meta": meta(), "key_dates": {"items": items}, "cross_chain_supply": {"chains": {"zero_native": {"total_supply_zro": 230529458.19}}},
             "unlock_calendar": {"status": "scheduled", "unscheduled_supply": [{"id": "zero_genesis_staking_release", "zro": None, "release_at_iso_utc": "2027-03-31T00:00:00Z"}]}}
        dates = run(d)["parts"]["dates"]
        self.assertEqual(dates.count("On Zero now: 230.5M\u00a0ZRO, staked and unstaked together"), 2)   # timeline and the list for phones
        d["cross_chain_supply"]["chains"]["zero_native"] = {"status": "error", "total_supply_zro": None}
        self.assertNotIn("On Zero now", run(d)["parts"]["dates"])

    def test_unlock_tile(self):
        d = {"meta": meta(), "price": {"circulating_supply": 655.09e6},
             "unlock_calendar": {"status": "scheduled", "date": "2027-01-20", "unlock_at_iso_utc": "2027-01-20T02:31:00Z", "days_to": 31, "hours_to": 737.5,
                                 "occurred": False, "zro": 23.63e6, "zro_low": 23.28e6, "zro_high": 25.71e6, "remaining_scheduled_events": 6,
                                 "schedule_last_event_iso_utc": "2027-06-20T02:31:00Z", "schedule_last_reviewed_iso_utc": "2026-12-19T10:00:00Z",
                                 "unscheduled_supply": [{"id": "foundation_locked_until_zero_mainnet", "zro": 183e6},
                                                        {"id": "zero_genesis_staking_release", "zro": None, "release_at_iso_utc": "2027-03-31T00:00:00Z"}]}}
        now = run(d)["parts"]["now"]
        self.assertIn("Next unlock", now)
        self.assertIn("23.63M\u00a0ZRO", now)
        self.assertIn('aria-label="3.6% of circulating supply"', now)
        self.assertIn("Sources differ: 23.28M to 25.71M\u00a0ZRO", now)
        self.assertIn("Monthly tranches until Jun 20, 2027 (6 incl. this one)", now)
        self.assertEqual(re.findall(r'<div class="tranches"[^>]*>(.*?)</div>', now)[0].count("<span"), 6)
        self.assertIn('<span class="next"><i></i>Jan</span>', now)
        self.assertIn("Mar 31, 2027", now)
        self.assertIn("183M\u00a0ZRO, terms unknown", now)
        dates = out_dates = run(d)["parts"]["dates"]
        self.assertIn("Monthly until Jun 20, 2027", out_dates)
        self.assertEqual(dates.count('class="tl-tick"'), 6)

    def test_unlock_tile_shows_what_is_left_and_who_receives_it(self):
        d = {"meta": meta(), "price": {"circulating_supply": 655.09e6},
             "unlock_calendar": {"status": "scheduled", "date": "2027-01-20", "unlock_at_iso_utc": "2027-01-20T02:31:00Z", "days_to": 31, "hours_to": 737.5, "occurred": False, "zro": 31.25e6,
                                 "remaining_scheduled_events": 6, "remaining_scheduled_zro": 187.5e6, "schedule_last_event_iso_utc": "2027-06-20T02:31:00Z",
                                 "components": [{"category": "strategic_partners", "zro": 13.4e6}, {"category": "core_contributors", "zro": 10.6e6}, {"category": "layerzero_foundation", "zro": 7.2e6}, {"category": "new", "zro": 1}]}}
        now = run(d)["parts"]["now"]
        self.assertIn("187.5M\u00a0ZRO · 28.6% of circulating", now)
        for part in ("Strategic partners 13.4M", "Core contributors 10.6M", "Foundation 7.2M"):
            self.assertIn(part, now)
        del d["unlock_calendar"]["components"], d["unlock_calendar"]["remaining_scheduled_zro"]
        now = run(d)["parts"]["now"]
        self.assertNotIn("Still to be unlocked", now)
        self.assertNotIn("Who gets each", now)

    def test_parts_and_course_of_the_sell_risk(self):
        card = cards(run({"meta": meta(), **holder_blocks()})["groups"]["grp_signal"])["risk"]
        order = [card.index(name) for name in ("Price fall", "Whales and exchanges", "Spot selling", "New supply", "Tier 1 outflows", "Leverage")]
        self.assertEqual(order, sorted(order))   # by points, largest first
        for part in ("15–20 <span", "/ 20</span>", "11.6 <span", "A range means that", "Course of the sell risk over 30 days",
                     'aria-label="Sell risk over 30 days: lowest 12, highest 77, now 61.6–76.6"', "from 60 the signal says reduce"):
            self.assertIn(part, card)
        exact = holder_blocks()
        exact["sell_risk"].update(history=[], parts=[{"id": "price", "low": 5, "high": 5, "max": 30}, {"id": "later", "low": 1, "high": 1, "max": 1}])
        card = cards(run({"meta": meta(), **exact})["groups"]["grp_signal"])["risk"]
        for part in ("A range means that", "Course of", "undefined", "later"):
            self.assertNotIn(part, card)

    def test_who_holds_and_who_moves_zro(self):
        shown = cards(run({"meta": meta(), **holder_blocks()})["parts"]["details"])
        for key, texts in {
                "cex": ("Exchange balances · 24 h change", "Upbit", "+710K", "Binance", "−480K", "Other exchanges", "not that it was sold"),
                "wallet-moves": ("<b>Wintermute 4</b>", "to exchanges", "<b>Owner unknown</b>", "direction unknown", "<b>Coinbase Prime clients</b>", "from exchanges", "<b>GSR Markets (0xe92)</b>",
                                 "several directions", "<b>Probably FTX/Alameda estate</b>"),
                "holders": ("Strategic partners", "157.9M", "22%", "Probably FTX/Alameda", "Identified wallets: 140.", "so growth does not prove buying", "14 known wallets receive 7.84M\u00a0ZRO a month.",
                            "Have not sent on the latest monthly share: 7 (together 3.08M\u00a0ZRO).", ">7/14<")}.items():
            for part in texts:
                self.assertIn(part, shown[key], key)
        self.assertNotIn("nansen", "".join(shown.values()))
        self.assertLess(shown["holders"].index("Market makers, custody, unclear"), shown["holders"].index("Everyone else"))
        quiet = holder_blocks()
        quiet["wallet_moves_24h"]["wallets"] = []
        self.assertIn("No wallet moved 25,000 ZRO or more.", cards(run({"meta": meta(), **quiet})["groups"]["grp_holders"])["wallet-moves"])

    def test_blocks_without_data_say_so_and_never_show_zero(self):
        names = {"risk", "cex", "wallet-moves", "holders"}
        parts = run({"meta": meta(), **{key: {**block, "status": "unavailable"} for key, block in holder_blocks().items()}})["parts"]
        shown = cards(parts["details"])
        for name in names:
            self.assertIn('<p class="muted">not checked</p>', shown[name], name)
            self.assertNotIn("ZRO</", shown[name].split("</header>")[1], name)
        parts = run({"meta": meta()})["parts"]   # a digest from before these blocks
        self.assertEqual(names & set(cards(html({"parts": parts}))), set())
        only = holder_blocks()
        only["vesting_recipients"] = {"status": "unavailable"}
        self.assertNotIn("Recipients of monthly unlocks<", cards(run({"meta": meta(), **only})["groups"]["grp_holders"])["holders"])

    def test_who_pays_for_messages_and_usage_against_the_average(self):
        fees = lambda **extra: {"status": "active", "chains": ["ethereum", "base"], "windows": {"7d": {"known_usd": 90e3, "complete": True, "chain_slots": 14, "expected_chain_slots": 14, "top": [
            {"app": "stargate", "known_usd": 45e3, "fee_pct": 50.0}, {"app": "etherfi", "known_usd": 9e3, "fee_pct": 10.0}], **extra}}}
        card = cards(run({"meta": meta(), "lz_application_fees": fees()})["groups"]["sec_value"])["payers"]
        for part in ("$90K", "fees in total · chains: 2", "Stargate", "50%", "ether.fi", "Others", "40%"):
            self.assertIn(part, card)
        self.assertNotIn("incomplete", card)
        self.assertNotIn("≥", card)
        card = cards(run({"meta": meta(), "lz_application_fees": fees(complete=False, chain_slots=11)})["groups"]["sec_value"])["payers"]
        self.assertIn("incomplete", card)
        self.assertIn("≥\u00a0$90K", card)
        self.assertIn("Loaded 11 of 14 parts of the period. The total is therefore a lower bound and the shares are approximate.", card)
        self.assertNotIn("payers", cards(run({"meta": meta()})["groups"]["sec_value"]))

    def test_tier1_outflows_by_destination(self):
        d = {"meta": meta(), "tier1_flow": {"status": "active", "summary": {"windows": {
            "7d": {"outflow_zro": 1000.0, "items": 3, "by_class_zro": {"cex": 100.0, "tier1_internal": 300.0, "bridge_out": 0.0, "custody": 0.0, "unresolved": 600.0}},
            "30d": {"outflow_zro": 5000.0, "items": 9, "by_class_zro": {}}}}}}
        supply = run(d)["groups"]["grp_exchanges"]
        self.assertIn("Exchange", supply)
        self.assertIn("600 · 60%", supply)
        self.assertIn('role="img" aria-label="Exchange 10%, Internal transfers 30%, Unknown 60%"', supply)
        self.assertNotIn("Bridge to another chain", supply)
        self.assertIn("“Unknown” is not a sale", supply)
        self.assertIn("Last 30\u00a0days: 5K\u00a0ZRO in 9 transfers.", supply)
        down = run({"meta": meta(), "tier1_flow": {"status": "error", "error_code": "TIER1_FLOW_LEDGER_UNAVAILABLE"}})["groups"]["grp_exchanges"]
        self.assertIn("unavailable in this run (tier1 flow ledger unavailable)", down)

    def test_balance_changes_on_zero(self):
        d = new_blocks()
        details = run(d)["parts"]["details"]
        self.assertIn("<li><span>Tier 1, other wallets · 0xabab…abab</span><span>−1.5K\u00a0ZRO</span></li>", details)
        self.assertIn("Tracked since Dec 19", details)
        self.assertIn("Receivers of confirmed bridge transfers", details)
        week = d["zero_native_balances"]["movements"]["windows"]["7d"]
        week.update(window_covered=True, movements=0, largest=[])
        details = run(d)["parts"]["details"]
        self.assertIn("No change of 1 ZRO or more.", details)
        self.assertNotIn("Tracked since", details)
        del d["zero_native_balances"]["movements"]  # digest older than ZRO_monitoring v2.21.0
        self.assertNotIn("Balance changes on Zero", run(d)["parts"]["details"])

    def test_new_tracker_blocks_render_when_published(self):
        d = new_blocks()
        out = run(d)
        now, supply, value = out["parts"]["now"], out["groups"]["grp_exchanges"], out["groups"]["sec_value"]
        self.assertIn("+4.2%", now)
        self.assertIn("−12.5%", now)
        self.assertIn(">+1.2M<", supply)
        self.assertIn('<span class="muted">collecting</span>', supply)
        balance = out["parts"]["balance"]
        self.assertIn("$73.7M", value)
        self.assertIn("≤\u00a016K–36K\u00a0ZRO", value)
        self.assertIn("$2.46M", value)  # 30-day volume per day
        self.assertIn("December 2026 · estimate", balance)
        self.assertEqual(balance.count('<details class="info">'), 1)
        self.assertIn("Interop Zone fee burn: no data source yet", balance)
        self.assertIn("offset about 0.7% of new supply", balance)
        self.assertIn("≈\u00a0+23.47M", balance)
        self.assertIn("23.63M</span>", balance)  # added, not an estimate
        self.assertIn("After Mar 31, 2027", out["parts"]["dates"])
        self.assertIn('href="https://thedefiant.io/x"', out["parts"]["dates"])
        self.assertIn('class="tl-band"', out["parts"]["dates"])
        self.assertIn("Competition", out["parts"]["events"])
        self.assertIn('<i class="dot bad" aria-hidden="true"></i><span class="sr">negative, high: </span>', out["parts"]["events"])
        self.assertIn('<span class="tag hi" aria-hidden="true">high</span>', out["parts"]["events"])

    def test_app_fees_say_when_a_source_fails(self):
        # Audit 2026-12-21 (P4): BSC failed in every run, so the 24 h window can never complete.
        def fees(errors):
            return {"meta": meta(), "lz_network": {"messages": {"d30": 1.2e6}},
                    "lz_application_fees": {"status": "partial", "errors": errors,
                                            "windows": {"24h": {"complete": False, "known_usd": 1234.0}}}}
        page = html(run(fees({"bsc": "ValueError: http_403", "base": "pending_at_cutoff"})))
        self.assertIn('<span class="muted">incomplete, source failing: BNB Smart Chain</span>', page)
        self.assertNotIn("Base", page.split("source failing", 1)[1].split("</span>", 1)[0])
        self.assertIn('<span class="muted">being collected, windows incomplete</span>',
                      html(run(fees({"base": "pending_at_cutoff"}))))
        self.assertIn("&lt;b&gt;", html(run(fees({"<b>": "ValueError"}))))

    def test_app_fees_name_the_excluded_chain_next_to_the_total(self):
        # Owner's decision 2026-12-21 (audit P4): the tracker reads six chains and names BSC as excluded.
        d = {"meta": meta(), "lz_network": {"messages": {"d30": 1.2e6}},
             "lz_application_fees": {"status": "ok", "errors": {}, "excluded_chains": {"bsc": "no_keyless_log_history"},
                                     "windows": {"24h": {"complete": True, "known_usd": 1234.0}}}}
        page = html(run(d))
        self.assertIn('<span class="muted">without BNB Smart Chain</span>', page)
        self.assertNotIn("being collected", page)
        del d["lz_application_fees"]["excluded_chains"]
        self.assertNotIn('<span class="muted">without', html(run(d)))

    def test_the_page_opens_with_what_says_most_about_the_price(self):
        # Owner's decision of 2026-12-30 after the audit of the cards: the others are kept in closed groups. The cards of followed wallets
        # and those of exchanges were merged the same day.
        published = json.loads((ROOT / "digest.json").read_text(encoding="utf-8"))
        out = run({**new_blocks(), **published})
        parts = out["parts"]
        self.assertEqual(re.findall(r'data-tile="([\w-]+)"', parts["now"]), ["decision", "price", "unlock"])
        self.assertEqual({name: list(cards(parts[name])) for name in ("now", "market", "supply")}, {"now": [], "market": ["context"], "supply": ["followed"]})
        self.assertEqual({name: list(cards(text)) for name, text in out["groups"].items()}, {
            "grp_signal": ["risk", "forecast", "vote"], "grp_exchanges": ["cex", "tier1", "sellers"], "grp_holders": ["whales", "wallet-moves", "holders"],
            "grp_trading": ["wider-flow", "wider-oi", "depth", "regime"], "sec_value": ["lz", "payers", "atlas", "zero", "clients"], "sec_coverage": ["coverage"]})
        self.assertNotIn('<details class="grp" open', parts["details"])
        for name, text in out["groups"].items():   # a closed group names every card inside
            for title in re.findall(r"<h3>(.*?)</h3>", text):
                self.assertIn(title, text.split("</summary>", 1)[0], name)
        order = [INDEX.index('id="' + name + '"') for name in ("attention", "now", "market", "balance", "supply", "dates", "events", "details")]
        self.assertEqual(order, sorted(order))
        self.assertEqual(run({"meta": meta()})["groups"]["sec_coverage"], "")   # no empty groups

    def test_price_chart_against_bitcoin(self):
        forecast = price_forecast()
        forecast["series"]["actual"]["btc_close"] = [80000.0, 81000.0, 80500.0, 79000.0, 78000.0, 76000.0]
        d = {"meta": meta(), "price": {"zro_usd": 0.6}, "price_forecast": forecast, "market_context": market_context(btc_usd=72000.0), "estate_wallets": estate_wallets(),
             "unlock_calendar": {"status": "scheduled", "date": "2027-01-17", "zro": 31.25e6}}
        tile = lambda: re.search(r'data-tile="price".*?</article>', run(d)["parts"]["now"], re.S).group(0)
        text = tile()
        # Daily closes and, as the last point, the price of the run on a day that has not closed yet.
        self.assertIn('aria-label="Daily price of ZRO from Dec 14, 2026 to Dec 20, 2026: $0.7100 to $0.6000 (−15%). BTC over the same time: −10%."', text)
        zro, btc = (re.search(r'class="' + name + r'" d="([^"]*)"', text).group(1) for name in ("fc-r", "fc-l"))
        self.assertEqual((zro.count("M"), btc.count("M")), (2, 1))   # a day without a price leaves a gap
        self.assertEqual(zro.split("L")[0], btc.split("L")[0])       # both lines start at the same point
        self.assertIn("<title>Dec 16, 2026: BTC $80.5K</title>", text)
        self.assertIn("<title>Dec 17, 2026: ZRO $0.6900 · BTC $79K · monthly unlock</title>", text)
        self.assertEqual((text.count('class="pr-u"'), text.count('class="pr-dot"')), (1, 1))
        self.assertRegex(text, r'class="pr-dot" title="Dec 19, 2026: 1\.8[45]M\u00a0ZRO reached exchanges"')
        self.assertIn("BTC −10%, drawn from the same start", text)
        self.assertRegex(text, r"80\u00a0% range for Dec 26, test forecast.*?\$0\.5500 – \$0\.7500")
        for missing in (None, []):   # BTC could not be read, or a digest before ZRO_monitoring v2.39.0
            forecast["series"]["actual"]["btc_close"] = missing
            text = tile()
            self.assertIn("BTC over the same time: —.", text)
            self.assertNotIn('class="fc-l"', text)
            self.assertNotIn("drawn from the same start", text)
            self.assertIn('class="fc-r"', text)
        forecast["status"] = "stale"   # an old range is not shown as the current one
        self.assertNotIn("range for", tile())
        for gone in ({"status": "unavailable"}, {"series": {"actual": {"first_day": "2026-12-14", "close": [None, None, 0.7]}}}):
            d["price_forecast"] = gone
            text = tile()
            self.assertIn("The daily prices could not be read in this run.", text)
            self.assertNotIn("<svg viewBox", text)

    def test_own_wallets_of_exchanges_are_no_alert(self):
        d = {"meta": meta(), "cex_aggregate": {"total_zro": 1e8, "freshness": {"wallets": [{"address": "0x" + "AB" * 20}]}},
             "alerts_detail": [{"severity": "CRITICAL", "label": "Hot wallet", "address": "0x" + "ab" * 20, "direction": "OUT", "zro": 5e6},
                               {"severity": "HIGH", "label": "Large wallet", "address": "0x" + "cd" * 20, "direction": "IN", "zro": 1e5}]}
        text = run(d)["parts"]["details"].split('class="drow"', 1)[1]
        self.assertLess(text.index("Large wallet"), text.index("Hot wallet"))
        self.assertIn("<td>alert · high</td>", text)
        self.assertNotIn("critical", text)
        self.assertIn("<td>exchange wallet</td>", text)
        self.assertIn('<td class="num ">−5M\u00a0ZRO</td>', text)
        self.assertIn("so these rows carry no alert", text)
        d["alerts_detail"] = d["alerts_detail"][1:]
        self.assertNotIn("carry no alert", run(d)["parts"]["details"])

    def test_market_card_shows_hit_rate_not_confidence(self):
        d = {"meta": meta(), "market_interpretation": {"price_regime": {"status": "active", "regime": "SPOT_ACCUMULATION", "confidence_pct": 82}},
             "market_regime_evaluation": {"aggregates": {"by_horizon": {"6h": {"continuation_count": 146, "reversal_count": 132, "flat_count": 31, "eligible_outcomes": 309, "continuation_rate_pct": 47.2, "median_observed_elapsed_hours": 8.0},
                                                                         "24h": {"continuation_count": 105, "reversal_count": 129, "flat_count": 34, "eligible_outcomes": 268, "continuation_rate_pct": 39.2}}}},
             "price_intelligence": {"derivatives_composite": {"status": "active", "oi_change_24h_pct": 25.0, "open_interest_usd_total": 11.2e6}}}
        market = run(d)["groups"]["grp_trading"]
        self.assertIn("Spot accumulation", market)
        # The price was read after 8 hours, not 6, and the 31 cases without a clear move are not misses: 146 of 278.
        self.assertIn('aria-label="≈\u00a08\u00a0h: continued in 53% of 278 cases"', market)
        self.assertNotIn("309", market)
        # A digest that does not say when the price was read (before ZRO_monitoring v2.39.0) gets no ring.
        self.assertEqual(market.count('class="rh"'), 1)
        self.assertIn('class="ring-tick"', market)
        self.assertNotIn("82%", market)
        self.assertNotIn("confidence", market.lower())
        self.assertIn('class="mid warn"', market)
        self.assertIn('class="g-dot warn" style="left:100.0%"', market)

    def test_untrusted_strings_are_escaped(self):
        hostile = '<img src=x onerror=alert(1)>'
        coverage = input_coverage()
        coverage["inputs"]["large_holders"]["largest_untracked"] = [{"address": hostile, "zro": 1e6}, {"address": NEW_HOLDER, "zro": 1e6, "received_from": {"address": hostile, "label": hostile}}]
        coverage["inputs"]["spot_cvd"].update(venue=hostile, symbol=hostile)
        coverage["inputs"]["open_interest"].update(venues=[hostile])
        coverage.update(constant_inputs=[{"input": hostile, "runs": 70}], unreachable_rules=[hostile])
        coverage["warnings"] = [{"code": "INPUT_CHECK_UNAVAILABLE", "input": hostile}, {"code": "SOURCE_MISSING", "source": hostile}, {"code": "CONSTANT_INPUT", "input": hostile},
                                {"code": "LARGE_TRANSFER_TO_UNTRACKED", "address": hostile, "zro": 2e6, "received_from": {"address": hostile, "label": hostile}}]
        estate = estate_wallets(movements=[movement(tx=hostile, via=[hostile], exchanges=[{"name": hostile, "zro": 1e6}])])
        client = new_client(symbol=hostile, name=hostile, token=hostile, verifiers=[hostile], networks=[hostile], issuer={"issuer": hostile, "url": "javascript:alert(1)", "checked_date": hostile},
                            first_transfer={"iso_utc": "2026-11-12T15:50:39Z", "amount": 1, "direction": "in", "network": hostile}, announcement={"announced": True, "date": hostile, "source": "javascript:alert(1)"})
        watched = watched_wallets(fund={"wallets": [{"address": hostile, "zro": 1.0}], "movements": [movement(tx=hostile, via=[hostile], exchanges=[{"name": hostile, "zro": 1e6}])]})
        d = {"meta": meta(), "estate_wallets": estate, "watched_wallets": watched, "new_clients": new_clients(client), "input_coverage": coverage, "tier1_integrity": {"breached": [{"entity": hostile, "drift_pct": -10, "stable_count": 2}], "captured_at": "2026-06-29 09:20:22"},
             "alerts_detail": [{"severity": "LOW", "label": hostile, "direction": "IN", "zro": 5}],
             "key_dates": {"items": [{"date": "2027-01-01", "title": hostile, "source": hostile, "source_url": "javascript:alert(1)"}]},
             "intelligence_events": {"items": [{"event_date": "2026-12-18", "title": hostile, "types": [hostile], "primary_source": "javascript:alert(1)"}]},
             "zro_monthly_balance": {"status": "active", "month": "2026-12", "items": [{"id": hostile, "label": hostile, "basis": hostile, "zro": 1}]}}
        text = html(run(d))
        self.assertNotIn("<img", text)
        self.assertIn("&lt;img", text)
        self.assertNotIn('href="javascript:', text)


@unittest.skipIf(NODE is None, "node is not installed")
class TranslationTests(unittest.TestCase):
    """Every listed language has a complete file; every page renders in every language."""

    @classmethod
    def setUpClass(cls):
        english = run({"meta": meta()})
        cls.keys = english["stringKeys"]
        cls.english = english["staticText"]
        cls.files = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted(I18N.glob("*.json"))}
        published = json.loads((ROOT / "digest.json").read_text(encoding="utf-8"))
        rich = dict(published)
        rich.update(new_blocks())
        job = {"digests": [published, rich], "now": NOW}
        result = subprocess.run([NODE, "-e", I18N_RUNNER, str(ROOT)], input=json.dumps(job), text=True, capture_output=True, check=False)
        if result.returncode != 0:
            raise AssertionError(result.stderr)
        cls.rendered = json.loads(result.stdout)

    def test_files_match_the_language_list(self):
        self.assertEqual(sorted(self.files), sorted(LANGUAGE_ORDER[1:]))

    def test_every_file_has_every_key_and_the_same_placeholders(self):
        source = json.loads(subprocess.run(
            [NODE, "-e", "process.stdout.write(JSON.stringify(require(process.argv[1] + '/dashboard-v5.js').STRINGS))", str(ROOT)],
            text=True, capture_output=True, check=True).stdout)
        self.assertEqual(sorted(source), sorted(self.keys))
        for code, table in self.files.items():
            with self.subTest(code=code):
                self.assertEqual(set(table), set(source))
            for key, english in source.items():
                with self.subTest(code=code, key=key):
                    self.assertIsInstance(table.get(key), str)
                    self.assertTrue(table[key].strip())
                    self.assertEqual(set(PLACEHOLDER.findall(table[key])), set(PLACEHOLDER.findall(english)))

    def test_every_language_renders_without_leaks(self):
        for code in LANGUAGE_ORDER:
            # Fixed sentences are removed first: German "null" means zero and is not a leak.
            fixed = sorted((v for v in self.files.get(code, {}).values() if not PLACEHOLDER.search(v)), key=len, reverse=True)
            for n, parts in enumerate(self.rendered[code]["digests"]):
                text = re.sub(r"<[^>]+>", " ", "".join(parts.values()))
                for sentence in fixed:
                    text = text.replace(sentence, " ")
                with self.subTest(code=code, digest=n):
                    for leak in LEAKS:
                        self.assertNotIn(leak, text)
                    self.assertNotRegex(text, PLACEHOLDER)

    def test_no_english_interface_text_in_other_languages(self):
        # English sentences of the interface must not show up in a translated page. Tracker data
        # (event and key-date titles, wallet labels) stays in English by design and is not checked.
        candidates = [v for k, v in self.english.items() if " " in v and len(v) >= 14 and not PLACEHOLDER.search(v) and not k.endswith("_i_src")]
        for code in LANGUAGE_ORDER[1:]:
            text = re.sub(r"<[^>]+>", " ", "".join(self.rendered[code]["digests"][1].values()))
            translated = set(self.files[code].values())
            with self.subTest(code=code):
                leaked = [v for v in candidates if v in text and v not in translated]
                self.assertEqual(leaked, [])

    def test_numbers_follow_the_language(self):
        now = {code: self.rendered[code]["digests"][1]["now"] for code in LANGUAGE_ORDER}
        self.assertIn("+4.2%", now["en"])
        self.assertRegex(now["de"], r"\+4,2\s%")
        self.assertRegex(now["fr"], r"\+4,2\s%")
        self.assertRegex(now["sk"], r"\+4,2\s%")
        self.assertIn("%4,2", now["tr"])

    def test_page_text_switches_with_the_language(self):
        for code in LANGUAGE_ORDER[1:]:
            with self.subTest(code=code):
                self.assertEqual(self.rendered[code]["staticText"]["sec_now"], self.files[code]["sec_now"])
                self.assertNotEqual(self.rendered[code]["staticText"]["sec_supply"], self.english["sec_supply"])


class PageTests(unittest.TestCase):
    def test_english_and_dark_are_the_defaults(self):
        self.assertIn('<html lang="en" data-theme="dark">', INDEX)
        self.assertIn('return value === "light" ? "light" : "dark";', APP)
        self.assertIn('var lang = enabled.indexOf(asked) >= 0 ? asked : "en";', APP)
        self.assertNotIn("prefers-color-scheme", INDEX + APP)
        self.assertNotIn("navigator.language", APP)

    def test_theme_toggle_is_persisted_and_accessible(self):
        self.assertIn('data-theme-choice="dark" aria-pressed="true"', INDEX)
        self.assertIn('data-theme-choice="light" aria-pressed="false"', INDEX)
        self.assertIn('"zro-ui-theme"', APP)
        self.assertIn('[data-theme="light"]{', INDEX)

    def test_single_digest_fetch_and_scripts(self):
        self.assertEqual((INDEX + APP + SCRIPT).count('fetch("./digest.json"'), 1)
        for src in ("./app.js", "./decision-support.js", "./dashboard-v5.js"):
            self.assertIn('<script src="' + src + '"></script>', INDEX)
        self.assertNotIn("<script>", INDEX, "inline scripts would need script-src 'unsafe-inline'")
        self.assertIn("script-src 'self'", INDEX)
        self.assertNotIn("legacy.html", INDEX)
        self.assertFalse((ROOT / "legacy.html").exists())

    def test_static_headings_have_keys(self):
        for key in ("sec_now", "sec_market", "sec_balance", "sec_supply", "sec_dates", "sec_events", "sec_details", "foot_data", "foot_raw"):
            self.assertIn('data-i18n="' + key + '"', INDEX)

    def test_official_layerzero_favicon_is_local_and_safe(self):
        favicon = FAVICON_PATH.read_text(encoding="utf-8")
        self.assertIn('<link rel="icon" type="image/svg+xml" href="./layerzero_favicon_v1.svg">', INDEX)
        self.assertIn('<title id="title">LayerZero</title>', favicon)
        self.assertNotIn("<script", favicon.lower())
        self.assertNotIn("javascript:", favicon.lower())
        self.assertNotIn("href=", favicon.lower())

    @unittest.skipIf(NODE is None, "node is not installed")
    def test_javascript_syntax(self):
        for name in ("app.js", "dashboard-v5.js", "decision-support.js"):
            r = subprocess.run([NODE, "--check", str(ROOT / name)], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, name + ": " + r.stderr)

    def test_script_states_presentation_only_and_constants(self):
        # No run interval is hard-coded in the page: it comes from schedule.json.
        self.assertNotIn("EXPECTED_RUN_INTERVAL_H", SCRIPT)
        self.assertIn('fetch("./schedule.json", { cache: "no-store" })', APP)
        self.assertIn("const SCHEDULE_TOLERANCE_H = 1;", SCRIPT)
        self.assertIn("presentation only", SCRIPT)
        self.assertIn("const BUY_THRESHOLD = 60;", SCRIPT)
        self.assertIn("const SELL_THRESHOLD = 60;", SCRIPT)


if __name__ == "__main__":
    unittest.main()
