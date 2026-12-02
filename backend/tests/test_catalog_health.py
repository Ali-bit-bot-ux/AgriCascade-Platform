import json

from . import shapes
from .conftest import CORE, REGIONS, load_dataset


def test_health_matches_manifest_and_dataset(get_json):
    status, body = get_json("/api/health")
    assert status == 200
    shapes.health(body)
    assert body["dataset"] == {"soils": 7, "crops": 16, "practices": 17, "references": 20}
    manifest = json.loads((CORE / "MANIFEST.json").read_text(encoding="utf-8"))
    assert body["core_commit"] == manifest["source_commit"]


def test_catalog_contract_and_content(get_json):
    status, body = get_json("/api/catalog")
    assert status == 200
    shapes.catalog(body)
    assert [r["id"] for r in body["regions"]] == list(REGIONS)
    assert body["years"] == [2015, 2024]
    assert len(body["soils"]) == 7 and len(body["crops"]) == 16
    crops = {c["id"]: c for c in load_dataset("crops.json")}
    soils = {s["id"]: s for s in load_dataset("soils.json")}
    for soil in body["soils"]:
        raw = soils[soil["id"]]
        assert soil["name"] == {"ru": raw["name_ru"], "kk": raw["name_kk"]}
        assert soil["awc_mm_per_m"] == raw["available_water_capacity_mm_per_m"]
        assert soil["wrb"] == raw["wrb_classification"]
        assert soil["vulnerability"]["ru"] == raw["primary_vulnerability"]
        assert soil["vulnerability"]["kk"] == raw["primary_vulnerability_kk"]
    for crop in body["crops"]:
        raw = crops[crop["id"]]
        assert crop["name"] == {"ru": raw["name_ru"], "kk": raw["name_kk"]}
        assert crop["type"] == {"ru": raw["crop_type"], "kk": raw["crop_type_kk"]}
        assert crop["risk_soil_ids"] == raw["risk_soil_types"]
        assert crop["optimal_soil_ids"] == raw["optimal_soil_types"]
        assert [s["name"]["ru"] for s in crop["stages"]] == raw["critical_water_phases"]
        assert [s["name"]["kk"] for s in crop["stages"]] == raw["critical_water_phases_kk"]
        assert [s["index"] for s in crop["stages"]] == list(range(len(raw["critical_water_phases"])))
        assert set(crop["risk_soil_ids"]) | set(crop["optimal_soil_ids"]) <= set(soils)
