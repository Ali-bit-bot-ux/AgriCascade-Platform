"""SMAP 2025 года и позже: расхождение с ERA5-Land и POWER (вывод проверки платформы).

Правило: ряды SMAP за 2025+ возвращаются как есть, но
  * не входят ни в какую норму, медиану или «обычное» значение, посчитанные по SMAP;
  * всякий раз, когда такие данные показаны или использованы, в ``warnings`` есть код ``smap_bias_2025``.

Все места, где считается статистика по SMAP, берут годы только через эту функцию (список — PROVENANCE.md).
"""
from __future__ import annotations

from collections.abc import Iterable

from ..data_sources.base import DataWarning

BIAS_FROM_YEAR = 2025
WARNING_CODE = "smap_bias_2025"


def is_biased(year: int) -> bool:
    return year >= BIAS_FROM_YEAR


def norm_years(years: Iterable[int]) -> list[int]:
    """Годы, которые можно использовать для нормы SMAP."""
    return [y for y in years if not is_biased(y)]


def has_biased(smap: dict) -> bool:
    """Есть ли в суточном ряду SMAP (``{"days": [{"date", ...}]}``) годы, которым нельзя верить как норме."""
    return any(is_biased(int(d["date"][:4])) for d in smap.get("days", []))


def bias_warning(years: Iterable[int], source: str = "smap") -> DataWarning | None:
    shown = sorted({y for y in years if is_biased(y)})
    if not shown:
        return None
    return DataWarning(WARNING_CODE, source, {"from_year": BIAS_FROM_YEAR, "years": shown})


def add_warning(warnings: list[dict], years: Iterable[int], source: str = "smap") -> list[dict]:
    """Новый список warnings (словари) с кодом smap_bias_2025, если среди ``years`` есть 2025+ и кода ещё нет."""
    w = bias_warning(years, source)
    if w is None or any(x.get("code") == WARNING_CODE for x in warnings):
        return list(warnings)
    return [*warnings, w.as_dict()]
