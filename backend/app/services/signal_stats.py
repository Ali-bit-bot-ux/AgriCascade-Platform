"""Сводки по области для сигнала: SMAI по декадам, z-оценки NDVI, осадки. Формулы - из ядра."""

from collections.abc import Iterable, Mapping, Sequence

import numpy as np
import pandas as pd

from ..core import load_core
from ..schemas import NdviRow, Precip, SmaiRow
from .jsonsafe import iso, num
from .signal_data import RegionData


def window_bounds(year: int) -> tuple:
    """Окно показа 21.05-31.07 выводится из декад протокола (WINDOW_PERIODS), не вводится руками."""
    early = load_core().early_warning
    first, last = early.WINDOW_PERIODS[0], early.WINDOW_PERIODS[-1]
    start = pd.Timestamp(year, first // 10, (first % 10 - 1) * 10 + 1)
    return start, early.dekad_end(year, last)


def _quartiles(values: Sequence[float], digits: int = 3) -> tuple:
    if len(values) == 0:
        return None, None, None
    arr = np.asarray(values, dtype=float)
    return (num(np.percentile(arr, 50), digits), num(np.percentile(arr, 25), digits),
            num(np.percentile(arr, 75), digits))


def smai_rows(year: int, per_point: Sequence[Mapping[int, float]]) -> list[SmaiRow]:
    """Строки по декадам окна: медиана и квартили SMAI по точкам, у которых декада определена."""
    early = load_core().early_warning
    rows = []
    for period in early.WINDOW_PERIODS:
        values = [p[period] for p in per_point if period in p]
        median, p25, p75 = _quartiles(values)
        rows.append(SmaiRow(period=period, end=iso(early.dekad_end(year, period)), median=median,
                            p25=p25, p75=p75, n_points=len(values)))
    return rows


def _ndvi_z(early, frame: pd.DataFrame, pivot: pd.DataFrame, year: int, base_years: Iterable[int], start, end) -> dict:
    """{(start, end): z} композитов окна для точки; z - к тому же DOY других лет (правило ядра _z_against)."""
    cur = frame[(frame["year"] == year) & (frame["start"] >= start) & (frame["end"] <= end)
                & np.isfinite(frame["ndvi"])]
    base_cols = [y for y in pivot.columns if y in set(base_years)]
    out = {}
    for row in cur.itertuples():
        z = early._z_against(pivot.loc[row.doy, base_cols].dropna().tolist(), row.ndvi)
        if z is not None:
            out[(row.start, row.end)] = z
    return out


def ndvi_rows(data: RegionData, year: int, base_years: Iterable[int]) -> list[NdviRow]:
    early = load_core().early_warning
    start, end = window_bounds(year)
    by_composite: dict = {}
    for pid, frame in data.ndvi.items():
        for key, z in _ndvi_z(early, frame, data.ndvi_by_doy[pid], year, base_years, start, end).items():
            by_composite.setdefault(key, []).append(z)
    rows = []
    for (c_start, c_end), values in sorted(by_composite.items()):
        median, p25, p75 = _quartiles(values)
        rows.append(NdviRow(start=iso(c_start), end=iso(c_end), median_z=median, p25_z=p25, p75_z=p75,
                            n_points=len(values)))
    return rows


def precip_summary(data: RegionData, year: int) -> Precip:
    """Сумма за 1.05-30.06 - медиана по точкам; процентиль - доля других лет с меньшей суммой;
    below_p20 - ниже 20-го перцентиля других лет (POWER_PERCENTILE ядра)."""
    early = load_core().early_warning
    totals = data.precip_totals.median(axis=0, skipna=True).dropna()
    if year not in totals.index:
        return Precip(may_june_mm=None, percentile_vs_other_years=None, below_p20=None)
    this = float(totals[year])
    others = totals.drop(index=year).to_numpy(dtype=float)
    if len(others) < early.MIN_BASELINE_YEARS:
        return Precip(may_june_mm=num(this, 1), percentile_vs_other_years=None, below_p20=None)
    return Precip(may_june_mm=num(this, 1),
                  percentile_vs_other_years=num(100.0 * float((others < this).mean()), 1),
                  below_p20=bool(this < np.percentile(others, early.POWER_PERCENTILE)))
