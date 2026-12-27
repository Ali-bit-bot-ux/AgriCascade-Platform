"""Проверка сигнала: ответ равен файлу, а файл согласован с точками внутри Казахстана."""

import json

import pandas as pd
import pytest

from app.core import load_core
from app.services.signal_data import POINTS_KZ
from app.services.validation import RESULTS

from . import shapes
from .conftest import PHASE12

YEARS = range(2015, 2025)


@pytest.fixture(scope="module")
def results():
    return json.loads(RESULTS.read_text(encoding="utf-8"))


def test_validation_equals_file(get_json, results):
    status, body = get_json("/api/validation")
    assert status == 200
    shapes.validation(body)
    assert body["points"] == results["points"] == len(pd.read_csv(POINTS_KZ)) == 138
    assert body["years"] == [2015, 2024] and body["hypothesis_supported"] is False
    for block in ("smai", "precip"):
        for key in ("precision", "recall", "false_alarm_rate", "youden"):
            assert body[block][key] == results[block][key]
        assert body[block]["youden_ci"] == results[block]["youden_ci95"]
    lead, second = results["lead_days"], results["second_test"]
    assert body["lead_days"] == {"median": lead["median"], "ci": lead["ci95"], "n": lead["n"], "n_events": lead["n_events"]}
    assert body["second_test"] == {"years": [2000, 2014], "median": -1, "ci": [-1, 14], "n": second["n"], "n_events": 374}


def test_validation_headline_numbers(get_json):
    _, body = get_json("/api/validation")
    assert round(body["smai"]["precision"], 3) == 0.353 and round(body["smai"]["youden"], 3) == 0.395
    assert round(body["precip"]["youden"], 3) == 0.52
    assert body["lead_days"]["median"] == 15 and body["lead_days"]["ci"] == [9, 20]


def test_points_are_in_kazakhstan_and_known_to_core():
    kz, core = pd.read_csv(POINTS_KZ), pd.read_parquet(PHASE12 / "points.parquet")
    assert kz["point_id"].is_unique and set(kz["point_id"]) <= set(core["point_id"]) and len(core) - len(kz) == 22
    assert kz["region_id"].value_counts().to_dict() == {"sko": 40, "kostanay": 33, "akmola": 31, "pavlodar": 29, "karaganda": 5}


def test_counts_recomputed_from_core_data(results):
    """Число событий и правило по осадкам пересчитаны заново; подсчёты в файле сходятся между собой."""
    early, keep = load_core().early_warning, set(pd.read_csv(POINTS_KZ)["point_id"])
    ndvi = {k: g for k, g in pd.read_parquet(PHASE12 / "ndvi_16day.parquet").groupby("point_id") if k in keep}
    power = pd.read_parquet(PHASE12 / "power_precip.parquet")
    totals = power.groupby(["point_id", power["date"].dt.year])["precip_mm"].sum().unstack()
    tally = {"tp": 0, "fp": 0, "fn": 0, "tn": 0}
    for point, frame in ndvi.items():
        maxes = early.season_max_ndvi(frame)
        for year in YEARS:
            event = early.event_label(maxes, year, [y for y in YEARS if y != year and y in maxes])
            if event is None:
                continue
            others = totals.loc[point].drop(year)
            alarm = totals.loc[point, year] < others.quantile(early.POWER_PERCENTILE / 100)
            tally[("t" if alarm == event else "f") + ("p" if alarm else "n")] += 1
    assert tally == results["precip"]["counts"]
    soil = results["smai"]["counts"]
    assert soil["tp"] + soil["fn"] == tally["tp"] + tally["fn"] == results["lead_days"]["n_events"]
    assert soil["fp"] + soil["tn"] == tally["fp"] + tally["tn"]
    for block in ("smai", "precip"):
        assert early.rates(results[block]["counts"])["youden"] == pytest.approx(results[block]["youden"], abs=1e-6)
