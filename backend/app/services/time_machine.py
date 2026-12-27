"""«Машина времени»: тревоги 2021-2024 при норме строго 2015-2020 (целевой год в норму не входит).

Тревоги и события - функции ядра. Правило показа здесь строже, чем в /api/signal: порог -1,5 и одна декада.
Медианы считаются явно по непустым датам: groupby().median() в pandas 2.3 неверен для дат с пропусками (NaT)."""

import threading
from collections.abc import Iterable
from functools import lru_cache

import numpy as np
import pandas as pd

from ..core import load_core
from ..schemas import (
    FirstPossible,
    Season,
    SeasonLead,
    SeasonPoint,
    SeasonRegion,
    SeasonRule,
    SeasonStats,
    TimeMachine,
)
from .catalog import REGION_IDS
from .jsonsafe import iso, num
from .signal_data import RegionData, region_data
from .signal_stats import window_bounds

BASELINE = (2015, 2020)
SEASONS = (2021, 2022, 2023, 2024)
RULE = (-1.5, 1)       # порог, декад подряд
SHARE_DIGITS = 4       # с тремя знаками 0,9549 стало бы 0,955 и на экране 96 % вместо 95 %
MIN_LEAD_POINTS = 10   # меньше пар дат: медиана упреждения не показывается
DATE_COLS = ("smai", "ndvi")

_lock = threading.Lock()


def baseline_years() -> range:
    return range(BASELINE[0], BASELINE[1] + 1)


def _rain_alarms(data: RegionData, year: int) -> dict[str, bool | None]:
    """Правило ядра power_alarm_date по готовым суммам за 61 сутки; совпадение с ядром проверено тестом."""
    early = load_core().early_warning
    totals, base = data.precip_totals, [y for y in baseline_years() if y in data.precip_totals.columns]
    result: dict[str, bool | None] = {}
    for point in data.points:
        others = totals.loc[point.id, base].dropna().to_numpy(dtype=float)
        this = totals.loc[point.id, year] if year in totals.columns else np.nan
        known = not pd.isna(this) and len(others) >= early.MIN_BASELINE_YEARS
        result[point.id] = bool(this < np.percentile(others, early.POWER_PERCENTILE)) if known else None
    return result


def season_table(data: RegionData, year: int) -> pd.DataFrame:
    """Строка на точку: даты тревог, плохой сезон, правило по осадкам. Год сравнивается только с BASELINE."""
    early, base = load_core().early_warning, baseline_years()
    rain = _rain_alarms(data, year)
    rows = []
    for point in data.points:
        smai = early.smai_window_fast(data.matrices[point.id], base, year)
        maxes = data.maxes[point.id]
        rows.append({"id": point.id, "region": data.region, "lat": point.lat, "lon": point.lon,
                     "smai": early.smai_alarm_date(smai, year, *RULE),
                     "ndvi": early.ndvi_alarm_date(data.ndvi[point.id], year, base),
                     "event": early.event_label(maxes, year, [y for y in base if y in maxes]),
                     "rain": rain[point.id]})
    frame = pd.DataFrame(rows).astype({"event": object, "rain": object})
    return frame.assign(**{col: pd.to_datetime(frame[col]) for col in DATE_COLS})


def _median_date(dates: pd.Series) -> str | None:
    """Медиана среди сработавших точек; None, если сработало меньше половины (REGION_SHARE) точек."""
    known = dates.dropna()
    if len(known) == 0 or len(known) < load_core().early_warning.REGION_SHARE * len(dates):
        return None
    return iso(known.median())


def _lead(table: pd.DataFrame) -> SeasonLead:
    both = table.dropna(subset=list(DATE_COLS))
    days = (both["ndvi"] - both["smai"]).dt.days
    if len(days) < MIN_LEAD_POINTS:
        return SeasonLead(median=None, p25=None, p75=None, n=len(days), earlier_share=None)
    return SeasonLead(median=num(days.median(), 1), p25=num(days.quantile(0.25), 1), p75=num(days.quantile(0.75), 1),
                      n=len(days), earlier_share=num((days > 0).mean()))


def _share(flags: Iterable) -> float | None:
    known = [bool(v) for v in flags if v is not None]
    return num(sum(known) / len(known), SHARE_DIGITS) if known else None


def season_stats(table: pd.DataFrame) -> SeasonStats:
    total, smai, ndvi = len(table), table["smai"].notna(), table["ndvi"].notna()
    bad = table["event"].map(lambda v: v is True)
    good = table["event"].map(lambda v: v is False)
    return SeasonStats(
        points=total,
        smai_alarms=int(smai.sum()), smai_share=num(smai.mean(), SHARE_DIGITS), smai_date=_median_date(table["smai"]),
        ndvi_alarms=int(ndvi.sum()), ndvi_share=num(ndvi.mean(), SHARE_DIGITS), ndvi_date=_median_date(table["ndvi"]),
        bad_points=int(bad.sum()), judged_points=int((bad | good).sum()), bad_share=_share(table["event"]),
        false_alarms=int((smai & good).sum()), missed=int((~smai & bad).sum()),
        rain_share=_share(table["rain"]), lead=_lead(table),
    )


def _first_possible(regions: Iterable[RegionData], year: int) -> FirstPossible:
    """Раньше этих дат тревога невозможна по построению: конец первой декады и первого снимка окна."""
    early = load_core().early_warning
    start, end = window_bounds(year)
    ends = [d for data in regions for frame in data.ndvi.values()
            for d in frame.loc[(frame["year"] == year) & (frame["start"] >= start) & (frame["end"] <= end), "end"]]
    return FirstPossible(smai=iso(early.dekad_end(year, early.WINDOW_PERIODS[0])), ndvi=iso(min(ends, default=None)))


def _points(table: pd.DataFrame) -> list[SeasonPoint]:
    return [SeasonPoint(id=r.id, region=r.region, lat=r.lat, lon=r.lon, smai_alarm=iso(r.smai),
                        ndvi_alarm=iso(r.ndvi), event=r.event) for r in table.itertuples()]


def build_season(regions: tuple[RegionData, ...], year: int) -> Season:
    tables = {data.region: season_table(data, year) for data in regions}
    everything = pd.concat(tables.values(), ignore_index=True)
    start, end = window_bounds(year)
    return Season(
        year=year, window=(iso(start), iso(end)), first_possible=_first_possible(regions, year),
        rain_date=f"{year}-06-30", total=season_stats(everything),
        regions=[SeasonRegion(region=region, stats=season_stats(table)) for region, table in tables.items()],
        points=_points(everything),
    )


@lru_cache(maxsize=1)
def _build() -> TimeMachine:
    regions = tuple(region_data(region) for region in REGION_IDS)
    return TimeMachine(baseline=BASELINE, rule=SeasonRule(threshold=RULE[0], dekads=RULE[1]),
                       seasons=[build_season(regions, year) for year in SEASONS])


def build_time_machine() -> TimeMachine:
    """Расчёт занимает секунды: замок не даёт одновременным первым запросам считать его дважды."""
    with _lock:
        return _build()
