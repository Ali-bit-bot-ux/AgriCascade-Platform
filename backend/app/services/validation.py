"""Проверка Phase 12: числа читаются из results.json, в коде не дублируются."""

import json
from collections.abc import Mapping
from functools import lru_cache
from typing import Any

from ..errors import CoreUnavailable
from ..schemas import LeadDays, Skill, Validation
from ..settings import get_settings


@lru_cache(maxsize=1)
def _results() -> Mapping[str, Any]:
    path = get_settings().core_dir / "data" / "processed" / "phase12" / "results.json"
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise CoreUnavailable("results.json недоступен.") from exc


def _skill(block: Mapping[str, Any] | None) -> Skill:
    block = block or {}
    ci = block.get("youden_ci95")
    return Skill(precision=block.get("precision"), recall=block.get("recall"),
                 false_alarm_rate=block.get("false_alarm_rate"), youden=block.get("youden"),
                 youden_ci=tuple(ci) if ci else None)


def _lead(block: Mapping[str, Any] | None, n_events: int | None) -> LeadDays:
    block = block or {}
    ci = block.get("ci95")
    return LeadDays(median=block.get("median"), ci=tuple(ci) if ci else None, n=block.get("n"), n_events=n_events)


@lru_cache(maxsize=1)
def build_validation() -> Validation:
    try:
        results = _results()
        cell = results["primary"]["cell"]
        years = results["primary"]["years"]
        return Validation(
            points=sum(results["coverage"]["points_per_region"].values()),
            years=(min(years), max(years)),
            hypothesis_supported=bool(results["decision"]["hypothesis_supported"]),
            smai=_skill(cell.get("smai_selected_oos")),
            precip=_skill(cell.get("baseline_power_p20")),
            lead_days=_lead(cell.get("lead_days"), cell.get("n_events")),
        )
    except (KeyError, TypeError, ValueError) as exc:
        raise CoreUnavailable("results.json имеет неожиданную структуру.") from exc
