"""Схемы ответов и запросов: ровно контракт docs/CONTRACT.md, лишних полей нет."""

from typing import Annotated, List, Literal, Optional, Tuple

from pydantic import BaseModel, ConfigDict, Field

Num = Annotated[float, Field(allow_inf_nan=False)]
Lang = Literal["ru", "kk"]
Level = Literal["literature", "partial", "unverified"]
Horizon = Literal["emergency", "season", "strategic"]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class I18n(Model):
    ru: str
    kk: str


# --- health / catalog ---------------------------------------------------------
class DatasetCounts(Model):
    soils: int
    crops: int
    practices: int
    references: int


class Health(Model):
    status: Literal["ok"]
    core_commit: str
    dataset: DatasetCounts


class Region(Model):
    id: str
    name: I18n


class Soil(Model):
    id: str
    name: I18n
    wrb: str
    awc_mm_per_m: Num
    vulnerability: I18n


class Stage(Model):
    index: int
    name: I18n


class Crop(Model):
    id: str
    name: I18n
    type: I18n
    risk_soil_ids: List[str]
    optimal_soil_ids: List[str]
    stages: List[Stage]


class Catalog(Model):
    regions: List[Region]
    years: Tuple[int, int]
    soils: List[Soil]
    crops: List[Crop]


# --- signal -------------------------------------------------------------------
class Rule(Model):
    threshold: Num
    dekads: int
    window: Tuple[str, str]


class SmaiRow(Model):
    period: int
    end: str
    median: Optional[Num]
    p25: Optional[Num]
    p75: Optional[Num]
    n_points: int


class NdviRow(Model):
    start: str
    end: str
    median_z: Optional[Num]
    p25_z: Optional[Num]
    p75_z: Optional[Num]
    n_points: int


class Precip(Model):
    may_june_mm: Optional[Num]
    percentile_vs_other_years: Optional[Num]
    below_p20: Optional[bool]


class Alarm(Model):
    smai_share: Num
    smai_date: Optional[str]
    ndvi_share: Num
    ndvi_date: Optional[str]


class Outcome(Model):
    event_share: Optional[Num]
    event: Optional[bool]


class Point(Model):
    id: str
    lat: Num
    lon: Num
    smai_alarm: Optional[str]
    ndvi_alarm: Optional[str]
    event: Optional[bool]


class Signal(Model):
    region: str
    year: int
    rule: Rule
    points_total: int
    smai: List[SmaiRow]
    ndvi: List[NdviRow]
    precip: Precip
    alarm: Alarm
    outcome: Outcome
    points: List[Point]
    verdict: Literal["warning", "watch", "calm"]


# --- validation ---------------------------------------------------------------
class Skill(Model):
    precision: Optional[Num]
    recall: Optional[Num]
    false_alarm_rate: Optional[Num]
    youden: Optional[Num]
    youden_ci: Optional[Tuple[Num, Num]]


class LeadDays(Model):
    median: Optional[Num]
    ci: Optional[Tuple[Num, Num]]
    n: Optional[int]
    n_events: Optional[int]


class Validation(Model):
    points: int
    years: Tuple[int, int]
    hypothesis_supported: bool
    smai: Skill
    precip: Skill
    lead_days: LeadDays


# --- advice -------------------------------------------------------------------
class AdviceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    crop_id: str
    soil_id: str
    stage_index: Optional[int] = Field(default=None, ge=0)
    lang: Lang


class Named(Model):
    id: str
    name: str


class Evidence(Model):
    level: Level
    label: str
    note: str


class Practice(Model):
    id: str
    name: str
    horizon: Horizon
    effect: str
    protocol: str
    limitations: Optional[str]
    evidence: Evidence
    reference_ids: List[str]


class Reference(Model):
    id: str
    title: str
    authors: str
    year: Optional[int]
    journal: str
    url: Optional[str]
    access: Literal["abstract", "full_text", "metadata_only"]
    finding: str


class Actions(Model):
    emergency: List[str]
    season: List[str]
    strategic: List[str]


class Advice(Model):
    crop: Named
    soil: Named
    soil_fit: Literal["optimal", "risk", "neutral"]
    stage_warning: Optional[str]
    match: Literal["exact", "soil_only", "template"]
    evidence: Evidence
    risk_mechanism: str
    actions: Actions
    practices: List[Practice]
    references: List[Reference]
