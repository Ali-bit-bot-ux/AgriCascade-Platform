"""Проверка сигнала: числа читаются из validation_kz.json (scripts/recheck_points.py), в коде не дублируются.

results.json ядра посчитан по 160 точкам, из которых 22 лежат в России, поэтому здесь он не используется."""

import json
from collections.abc import Mapping
from functools import lru_cache
from pathlib import Path
from typing import Any

from ..errors import CoreUnavailable
from ..schemas import LeadDays, SecondTest, Skill, Validation

RESULTS = Path(__file__).resolve().parent.parent / "data" / "validation_kz.json"


@lru_cache(maxsize=1)
def _results() -> Mapping[str, Any]:
    try:
        return json.loads(RESULTS.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise CoreUnavailable("validation_kz.json недоступен.") from exc


def _skill(block: Mapping[str, Any]) -> Skill:
    return Skill(precision=block["precision"], recall=block["recall"], false_alarm_rate=block["false_alarm_rate"],
                 youden=block["youden"], youden_ci=tuple(block["youden_ci95"]))


def _second(block: Mapping[str, Any] | None) -> SecondTest | None:
    if not block:
        return None
    return SecondTest(years=tuple(block["years"]), median=block["median"], ci=tuple(block["ci95"]),
                      n=block["n"], n_events=block["n_events"])


@lru_cache(maxsize=1)
def build_validation() -> Validation:
    try:
        results = _results()
        lead = results["lead_days"]
        return Validation(
            points=results["points"], years=tuple(results["years"]),
            hypothesis_supported=results["hypothesis_supported"],
            smai=_skill(results["smai"]), precip=_skill(results["precip"]),
            lead_days=LeadDays(median=lead["median"], ci=tuple(lead["ci95"]), n=lead["n"], n_events=lead["n_events"]),
            second_test=_second(results.get("second_test")),
        )
    except (KeyError, TypeError, ValueError) as exc:
        raise CoreUnavailable("validation_kz.json имеет неожиданную структуру.") from exc
