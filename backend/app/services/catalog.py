"""Каталог (области, годы, почвы, культуры) и health из датасета ядра."""

import json
from collections.abc import Mapping
from functools import lru_cache
from typing import Any

from ..core import load_core
from ..errors import CoreUnavailable
from ..schemas import Catalog, Crop, DatasetCounts, Health, I18n, Region, Soil, Stage
from ..settings import get_settings

YEARS = (2015, 2024)  # 2025-2026: SMAP расходится с ERA5-Land и POWER
REGIONS = (
    ("sko", "Северо-Казахстанская область", "Солтүстік Қазақстан облысы"),
    ("kostanay", "Костанайская область", "Қостанай облысы"),
    ("akmola", "Акмолинская область", "Ақмола облысы"),
    ("pavlodar", "Павлодарская область", "Павлодар облысы"),
)
REGION_IDS = tuple(item[0] for item in REGIONS)


def year_range() -> range:
    return range(YEARS[0], YEARS[1] + 1)


def _pair(record: Mapping[str, Any], ru_key: str, kk_key: str) -> I18n:
    return I18n(ru=record[ru_key], kk=record[kk_key])


def _soil(record: Mapping[str, Any]) -> Soil:
    return Soil(id=record["id"], name=_pair(record, "name_ru", "name_kk"), wrb=record["wrb_classification"],
                awc_mm_per_m=record["available_water_capacity_mm_per_m"],
                vulnerability=_pair(record, "primary_vulnerability", "primary_vulnerability_kk"))


def _crop(record: Mapping[str, Any]) -> Crop:
    stages = [Stage(index=i, name=I18n(ru=ru, kk=kk)) for i, (ru, kk)
              in enumerate(zip(record["critical_water_phases"], record["critical_water_phases_kk"]))]
    return Crop(id=record["id"], name=_pair(record, "name_ru", "name_kk"), type=_pair(record, "crop_type", "crop_type_kk"),
                risk_soil_ids=list(record["risk_soil_types"]), optimal_soil_ids=list(record["optimal_soil_types"]),
                stages=stages)


@lru_cache(maxsize=1)
def build_catalog() -> Catalog:
    dataset = load_core().dataset
    return Catalog(
        regions=[Region(id=i, name=I18n(ru=ru, kk=kk)) for i, ru, kk in REGIONS],
        years=YEARS,
        soils=[_soil(s) for s in dataset.soils.values()],
        crops=[_crop(c) for c in dataset.crops.values()],
    )


@lru_cache(maxsize=1)
def core_commit() -> str:
    path = get_settings().core_dir / "MANIFEST.json"
    try:
        return json.loads(path.read_text(encoding="utf-8"))["source_commit"]
    except (OSError, ValueError, KeyError) as exc:
        raise CoreUnavailable("Манифест ядра недоступен.") from exc


@lru_cache(maxsize=1)
def build_health() -> Health:
    dataset = load_core().dataset
    counts = DatasetCounts(soils=len(dataset.soils), crops=len(dataset.crops),
                           practices=len(dataset.practices), references=len(dataset.references))
    return Health(status="ok", core_commit=core_commit(), dataset=counts)
