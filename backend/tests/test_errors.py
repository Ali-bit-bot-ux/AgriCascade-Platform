import json

import pytest


def _contract_error(status_body, expected_status, code=None):
    status, body = status_body
    assert status == expected_status, body
    assert set(body) == {"detail"}
    assert set(body["detail"]) == {"code", "message"}
    assert body["detail"]["code"] and body["detail"]["message"]
    text = json.dumps(body)
    assert "Traceback" not in text and ".py" not in text and "loc" not in body["detail"]
    if code:
        assert body["detail"]["code"] == code


@pytest.mark.parametrize("url,code", [
    ("/api/signal?region=nowhere&year=2021", "unknown_region"),
    ("/api/signal?region=SKO&year=2021", "unknown_region"),
    ("/api/signal?region=sko&year=2014", "unknown_year"),
    ("/api/signal?region=sko&year=2025", "unknown_year"),
    ("/api/signal?region=sko&year=2026", "unknown_year"),
    ("/api/signal?region=sko&year=abc", "invalid_input"),
    ("/api/signal?region=sko", "invalid_input"),
    ("/api/signal?year=2021", "invalid_input"),
    ("/api/signal", "invalid_input"),
])
def test_signal_bad_input_is_422(get_json, url, code):
    _contract_error(get_json(url), 422, code)


def test_unknown_route_is_404_in_contract_format(get_json):
    _contract_error(get_json("/api/nothing"), 404, "not_found")


def test_wrong_method_is_405_in_contract_format(post_json):
    _contract_error(post_json("/api/signal?region=sko&year=2021", {}), 405)


BASE = {"crop_id": "spring_wheat", "soil_id": "chestnut_dark_light", "lang": "ru"}


@pytest.mark.parametrize("payload,code", [
    ({**BASE, "crop_id": "nope"}, "unknown_crop"),
    ({**BASE, "soil_id": "nope"}, "unknown_soil"),
    ({**BASE, "crop_id": "Пшеница"}, "unknown_crop"),
    ({**BASE, "crop_id": "пшениц"}, "unknown_crop"),
    ({**BASE, "soil_id": "каштан"}, "unknown_soil"),
    ({**BASE, "crop_id": ""}, "unknown_crop"),
    ({**BASE, "lang": "en"}, "invalid_input"),
    ({"crop_id": "spring_wheat", "soil_id": "chestnut_dark_light"}, "invalid_input"),
    ({"crop_id": "spring_wheat", "lang": "ru"}, "invalid_input"),
    ({**BASE, "extra": 1}, "invalid_input"),
    ({**BASE, "stage_index": 99}, "unknown_stage"),
    ({**BASE, "stage_index": -1}, "invalid_input"),
    ({**BASE, "stage_index": "x"}, "invalid_input"),
    ({**BASE, "crop_id": 5}, "invalid_input"),
])
def test_advice_bad_input_is_422(post_json, payload, code):
    _contract_error(post_json("/api/advice", payload), 422, code)


def test_advice_malformed_body_is_422(client):
    response = client.post("/api/advice", content=b"{not json", headers={"content-type": "application/json"})
    assert response.status_code == 422
    assert set(response.json()["detail"]) == {"code", "message"}


def test_error_has_no_validation_internals(client):
    text = client.get("/api/signal?region=sko&year=abc").text
    assert "loc" not in text and "pydantic" not in text.lower()
