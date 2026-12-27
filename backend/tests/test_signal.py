"""Сигнал: контракт, все 40 область-годов, независимый пересчёт чисел напрямую из parquet."""

import math
from functools import lru_cache

import numpy as np
import pandas as pd
import pytest

from app.services.signal import decide_verdict
from app.services.signal_data import POINTS_KZ

from . import shapes
from .conftest import PHASE12, REGIONS, YEARS

WINDOW = (53, 61, 62, 63, 71, 72, 73)
CASES = [(r, y) for r in REGIONS for y in YEARS]
REGION_OF = pd.read_csv(POINTS_KZ, index_col="point_id")["region_id"]
POINTS = REGION_OF.value_counts()


def test_forty_region_years():
    assert len(CASES) == 40


@pytest.fixture(scope="module")
def all_signals(get_json):
    out = {}
    for region, year in CASES:
        status, body = get_json(f"/api/signal?region={region}&year={year}")
        assert status == 200, (region, year, body)
        out[(region, year)] = body
    return out


def test_all_region_years_valid(all_signals):
    for (region, year), body in all_signals.items():
        shapes.signal(body)
        assert body["region"] == region and body["year"] == year
        assert body["rule"] == {"threshold": -1.0, "dekads": 2, "window": [f"{year}-05-21", f"{year}-07-31"]}
        assert body["points_total"] == len(body["points"]) == POINTS[region]
        ids = [p["id"] for p in body["points"]]
        assert len(set(ids)) == POINTS[region] and set(ids) == set(REGION_OF[REGION_OF == region].index)
        assert [r["period"] for r in body["smai"]] == list(WINDOW)
        for row in body["smai"]:
            assert row["end"].startswith(str(year)) and 0 <= row["n_points"] <= POINTS[region]
            if row["n_points"]:
                assert row["p25"] <= row["median"] <= row["p75"]
            else:
                assert row["median"] is None
        for row in body["ndvi"]:
            assert f"{year}-05-21" <= row["start"] and row["end"] <= f"{year}-07-31"
            if row["n_points"]:
                assert row["p25_z"] <= row["median_z"] <= row["p75_z"]
        assert body["ndvi"], (region, year)


def test_all_region_years_internally_consistent(all_signals):
    for key, body in all_signals.items():
        alarm, total = body["alarm"], body["points_total"]
        smai_n = sum(p["smai_alarm"] is not None for p in body["points"])
        ndvi_n = sum(p["ndvi_alarm"] is not None for p in body["points"])
        assert alarm["smai_share"] == pytest.approx(smai_n / total, abs=1e-3)
        assert alarm["ndvi_share"] == pytest.approx(ndvi_n / total, abs=1e-3)
        assert (alarm["smai_date"] is not None) == (alarm["smai_share"] >= 0.5), key
        assert (alarm["ndvi_date"] is not None) == (alarm["ndvi_share"] >= 0.5), key
        if alarm["smai_date"]:
            dates = sorted(p["smai_alarm"] for p in body["points"] if p["smai_alarm"])
            assert alarm["smai_date"] == dates[math.ceil(0.5 * total) - 1]
        defined = [p["event"] for p in body["points"] if p["event"] is not None]
        if defined:
            assert body["outcome"]["event_share"] == pytest.approx(sum(defined) / len(defined), abs=1e-3)
            assert body["outcome"]["event"] == (sum(defined) >= math.ceil(len(defined) / 2))
        for p in body["points"]:
            for field in ("smai_alarm", "ndvi_alarm"):
                if p[field]:
                    assert f"{key[1]}-05-21" <= p[field] <= f"{key[1]}-07-31"
        met = (alarm["smai_share"] >= 0.5) + bool(body["precip"]["below_p20"])
        assert body["verdict"] == {2: "warning", 1: "watch", 0: "calm"}[met], key


def test_verdict_is_not_constant(all_signals):
    assert {b["verdict"] for b in all_signals.values()} == {"warning", "watch", "calm"}


@pytest.mark.parametrize("share,below,expected", [
    (0.5, True, "warning"), (0.9, True, "warning"), (1.0, True, "warning"),
    (0.5, False, "watch"), (0.0, True, "watch"), (0.49, True, "watch"),
    (0.499, False, "calm"), (0.0, False, "calm"),
    (0.5, None, "watch"), (0.2, None, "calm"),
])
def test_verdict_truth_table(share, below, expected):
    assert decide_verdict(share, below) == expected


# --- независимый пересчёт из parquet ------------------------------------------
@lru_cache(maxsize=1)
def _frames():
    smap = pd.read_parquet(PHASE12 / "smap_daily.parquet")
    power = pd.read_parquet(PHASE12 / "power_precip.parquet")
    return smap, power


def _dekad(date):
    return date.dt.month * 10 + np.minimum((date.dt.day - 1) // 10 + 1, 3)


def _smai_by_point(region, year):
    smap, _ = _frames()
    data = smap[smap["point_id"].map(REGION_OF) == region].dropna()
    data = data.assign(y=data["date"].dt.year, p=_dekad(data["date"]))
    per = data.groupby(["point_id", "y", "p"])["soil_moisture"].mean().reset_index()
    result = {}
    for pid, grp in per.groupby("point_id"):
        base = grp[(grp["y"] != year) & (grp["y"].between(2015, 2024))].groupby("p")["soil_moisture"]
        mu, sd = base.mean(), base.std(ddof=1).clip(lower=0.01)
        cur = grp[grp["y"] == year].set_index("p")["soil_moisture"]
        result[pid] = ((cur - mu) / sd).reindex(WINDOW)
    return pd.DataFrame(result)  # строки - декады, столбцы - точки


@pytest.mark.parametrize("region,year", [("sko", 2021), ("akmola", 2024), ("kostanay", 2017)])
def test_smai_recomputed_independently(all_signals, region, year):
    body = all_signals[(region, year)]
    table = _smai_by_point(region, year)
    for row in body["smai"]:
        values = table.loc[row["period"]].dropna().to_numpy()
        assert row["n_points"] == len(values)
        assert row["median"] == pytest.approx(float(np.median(values)), abs=2e-3)
        assert row["p25"] == pytest.approx(float(np.percentile(values, 25)), abs=2e-3)
        assert row["p75"] == pytest.approx(float(np.percentile(values, 75)), abs=2e-3)


@pytest.mark.parametrize("region,year", [("sko", 2021), ("akmola", 2024), ("kostanay", 2017)])
def test_alarm_share_recomputed_independently(all_signals, region, year):
    body = all_signals[(region, year)]
    below = (_smai_by_point(region, year) < -1.0)
    run = below & below.shift(1, fill_value=False)  # две декады подряд
    alarmed = run.any(axis=0)
    assert body["alarm"]["smai_share"] == pytest.approx(alarmed.mean(), abs=1e-3)
    by_point = {p["id"]: p["smai_alarm"] is not None for p in body["points"]}
    assert by_point == alarmed.to_dict()


def _precip_totals(region):
    _, power = _frames()
    data = power[power["point_id"].map(REGION_OF) == region]
    window = data[(data["date"].dt.month.isin([5, 6]))]
    window = window.assign(y=window["date"].dt.year)
    totals = window.groupby(["point_id", "y"])["precip_mm"].sum().unstack("y")
    return totals.median(axis=0)  # медиана по точкам для каждого года


@pytest.mark.parametrize("region,year", [("sko", 2021), ("akmola", 2024), ("pavlodar", 2019)])
def test_precip_recomputed_independently(all_signals, region, year):
    body = all_signals[(region, year)]
    totals = _precip_totals(region)
    others = totals.drop(index=year)
    this = float(totals[year])
    assert body["precip"]["may_june_mm"] == pytest.approx(this, abs=0.06)
    assert body["precip"]["percentile_vs_other_years"] == pytest.approx(100.0 * float((others < this).mean()), abs=0.06)
    assert body["precip"]["below_p20"] == bool(this < np.percentile(others, 20))


def test_dry_2021_sko_is_not_calm(all_signals):
    body = all_signals[("sko", 2021)]
    assert body["verdict"] in {"warning", "watch"}
