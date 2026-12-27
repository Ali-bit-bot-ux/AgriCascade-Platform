"""«Машина времени»: ожидаемые числа 2021-2024, независимый пересчёт и отсутствие утечки целевых лет в норму."""

from dataclasses import replace

import numpy as np
import pandas as pd
import pytest

from app.core import load_core
from app.services import time_machine as tm
from app.services.signal_data import region_data

from .conftest import PHASE12, REGIONS

STATS_KEYS = {"points", "smai_alarms", "smai_share", "smai_date", "ndvi_alarms", "ndvi_share", "ndvi_date", "bad_points",
              "judged_points", "bad_share", "false_alarms", "missed", "rain_share", "lead"}


@pytest.fixture(scope="module")
def body(get_json):
    status, data = get_json("/api/time-machine")
    assert status == 200
    return data


@pytest.fixture(scope="module")
def seasons(body):
    return {s["year"]: s for s in body["seasons"]}


def _regions(season):
    return {r["region"]: r["stats"] for r in season["regions"]}


def test_shape(body, seasons):
    assert set(body) == {"baseline", "rule", "seasons"}
    assert body["baseline"] == [2015, 2020] and body["rule"] == {"threshold": -1.5, "dekads": 1}
    assert list(seasons) == [2021, 2022, 2023, 2024]
    assert not set(seasons) & set(range(body["baseline"][0], body["baseline"][1] + 1))
    for year, season in seasons.items():
        assert set(season) == {"year", "window", "first_possible", "rain_date", "total", "regions", "points"}
        assert season["window"] == [f"{year}-05-21", f"{year}-07-31"]
        assert len(season["points"]) == 133 and [r["region"] for r in season["regions"]] == list(REGIONS)
        for stats in [season["total"], *_regions(season).values()]:
            assert set(stats) == STATS_KEYS
        for p in season["points"]:
            for alarm, first in ((p["smai_alarm"], "smai"), (p["ndvi_alarm"], "ndvi")):
                assert alarm is None or season["first_possible"][first] <= alarm <= season["window"][1]


# Только точки внутри Казахстана (points_kz.csv). Медианы считаются явно: groupby().median() в pandas 2.3 неверен с NaT.
@pytest.mark.parametrize("region,smai,ndvi,bad", [
    ("sko", "2021-05-31", "2021-07-11", 0.70),
    ("kostanay", "2021-06-30", "2021-07-11", 0.7273),
    ("akmola", "2021-07-31", "2021-07-11", 0.8065),
    ("pavlodar", "2021-06-10", "2021-06-09", 0.069),
])
def test_2021_regions(seasons, region, smai, ndvi, bad):
    stats = _regions(seasons[2021])[region]
    assert (stats["smai_date"], stats["ndvi_date"], stats["bad_share"]) == (smai, ndvi, bad)


def test_median_dates_recomputed_from_points(seasons):
    for season in seasons.values():
        for region, stats in _regions(season).items():
            for name in ("smai", "ndvi"):
                days = sorted(np.datetime64(p[f"{name}_alarm"]).astype(int) for p in season["points"]
                              if p["region"] == region and p[f"{name}_alarm"])
                expected = str(np.datetime64(int(np.median(days)), "D")) if len(days) >= stats["points"] / 2 else None
                assert stats[f"{name}_date"] == expected, (season["year"], region, name)


def test_2021_sko_on_31_may(seasons):
    points = [p for p in seasons[2021]["points"] if p["region"] == "sko"]
    assert sum((p["smai_alarm"] or "9") <= "2021-05-31" for p in points) / 40 == pytest.approx(0.92, abs=0.006)
    assert not any((p["ndvi_alarm"] or "9") <= "2021-05-31" for p in points)


def test_2021_lead(seasons):
    lead = seasons[2021]["total"]["lead"]
    assert (lead["median"], lead["p25"], lead["p75"], lead["n"]) == (13, -1, 31, 110)
    assert lead["earlier_share"] == pytest.approx(0.709, abs=0.005)


def test_2021_mistakes(seasons):
    stats = _regions(seasons[2021])
    assert (stats["pavlodar"]["false_alarms"], stats["pavlodar"]["smai_alarms"], stats["pavlodar"]["bad_points"]) == (27, 29, 2)
    assert stats["akmola"]["lead"]["median"] < 0  # почва отстала от NDVI


@pytest.mark.parametrize("year,smai,bad", [(2021, 0.955, 0.594), (2022, 0.556, 0.346), (2023, 0.782, 0.617), (2024, 0.075, 0.0)])
def test_shares_by_year(seasons, year, smai, bad):
    total = seasons[year]["total"]
    assert total["smai_share"] == pytest.approx(smai, abs=0.006) and total["bad_share"] == pytest.approx(bad, abs=0.0065)


def test_rain_2021_and_few_pairs(seasons):
    assert seasons[2021]["total"]["rain_share"] == pytest.approx(0.82, abs=0.005)
    assert seasons[2021]["rain_date"] == "2021-06-30"
    assert seasons[2024]["total"]["lead"] == {"median": None, "p25": None, "p75": None, "n": 4, "earlier_share": None}
    assert seasons[2024]["total"]["smai_date"] is None


def test_smai_recomputed_independently(seasons):
    smap = pd.read_parquet(PHASE12 / "smap_daily.parquet").dropna()
    smap = smap[smap["point_id"].isin({p["id"] for p in seasons[2021]["points"]})]
    smap = smap.assign(y=smap["date"].dt.year, m=smap["date"].dt.month, d=np.minimum((smap["date"].dt.day - 1) // 10, 2))
    dekads = smap.groupby(["point_id", "m", "d", "y"])["soil_moisture"].mean().unstack("y")
    base = dekads[list(range(2015, 2021))]
    sigma = base.std(axis=1, ddof=1).clip(lower=0.01)
    window = [(5, 2), (6, 0), (6, 1), (6, 2), (7, 0), (7, 1), (7, 2)]
    for year, season in seasons.items():
        below = ((dekads[year] - base.mean(axis=1)) / sigma < -1.5) & (base.count(axis=1) >= 3)
        alarmed = {pid for (pid, m, d), hit in below.items() if hit and (m, d) in window}
        assert alarmed == {p["id"] for p in season["points"] if p["smai_alarm"]}, year


def test_rain_matches_core():
    early, data = load_core().early_warning, region_data("pavlodar")
    power = pd.read_parquet(PHASE12 / "power_precip.parquet")
    power = power[power["date"].dt.month.isin([5, 6])]
    for point in data.points[:8]:
        frame = power[power["point_id"] == point.id]
        for year in tm.SEASONS:
            core = early.power_alarm_date(frame, tm.baseline_years(), year) is not None
            assert tm._rain_alarms(data, year)[point.id] == core


def _only_years(data, years):
    """Копия данных области, где остались только указанные годы."""
    keep = set(years)
    return replace(
        data,
        matrices={k: m[m.index.isin(keep)] for k, m in data.matrices.items()},
        ndvi={k: f[f["year"].isin(keep)] for k, f in data.ndvi.items()},
        maxes={k: {y: v for y, v in m.items() if y in keep} for k, m in data.maxes.items()},
        precip_totals=data.precip_totals[[y for y in data.precip_totals.columns if y in keep]],
    )


@pytest.mark.parametrize("region", ["sko", "pavlodar"])
def test_no_leak_from_other_target_years(region):
    """Результат 2021 года не меняется, если удалить 2022-2024: норма берёт только 2015-2020."""
    data = region_data(region)
    trimmed = _only_years(data, [*tm.baseline_years(), 2021])
    pd.testing.assert_frame_equal(tm.season_table(data, 2021), tm.season_table(trimmed, 2021))


def test_target_year_cannot_be_in_baseline(monkeypatch):
    monkeypatch.setattr(tm, "BASELINE", (2015, 2021))
    with pytest.raises(ValueError, match="утечка"):
        tm.season_table(region_data("sko"), 2021)


def test_baseline_really_is_used():
    data = region_data("sko")
    shorter = _only_years(data, [2015, 2016, 2021])  # меньше MIN_BASELINE_YEARS лет нормы
    table = tm.season_table(shorter, 2021)
    assert table["smai"].isna().all() and table["ndvi"].isna().all()
