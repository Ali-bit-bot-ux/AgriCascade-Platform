"""Схемы ответов и запросов: ровно контракт docs/CONTRACT.md, лишних полей нет."""

from typing import Annotated, Literal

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
    risk_soil_ids: list[str]
    optimal_soil_ids: list[str]
    stages: list[Stage]


class Catalog(Model):
    regions: list[Region]
    years: tuple[int, int]
    soils: list[Soil]
    crops: list[Crop]


# --- signal -------------------------------------------------------------------
class Rule(Model):
    threshold: Num
    dekads: int
    window: tuple[str, str]


class SmaiRow(Model):
    period: int
    end: str
    median: Num | None
    p25: Num | None
    p75: Num | None
    n_points: int


class NdviRow(Model):
    start: str
    end: str
    median_z: Num | None
    p25_z: Num | None
    p75_z: Num | None
    n_points: int


class Precip(Model):
    may_june_mm: Num | None
    percentile_vs_other_years: Num | None
    below_p20: bool | None


class Alarm(Model):
    smai_share: Num
    smai_date: str | None
    ndvi_share: Num
    ndvi_date: str | None


class Outcome(Model):
    event_share: Num | None
    event: bool | None


class Point(Model):
    id: str
    lat: Num
    lon: Num
    smai_alarm: str | None
    ndvi_alarm: str | None
    event: bool | None


class Signal(Model):
    region: str
    year: int
    rule: Rule
    points_total: int
    smai: list[SmaiRow]
    ndvi: list[NdviRow]
    precip: Precip
    alarm: Alarm
    outcome: Outcome
    points: list[Point]
    verdict: Literal["warning", "watch", "calm"]


# --- validation ---------------------------------------------------------------
class Skill(Model):
    precision: Num | None
    recall: Num | None
    false_alarm_rate: Num | None
    youden: Num | None
    youden_ci: tuple[Num, Num] | None


class LeadDays(Model):
    median: Num | None
    ci: tuple[Num, Num] | None
    n: int | None
    n_events: int | None


class SecondTest(Model):
    """Повторная проверка опережения на более ранних сезонах (другой источник влажности почвы)."""
    years: tuple[int, int]
    median: Num
    ci: tuple[Num, Num]
    n: int
    n_events: int


class Validation(Model):
    points: int
    years: tuple[int, int]
    hypothesis_supported: bool
    smai: Skill
    precip: Skill
    lead_days: LeadDays
    second_test: SecondTest | None


# --- time machine -------------------------------------------------------------
class SeasonLead(Model):
    median: Num | None
    p25: Num | None
    p75: Num | None
    n: int
    earlier_share: Num | None


class SeasonStats(Model):
    points: int
    smai_alarms: int
    smai_share: Num
    smai_date: str | None
    ndvi_alarms: int
    ndvi_share: Num
    ndvi_date: str | None
    bad_points: int
    judged_points: int
    bad_share: Num | None
    false_alarms: int
    missed: int
    rain_share: Num | None
    lead: SeasonLead


class SeasonRegion(Model):
    region: str
    stats: SeasonStats


class SeasonPoint(Model):
    id: str
    region: str
    lat: Num
    lon: Num
    smai_alarm: str | None
    ndvi_alarm: str | None
    event: bool | None


class FirstPossible(Model):
    smai: str
    ndvi: str | None


class Season(Model):
    year: int
    window: tuple[str, str]
    first_possible: FirstPossible
    rain_date: str
    total: SeasonStats
    regions: list[SeasonRegion]
    points: list[SeasonPoint]


class SeasonRule(Model):
    threshold: Num
    dekads: int


class TimeMachine(Model):
    baseline: tuple[int, int]
    rule: SeasonRule
    seasons: list[Season]


# --- advice -------------------------------------------------------------------
class AdviceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    crop_id: str
    soil_id: str
    stage_index: int | None = Field(default=None, ge=0)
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
    limitations: str | None
    evidence: Evidence
    reference_ids: list[str]


class Reference(Model):
    id: str
    title: str
    authors: str
    year: int | None
    journal: str
    url: str | None
    access: Literal["abstract", "full_text", "metadata_only"]
    finding: str


class Actions(Model):
    emergency: list[str]
    season: list[str]
    strategic: list[str]


class Advice(Model):
    crop: Named
    soil: Named
    soil_fit: Literal["optimal", "risk", "neutral"]
    stage_warning: str | None
    match: Literal["exact", "soil_only", "template"]
    evidence: Evidence
    risk_mechanism: str
    actions: Actions
    practices: list[Practice]
    references: list[Reference]
