"""Советы: обёртка над DroughtAdvisor. Идентификаторы проверяются заранее, нечёткий поиск ядра
никогда не подбирает вместо неизвестной культуры или почвы что-то другое."""

from collections.abc import Mapping
from functools import lru_cache
from typing import Any

from ..core import load_core
from ..errors import ApiError
from ..schemas import Actions, Advice, Evidence, Named, Practice, Reference

# Значения action_horizon в датасете -> горизонты контракта. Неизвестное значение - ошибка, не догадка.
HORIZONS = {"emergency_0_48h": "emergency", "seasonal_tactical": "season", "long_term_strategic": "strategic"}


def _internal(message: str) -> ApiError:
    return ApiError(500, "internal_error", message)


def _fit(crop: Mapping[str, Any], soil_id: str) -> str:
    if soil_id in crop.get("optimal_soil_types", []):
        return "optimal"
    return "risk" if soil_id in crop.get("risk_soil_types", []) else "neutral"


def _match(dataset: Any, roadmap: Mapping[str, Any], crop_id: str, soil_id: str) -> str:
    if roadmap["scenario_exact_match"]:
        return "exact"
    return "soil_only" if dataset.get_matrix_entry(crop_id, soil_id) is not None else "template"


def _horizon(dataset: Any, practice_id: str) -> str:
    raw = dataset.practices[practice_id].get("action_horizon")
    if raw not in HORIZONS:
        raise _internal("Неизвестный горизонт практики.")
    return HORIZONS[raw]


def _practice(dataset: Any, item: Mapping[str, Any]) -> Practice:
    return Practice(
        id=item["id"], name=item["name"], horizon=_horizon(dataset, item["id"]), effect=item["efficiency"],
        protocol=item["protocol"], limitations=item["limitations"] or None,
        evidence=Evidence(level=item["evidence"], label=item["evidence_label"], note=item["evidence_note"]),
        reference_ids=[ref["id"] for ref in item["references"]],
    )


def _reference(item: Mapping[str, Any]) -> Reference:
    return Reference(id=item["id"], title=item["title"], authors=item["authors"], year=item.get("year"),
                     journal=item.get("journal_or_publisher", ""), url=item.get("link") or None,
                     access=item["access"], finding=item["findings"])


def _stage_text(crop: Mapping[str, Any], stage_index: int | None) -> str | None:
    if stage_index is None:
        return None
    phases = crop["critical_water_phases"]
    if stage_index >= len(phases):
        raise ApiError(422, "unknown_stage", "Неизвестная фаза развития для этой культуры.")
    return phases[stage_index]


def _resolve(dataset: Any, crop_id: str, soil_id: str) -> tuple:
    crop, soil = dataset.crops.get(crop_id), dataset.soils.get(soil_id)
    if crop is None:
        raise ApiError(422, "unknown_crop", "Неизвестная культура.")
    if soil is None:
        raise ApiError(422, "unknown_soil", "Неизвестная почва.")
    return crop, soil


@lru_cache(maxsize=512)
def build_advice(crop_id: str, soil_id: str, stage_index: int | None, lang: str) -> Advice:
    core = load_core()
    dataset = core.dataset
    crop, soil = _resolve(dataset, crop_id, soil_id)
    stage = _stage_text(crop, stage_index)
    roadmap = core.advisor.generate_roadmap(crop_id, soil_id, stage, lang)
    if roadmap.get("status") != "success" or roadmap["crop_profile"]["id"] != crop_id \
            or roadmap["soil_profile"]["id"] != soil_id:
        raise _internal("Ядро вернуло сценарий для другой пары.")
    plan = roadmap["action_roadmap"]
    return Advice(
        crop=Named(id=crop_id, name=roadmap["crop_profile"]["name"]),
        soil=Named(id=soil_id, name=roadmap["soil_profile"]["name"]),
        soil_fit=_fit(crop, soil_id),
        stage_warning=roadmap["stage_warning"],
        match=_match(dataset, roadmap, crop_id, soil_id),
        evidence=Evidence(level=roadmap["evidence"], label=roadmap["evidence_label"], note=roadmap["evidence_note"]),
        risk_mechanism=roadmap["drought_risk_mechanism"],
        actions=Actions(emergency=plan["emergency_0_48h"], season=plan["seasonal_tactical"],
                        strategic=plan["long_term_strategic"]),
        practices=[_practice(dataset, p) for p in roadmap["recommended_practices"]],
        references=[_reference(r) for r in roadmap["academic_citations"]],
    )
