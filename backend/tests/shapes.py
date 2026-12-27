"""Ожидаемые формы ответов по docs/CONTRACT.md: ровно эти ключи, ничего лишнего."""

from collections.abc import Iterable
from datetime import date
from typing import Any

I18N = {"ru", "kk"}
EVIDENCE_KEYS = {"level", "label", "note"}
EVIDENCE_LEVELS = {"literature", "partial", "unverified"}


def keys(obj: Any, expected: Iterable[str]) -> None:
    assert isinstance(obj, dict), obj
    assert set(obj) == set(expected), f"ключи {sorted(obj)} != {sorted(expected)}"


def is_date(value: Any, nullable: bool = False) -> None:
    if value is None:
        assert nullable
        return
    assert isinstance(value, str) and len(value) == 10
    date.fromisoformat(value)


def is_num(value: Any, nullable: bool = False) -> None:
    if value is None:
        assert nullable
        return
    assert isinstance(value, (int, float)) and not isinstance(value, bool)


def i18n(obj: Any) -> None:
    keys(obj, I18N)
    assert all(isinstance(v, str) and v for v in obj.values())


def evidence(obj: Any) -> None:
    keys(obj, EVIDENCE_KEYS)
    assert obj["level"] in EVIDENCE_LEVELS
    assert isinstance(obj["label"], str) and obj["label"]
    assert isinstance(obj["note"], str)


def health(body: Any) -> None:
    keys(body, {"status", "core_commit", "dataset"})
    assert body["status"] == "ok"
    assert len(body["core_commit"]) == 40
    keys(body["dataset"], {"soils", "crops", "practices", "references"})


def catalog(body: Any) -> None:
    keys(body, {"regions", "years", "soils", "crops"})
    for region in body["regions"]:
        keys(region, {"id", "name"})
        i18n(region["name"])
    for soil in body["soils"]:
        keys(soil, {"id", "name", "wrb", "awc_mm_per_m", "vulnerability"})
        i18n(soil["name"])
        i18n(soil["vulnerability"])
        is_num(soil["awc_mm_per_m"])
    for crop in body["crops"]:
        keys(crop, {"id", "name", "type", "risk_soil_ids", "optimal_soil_ids", "stages"})
        i18n(crop["name"])
        i18n(crop["type"])
        for stage in crop["stages"]:
            keys(stage, {"index", "name"})
            i18n(stage["name"])


def signal(body: Any) -> None:
    keys(body, {"region", "year", "rule", "points_total", "smai", "ndvi", "precip", "alarm",
                "outcome", "points", "verdict"})
    keys(body["rule"], {"threshold", "dekads", "window"})
    assert len(body["rule"]["window"]) == 2
    for item in body["rule"]["window"]:
        is_date(item)
    for row in body["smai"]:
        keys(row, {"period", "end", "median", "p25", "p75", "n_points"})
        is_date(row["end"])
        for k in ("median", "p25", "p75"):
            is_num(row[k], nullable=True)
    for row in body["ndvi"]:
        keys(row, {"start", "end", "median_z", "p25_z", "p75_z", "n_points"})
        is_date(row["start"])
        is_date(row["end"])
        for k in ("median_z", "p25_z", "p75_z"):
            is_num(row[k], nullable=True)
    keys(body["precip"], {"may_june_mm", "percentile_vs_other_years", "below_p20"})
    keys(body["alarm"], {"smai_share", "smai_date", "ndvi_share", "ndvi_date"})
    is_date(body["alarm"]["smai_date"], nullable=True)
    is_date(body["alarm"]["ndvi_date"], nullable=True)
    keys(body["outcome"], {"event_share", "event"})
    for point in body["points"]:
        keys(point, {"id", "lat", "lon", "smai_alarm", "ndvi_alarm", "event"})
        is_date(point["smai_alarm"], nullable=True)
        is_date(point["ndvi_alarm"], nullable=True)
        assert point["event"] is None or isinstance(point["event"], bool)
    assert body["verdict"] in {"warning", "watch", "calm"}


def validation(body: Any) -> None:
    keys(body, {"points", "years", "hypothesis_supported", "smai", "precip", "lead_days", "second_test"})
    keys(body["smai"], {"precision", "recall", "false_alarm_rate", "youden", "youden_ci"})
    keys(body["precip"], {"precision", "recall", "false_alarm_rate", "youden", "youden_ci"})
    keys(body["lead_days"], {"median", "ci", "n", "n_events"})
    keys(body["second_test"], {"years", "median", "ci", "n", "n_events"})
    assert isinstance(body["hypothesis_supported"], bool)


def advice(body: Any) -> None:
    keys(body, {"crop", "soil", "soil_fit", "stage_warning", "match", "evidence", "risk_mechanism",
                "actions", "practices", "references"})
    keys(body["crop"], {"id", "name"})
    keys(body["soil"], {"id", "name"})
    assert body["soil_fit"] in {"optimal", "risk", "neutral"}
    assert body["match"] in {"exact", "soil_only", "template"}
    assert body["stage_warning"] is None or isinstance(body["stage_warning"], str)
    evidence(body["evidence"])
    keys(body["actions"], {"emergency", "season", "strategic"})
    for items in body["actions"].values():
        assert items and all(isinstance(i, str) and i for i in items)
    for practice in body["practices"]:
        keys(practice, {"id", "name", "horizon", "effect", "protocol", "limitations", "evidence",
                        "reference_ids"})
        assert practice["horizon"] in {"emergency", "season", "strategic"}
        evidence(practice["evidence"])
    for ref in body["references"]:
        keys(ref, {"id", "title", "authors", "year", "journal", "url", "access", "finding"})
        is_num(ref["year"], nullable=True)
        assert ref["access"] in {"abstract", "full_text", "metadata_only"}


def not_none(value: Any | None) -> Any:
    assert value is not None
    return value
