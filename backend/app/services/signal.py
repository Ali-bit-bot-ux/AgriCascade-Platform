"""Сигнал области за год. Тревоги и события - из ядра (cell_year_outcomes / region_outcomes),
порядок показа фиксирован: порог -1,0 и две декады подряд, норма - все годы кроме выбранного."""

import math
from functools import lru_cache
from typing import List, Mapping, Optional, Tuple

import pandas as pd

from ..core import load_core
from ..errors import ApiError
from ..schemas import Alarm, Outcome, Point, Rule, Signal
from .catalog import REGION_IDS, year_range
from .jsonsafe import iso, num
from .signal_data import RegionData, region_data
from .signal_stats import ndvi_rows, precip_summary, smai_rows, window_bounds

DISPLAY_RULE = (-1.0, 2)  # порог, декад подряд: контракт; должно входить в RULES ядра


def decide_verdict(smai_share: float, below_p20: Optional[bool]) -> str:
    """warning: тревога SMAI у >= 50 % точек И осадки ниже p20; watch: выполнено одно; calm: ничего.
    Неопределённые осадки (None) условием не считаются. Это наглядное сочетание, не классификатор."""
    met = int(smai_share >= load_core().early_warning.REGION_SHARE) + int(below_p20 is True)
    return ("calm", "watch", "warning")[met]


def _share_date(dates: pd.Series, total: int) -> Optional[pd.Timestamp]:
    """Дата, когда тревога стоит у >= REGION_SHARE точек (ceil(n/2)-я по порядку), иначе None."""
    need = math.ceil(load_core().early_warning.REGION_SHARE * total)
    ordered = dates.dropna().sort_values()
    return ordered.iloc[need - 1] if len(ordered) >= need else None


def point_outcomes(data: RegionData, year: int) -> Tuple[pd.DataFrame, List[Mapping[int, float]]]:
    """Те же шаги и соглашения, что в cell_year_outcomes ядра, для одного года и одного правила, но с
    предвычисленными по точкам нормами NDVI. Совпадение с cell_year_outcomes проверено тестом."""
    early = load_core().early_warning
    base = [y for y in year_range() if y != year]
    smai_col, rows, per_point = early.rule_col(DISPLAY_RULE), [], []
    for point in data.points:
        smai = early.smai_window_fast(data.matrices[point.id], base, year)
        maxes = data.maxes[point.id]
        label = early.event_label(maxes, year, [y for y in base if y in maxes])
        per_point.append(smai)
        rows.append({"unit": point.id, "year": year, "event": math.nan if label is None else float(label),
                     smai_col: early.smai_alarm_date(smai, year, *DISPLAY_RULE) or pd.NaT,
                     "ndvi_alarm_date": early.ndvi_alarm_date(data.ndvi[point.id], year, base) or pd.NaT})
    frame = pd.DataFrame(rows)
    for col in (smai_col, "ndvi_alarm_date"):
        frame[col] = pd.to_datetime(frame[col])
    return frame, per_point


def _event(value: float) -> Optional[bool]:
    return None if pd.isna(value) else bool(value == 1.0)


def _points(data: RegionData, rows: pd.DataFrame, smai_col: str) -> List[Point]:
    by_id = rows.set_index("unit")
    return [Point(id=p.id, lat=p.lat, lon=p.lon, smai_alarm=iso(by_id.at[p.id, smai_col]),
                  ndvi_alarm=iso(by_id.at[p.id, "ndvi_alarm_date"]), event=_event(by_id.at[p.id, "event"]))
            for p in data.points]


def _outcome(data: RegionData, rows: pd.DataFrame) -> Outcome:
    early = load_core().early_warning
    defined = rows["event"].dropna()
    region = early.region_outcomes(rows, {p.id: data.region for p in data.points})
    share = num(float(defined.mean()), 3) if len(defined) else None
    event = bool(region["event"].iloc[0] == 1.0) if not region.empty else None
    return Outcome(event_share=share, event=event)


def _validate_request(region: str, year: int) -> None:
    if region not in REGION_IDS:
        raise ApiError(422, "unknown_region", "Неизвестная область.")
    if year not in year_range():
        raise ApiError(422, "unknown_year", "Год вне диапазона 2015-2024.")


@lru_cache(maxsize=64)
def build_signal(region: str, year: int) -> Signal:
    _validate_request(region, year)
    early = load_core().early_warning
    if DISPLAY_RULE not in early.RULES:
        raise ApiError(500, "internal_error", "Правило показа отсутствует в ядре.")
    data = region_data(region)
    rows, per_point = point_outcomes(data, year)
    smai_col, total = early.rule_col(DISPLAY_RULE), len(data.points)
    smai_share = float(rows[smai_col].notna().sum()) / total
    ndvi_share = float(rows["ndvi_alarm_date"].notna().sum()) / total
    start, end = window_bounds(year)
    precip = precip_summary(data, year)
    return Signal(
        region=region, year=year,
        rule=Rule(threshold=DISPLAY_RULE[0], dekads=DISPLAY_RULE[1], window=(iso(start), iso(end))),
        points_total=total,
        smai=smai_rows(year, per_point),
        ndvi=ndvi_rows(data, year, [y for y in year_range() if y != year]),
        precip=precip,
        alarm=Alarm(smai_share=num(smai_share), smai_date=iso(_share_date(rows[smai_col], total)),
                    ndvi_share=num(ndvi_share), ndvi_date=iso(_share_date(rows["ndvi_alarm_date"], total))),
        outcome=_outcome(data, rows),
        points=_points(data, rows, smai_col),
        verdict=decide_verdict(smai_share, precip.below_p20),
    )
