import pytest

from . import shapes
from .conftest import load_dataset

CROPS = {c["id"]: c for c in load_dataset("crops.json")}
SOILS = {s["id"]: s for s in load_dataset("soils.json")}
PRACTICES = {p["id"]: p for p in load_dataset("drought_practices.json")}
REFS = {r["id"]: r for r in load_dataset("references.json")}
MATRIX = load_dataset("soil_crop_mitigation_matrix.json")
EXACT = {(m["crop_id"], m["soil_id"]) for m in MATRIX}
SOIL_ONLY = {m["soil_id"] for m in MATRIX}
HORIZON = {"emergency_0_48h": "emergency", "seasonal_tactical": "season", "long_term_strategic": "strategic"}
PAIRS = [(c, s) for c in CROPS for s in SOILS]


def expected_match(crop_id, soil_id):
    if (crop_id, soil_id) in EXACT:
        return "exact"
    return "soil_only" if soil_id in SOIL_ONLY else "template"


def expected_fit(crop_id, soil_id):
    crop = CROPS[crop_id]
    if soil_id in crop["optimal_soil_types"]:
        return "optimal"
    return "risk" if soil_id in crop["risk_soil_types"] else "neutral"


def test_pair_count():
    assert len(PAIRS) == 112


@pytest.mark.parametrize("lang", ["ru", "kk"])
def test_all_112_pairs_give_valid_advice(post_json, lang):
    seen_matches = set()
    for crop_id, soil_id in PAIRS:
        status, body = post_json("/api/advice", {"crop_id": crop_id, "soil_id": soil_id, "lang": lang})
        assert status == 200, (crop_id, soil_id, body)
        shapes.advice(body)
        suffix = "kk" if lang == "kk" else "ru"
        assert body["crop"] == {"id": crop_id, "name": CROPS[crop_id][f"name_{suffix}"]}
        assert body["soil"] == {"id": soil_id, "name": SOILS[soil_id][f"name_{suffix}"]}
        assert body["soil_fit"] == expected_fit(crop_id, soil_id)
        assert body["match"] == expected_match(crop_id, soil_id)
        assert body["stage_warning"] is None
        seen_matches.add(body["match"])
        if body["match"] != "exact":
            assert body["evidence"]["level"] == "unverified"
        shown_ids = [p["id"] for p in body["practices"]]
        assert shown_ids and len(shown_ids) == len(set(shown_ids))
        cited = []
        for practice in body["practices"]:
            raw = PRACTICES[practice["id"]]
            assert practice["horizon"] == HORIZON[raw["action_horizon"]]
            assert practice["reference_ids"] == raw.get("reference_ids", [])
            assert practice["evidence"]["level"] == raw["evidence"]
            assert practice["effect"] == (raw.get(f"estimated_water_saving_percent_{suffix}")
                                          or raw["estimated_water_saving_percent"])
            cited.extend(r for r in practice["reference_ids"] if r not in cited)
        assert sorted(r["id"] for r in body["references"]) == sorted(cited)
        assert len({r["id"] for r in body["references"]}) == len(body["references"])
        for ref in body["references"]:
            raw_ref = REFS[ref["id"]]
            assert ref["title"] == raw_ref["title"] and ref["year"] == raw_ref["year"]
            assert ref["access"] == raw_ref["access"]
            assert ref["url"] == (raw_ref["url"] or f"https://doi.org/{raw_ref['doi']}")
            assert ref["finding"] == (raw_ref["key_findings_kk"] if lang == "kk" else raw_ref["key_findings"])
    assert seen_matches == {"exact", "soil_only", "template"}


def test_exact_pair_uses_matrix_scenario(post_json):
    _, body = post_json("/api/advice", {"crop_id": "spring_wheat", "soil_id": "chestnut_dark_light", "lang": "ru"})
    entry = next(m for m in MATRIX if m["crop_id"] == "spring_wheat" and m["soil_id"] == "chestnut_dark_light")
    assert body["match"] == "exact"
    assert body["risk_mechanism"] == entry["drought_risk_mechanism"]
    assert body["actions"]["emergency"] == entry["emergency_actions_0_48h"]
    assert body["actions"]["season"] == entry["seasonal_tactical_actions"]
    assert body["actions"]["strategic"] == entry["long_term_strategic_actions"]
    assert [p["id"] for p in body["practices"]] == entry["recommended_practice_ids"]
    assert body["evidence"]["level"] == entry["evidence"]


def test_kazakh_differs_from_russian(post_json):
    payload = {"crop_id": "sunflower", "soil_id": "chernozem_southern_ordinary"}
    _, ru = post_json("/api/advice", {**payload, "lang": "ru"})
    _, kk = post_json("/api/advice", {**payload, "lang": "kk"})
    assert ru["crop"]["name"] != kk["crop"]["name"]
    assert ru["risk_mechanism"] != kk["risk_mechanism"]
    assert ru["actions"]["emergency"] != kk["actions"]["emergency"]


def test_every_stage_gives_warning_of_that_stage(post_json):
    for crop_id, crop in CROPS.items():
        for index, phase in enumerate(crop["critical_water_phases"]):
            for lang, phases in (("ru", crop["critical_water_phases"]), ("kk", crop["critical_water_phases_kk"])):
                _, body = post_json("/api/advice", {"crop_id": crop_id, "soil_id": "chestnut_dark_light",
                                                    "stage_index": index, "lang": lang})
                assert phases[index] in body["stage_warning"], (crop_id, index, lang)


def test_stage_index_zero_is_a_real_stage(post_json):
    _, body = post_json("/api/advice", {"crop_id": "spring_wheat", "soil_id": "chestnut_dark_light",
                                        "stage_index": 0, "lang": "ru"})
    assert body["stage_warning"] and "кущение" in body["stage_warning"]


def test_stage_null_is_same_as_absent(post_json):
    base = {"crop_id": "spring_wheat", "soil_id": "chestnut_dark_light", "lang": "ru"}
    assert post_json("/api/advice", base) == post_json("/api/advice", {**base, "stage_index": None})


def test_risk_soil_is_flagged(post_json):
    _, body = post_json("/api/advice", {"crop_id": "spring_wheat", "soil_id": "sandy_arenosol", "lang": "ru"})
    assert body["soil_fit"] == "risk" and body["match"] == "exact"
