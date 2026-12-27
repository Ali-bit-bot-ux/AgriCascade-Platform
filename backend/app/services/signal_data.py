"""Загрузка parquet фазы 12 один раз и подготовка данных области. Кадры только для чтения."""

from collections.abc import Mapping
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import pandas as pd

from ..core import load_core
from ..errors import CoreUnavailable
from ..settings import get_settings
from .catalog import YEARS

SUBDIR = ("data", "processed", "phase12")
POINTS_KZ = Path(__file__).resolve().parent.parent / "data" / "points_kz.csv"
PRECIP_MONTHS = (5, 6)  # 1 мая - 30 июня: POWER_DAYS = 61 сутки в ядре


@dataclass(frozen=True)
class PointInfo:
    id: str
    lat: float
    lon: float


@dataclass(frozen=True)
class RegionData:
    region: str
    points: tuple[PointInfo, ...]
    dekads: Mapping[str, pd.DataFrame]    # point_id -> декадные средние SMAP
    ndvi: Mapping[str, pd.DataFrame]      # point_id -> композиты NDVI
    matrices: Mapping[str, pd.DataFrame]  # point_id -> матрица год x декада (core dekad_matrix)
    maxes: Mapping[str, Mapping[int, float]]  # point_id -> максимум NDVI сезона по годам (core season_max_ndvi)
    ndvi_by_doy: Mapping[str, pd.DataFrame]   # point_id -> NDVI: строки DOY, столбцы годы (быстрый доступ к норме)
    precip_totals: pd.DataFrame           # строки - точки, столбцы - годы; только полные 61 сутки


@dataclass(frozen=True)
class RawFrames:
    points: pd.DataFrame
    smap: pd.DataFrame
    ndvi: pd.DataFrame
    precip_totals: pd.DataFrame


def _read(name: str, columns) -> pd.DataFrame:
    path = get_settings().core_dir.joinpath(*SUBDIR, name)
    try:
        return pd.read_parquet(path, columns=list(columns))
    except (OSError, ValueError, KeyError) as exc:
        raise CoreUnavailable("Данные фазы 12 недоступны.") from exc


def _in_years(frame: pd.DataFrame, column: str) -> pd.DataFrame:
    year = pd.to_datetime(frame[column]).dt.year if column == "date" else frame[column]
    return frame[(year >= YEARS[0]) & (year <= YEARS[1])]


def _precip_totals() -> pd.DataFrame:
    days = load_core().early_warning.POWER_DAYS
    power = _in_years(_read("power_precip.parquet", ("point_id", "date", "precip_mm")), "date")
    power = power[power["date"].dt.month.isin(PRECIP_MONTHS)].assign(year=lambda d: d["date"].dt.year)
    agg = power.groupby(["point_id", "year"])["precip_mm"].agg(total="sum", days="count").reset_index()
    full = agg[agg["days"] == days]
    return full.pivot(index="point_id", columns="year", values="total")


def _points() -> pd.DataFrame:
    """Точки ядра внутри Казахстана с настоящей областью. Выборка ядра шла по прямоугольникам вокруг областей:
    22 точки из 160 лежат в России, у 13 другая область. Пять карагандинских точек есть только в проверке."""
    points = _read("points.parquet", ("point_id", "lat", "lon"))
    try:
        regions = pd.read_csv(POINTS_KZ)
    except (OSError, ValueError) as exc:
        raise CoreUnavailable("Список точек недоступен.") from exc
    return points.merge(regions, on="point_id", how="inner", validate="one_to_one")


@lru_cache(maxsize=1)
def raw_frames() -> RawFrames:
    return RawFrames(
        points=_points(),
        smap=_in_years(_read("smap_daily.parquet", ("point_id", "date", "soil_moisture")), "date"),
        ndvi=_in_years(_read("ndvi_16day.parquet", ("point_id", "year", "doy", "start", "end", "ndvi")), "year"),
        precip_totals=_precip_totals(),
    )


@lru_cache(maxsize=8)
def region_data(region: str) -> RegionData:
    early = load_core().early_warning
    raw = raw_frames()
    points = raw.points[raw.points["region_id"] == region].sort_values("point_id")
    ids = list(points["point_id"])
    smap = {pid: grp for pid, grp in raw.smap[raw.smap["point_id"].isin(ids)].groupby("point_id")}
    ndvi = {pid: grp for pid, grp in raw.ndvi[raw.ndvi["point_id"].isin(ids)].groupby("point_id")}
    dekads = {pid: early.dekad_means(smap[pid]) for pid in ids if pid in smap}
    return RegionData(
        region=region,
        points=tuple(PointInfo(r.point_id, float(r.lat), float(r.lon)) for r in points.itertuples()),
        dekads=dekads,
        ndvi=ndvi,
        matrices={pid: early.dekad_matrix(frame) for pid, frame in dekads.items()},
        maxes={pid: early.season_max_ndvi(frame) for pid, frame in ndvi.items()},
        ndvi_by_doy={pid: frame.pivot(index="doy", columns="year", values="ndvi") for pid, frame in ndvi.items()},
        precip_totals=raw.precip_totals.reindex(ids),
    )
