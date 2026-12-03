"""SMAP 2025+: не входит ни в одну норму, остаётся в рядах, при показе есть smap_bias_2025."""
from __future__ import annotations

import pandas as pd
import pytest
from app.farm.analytics import bare_soil as bs
from app.farm.analytics import moisture, smap_policy
from app.farm.config import get_settings
from app.farm.data_sources.base import demo_field_record
from app.main import app
from fastapi.testclient import TestClient


def _smap(values: dict[int, float]) -> dict:
    return {"daily": [{"date": f"{y}-04-{d:02d}", "sm": v} for y, v in values.items() for d in range(1, 8)]}


def test_policy_basics():
    assert smap_policy.norm_years([2023, 2024, 2025, 2026]) == [2023, 2024]
    w = smap_policy.bias_warning([2024, 2025, 2026])
    assert w.code == "smap_bias_2025" and w.params["years"] == [2025, 2026]
    assert smap_policy.bias_warning([2023, 2024]) is None
    assert smap_policy.add_warning([{"code": "smap_bias_2025"}], [2025]) == [{"code": "smap_bias_2025"}]


def test_stock_norm_ignores_2025_plus():
    base = {2018: 0.20, 2019: 0.22, 2020: 0.18, 2021: 0.15, 2022: 0.25, 2023: 0.19, 2024: 0.23}
    off = {y: 100.0 for y in range(2010, 2027)}
    years = list(range(2002, 2027))
    ref = moisture.presowing_stock(120, off, moisture.smap_presowing_by_year(_smap(base), [4]), 200, (0.5, 1.5), years)
    wild = {**base, 2025: 0.40, 2026: 0.05}
    out = moisture.presowing_stock(120, off, moisture.smap_presowing_by_year(_smap(wild), [4]), 200, (0.5, 1.5), years)
    assert out["smap_median"] == ref["smap_median"]
    assert out["normal_stock_mm"] == ref["normal_stock_mm"]  # норма не зависит от значений SMAP 2025+
    by = {r["year"]: r for r in out["by_year"]}
    assert by[2025]["basis"] == "power" and by[2026]["basis"] == "power"
    assert by[2024]["basis"] == "smap"


def test_only_biased_years_means_no_smap_norm():
    only = {2025: 0.2, 2026: 0.21, 2027: 0.22}
    out = moisture.presowing_stock(120, {2024: 100.0}, moisture.smap_presowing_by_year(_smap(only), [4]), None, (0.5, 1.5), [2024])
    assert out["uses_smap"] is False and out["smap_median"] is None


def _daily():
    idx = pd.date_range("2024-01-01", "2026-01-31", freq="D")
    d = pd.DataFrame({"snow": False, "ndvi": 0.1, "ndvi_proxy": False}, index=idx)
    d["bare"] = pd.array([True] * len(idx), dtype="boolean")
    d["windy"] = pd.array([True] * len(idx), dtype="boolean")
    d["dry"] = pd.array([True] * len(idx), dtype="boolean")
    d["moisture"] = ["smap"] * len(idx)
    d["weather"] = True
    return d


def test_mask_biased_smap_only_touches_2025_plus_smap_days():
    out = bs.mask_biased_smap(_daily())
    assert out.loc["2024-06-01", "dry"] is True or bool(out.loc["2024-06-01", "dry"])
    assert pd.isna(out.loc["2025-06-01", "dry"]) and out.loc["2025-06-01", "moisture"] is None
    assert out.loc["2025-06-01", "weather"]


def test_gwettop_calibration_ignores_2025_plus(tmp_path):
    from app.farm.model.rules import get_rules
    e = get_rules().erosion
    idx = pd.date_range("2022-01-01", "2026-12-31", freq="D")
    gw = pd.Series([0.3 + 0.4 * ((i * 37) % 100) / 100 for i in range(len(idx))], index=idx)
    df = pd.DataFrame({"GWETTOP": gw})
    snow = pd.Series(False, index=idx)
    good = pd.Series([0.2] * len(idx), index=idx)
    ref = bs.gwettop_threshold(df, good[good.index.year < 2025], 0.2, snow, e)
    biased = good.copy()
    biased[biased.index.year >= 2025] = 0.01  # SMAP 2025+ «сухой»: калибровку не меняет
    assert bs.gwettop_threshold(df, biased, 0.2, snow, e) == ref


def test_climatology_skips_2025_months_with_smap():
    e = {"climatology": {"min_years": type("P", (), {"value": 2})()}}
    mk = lambda y, ex, src: {"year": y, "months": [{"month": 5, "state": "ok", "exposure": ex, "moisture_source": src}]}  # noqa: E731
    years = [mk(2023, 0.1, "smap"), mk(2024, 0.2, "smap"), mk(2025, 0.9, "smap"), mk(2026, 0.8, "mixed")]
    row = bs.climatology(years, e)[4]
    assert row["n_years"] == 2 and row["exposure_median"] == 0.15
    years[2]["months"][0]["moisture_source"] = "power_gwettop"  # без SMAP — месяц остаётся в норме
    assert bs.climatology(years, e)[4]["n_years"] == 3


@pytest.mark.skipif(demo_field_record() is None, reason="нет data/demo")
def test_api_returns_2025_series_with_warning_but_not_in_ratios(tmp_path, monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "db_path", tmp_path / "t.db")
    monkeypatch.setattr(s, "offline", True)
    H = {"X-Requested-With": "agro"}
    with TestClient(app) as c:
        assert c.post("/api/farm/auth/demo", headers=H).status_code == 201
        fid = c.get("/api/farm/fields").json()["fields"][0]["id"]
        base = f"/api/farm/fields/{fid}"
        ov = c.get(f"{base}/overview").json()
        years = {r["year"] for r in ov["soil_moisture"]["smap_by_year"]}
        assert {2025, 2026} <= years  # ряд не обрезан
        for name in ("overview", "seasons", "risk", "monitoring", "bare-soil"):
            codes = [w["code"] for w in c.get(f"{base}/{name}").json()["warnings"]]
            assert "smap_bias_2025" in codes, name
        rows = {r["year"]: r for r in c.get(f"{base}/seasons").json()["years"]}
        assert rows[2025]["smap_spring"] is not None and rows[2025]["smap_ratio"] is None and rows[2025]["smap_biased"]
        assert rows[2024]["smap_ratio"] is not None and not rows[2024]["smap_biased"]
