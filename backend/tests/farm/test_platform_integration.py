"""Срез 2: farm внутри платформы — монтирование, формат ошибок, CSRF, cookie, изоляция, sko, soil_type, советы."""
from __future__ import annotations

import sqlite3

import pytest
from app.farm import auth
from app.farm.config import get_settings
from app.farm.data_sources.base import demo_field_record
from app.main import app
from fastapi.testclient import TestClient

pytestmark = pytest.mark.skipif(demo_field_record() is None, reason="нет data/demo")
H = {"X-Requested-With": "agro"}
P = "/api/farm"


@pytest.fixture
def env(tmp_path, monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "db_path", tmp_path / "t.db")
    monkeypatch.setattr(s, "offline", True)
    auth._failed.clear()
    return tmp_path / "t.db"


def body(**kw):
    demo = demo_field_record()
    base = {"name": "Поле", "region": "akmola", "geometry": demo["geometry"],
            "history": [{"year": y, "crop": "wheat"} for y in range(2022, 2027)], "soil": {}}
    return {**base, **kw}


def register(c, email="a@example.org"):
    r = c.post(f"{P}/auth/register", json={"email": email, "password": "correct horse 1"}, headers=H)
    assert r.status_code == 201, r.text
    return r


def make_field(c, **kw):
    r = c.post(f"{P}/fields", json=body(**kw), headers=H)
    assert r.status_code == 201, r.text
    return r.json()


# ---------------------------------------------------------------- сосуществование двух API
def test_platform_and_farm_error_formats_coexist(env):
    with TestClient(app) as c:
        plat = c.get("/api/signal", params={"region": "nowhere", "year": 2021})
        assert plat.status_code == 422 and set(plat.json()["detail"]) == {"code", "message"}
        assert c.get("/api/health").json()["status"] == "ok"
        assert c.get("/api/catalog").status_code == 200
        farm = c.get(f"{P}/auth/me")
        assert farm.status_code == 401 and farm.json() == {"detail": "not_authenticated"}
        miss = c.get(f"{P}/no-such-route")
        assert miss.status_code == 404 and isinstance(miss.json()["detail"], str)
        assert c.get("/api/no-such-route").json()["detail"]["code"] == "not_found"
        assert c.get(f"{P}/health").json()["offline"] is True


def test_farm_routes_are_not_served_without_prefix(env):
    with TestClient(app) as c:
        assert c.get("/api/auth/me").status_code == 404
        assert c.get("/api/fields").status_code == 404


# ---------------------------------------------------------------- CSRF и cookie
def test_csrf_header_required_for_mutations(env):
    with TestClient(app) as c:
        r = c.post(f"{P}/auth/register", json={"email": "x@example.org", "password": "correct horse 1"})
        assert r.status_code == 403 and r.json()["detail"] == "csrf_header_missing"
        register(c)
        assert c.post(f"{P}/fields", json=body()).status_code == 403
        assert c.post(f"{P}/fields", json=body(), headers={"X-Requested-With": "other"}).status_code == 403
        assert c.post(f"{P}/auth/logout").status_code == 403
        assert c.post(f"{P}/fields", json=body(), headers=H).status_code == 201


def test_session_cookie_flags(env):
    with TestClient(app) as c:
        r = register(c)
    cookie = r.headers["set-cookie"].lower()
    assert "agro_session=" in cookie and "httponly" in cookie and "samesite=lax" in cookie and "path=/" in cookie
    assert "domain=" not in cookie


# ---------------------------------------------------------------- изоляция пользователей
def test_users_are_isolated_including_advice(env):
    with TestClient(app) as a, TestClient(app) as b:
        register(a, "a@example.org")
        register(b, "b@example.org")
        fid = make_field(a, soil={"soil_type": "chestnut_dark_light"})["id"]
        assert b.get(f"{P}/fields").json() == {"fields": []}
        for path in ("", "/overview", "/monitoring", "/seasons", "/risk", "/suitability", "/bare-soil", "/analyses",
                     "/layers/ndvi", "/report.pdf", "/report.xlsx"):
            assert b.get(f"{P}/fields/{fid}{path}").status_code == 404, path
        assert b.get(f"{P}/fields/{fid}/advice", params={"crop_id": "spring_wheat"}).status_code == 404
        assert b.put(f"{P}/fields/{fid}", json=body(), headers=H).status_code == 404
        assert b.delete(f"{P}/fields/{fid}", headers=H).status_code == 404
        assert a.get(f"{P}/fields/{fid}").status_code == 200


def test_validation_errors_do_not_echo_input(env):
    with TestClient(app) as c:
        r = c.post(f"{P}/auth/login", json={"password": "my-secret-value"}, headers=H)
        assert r.status_code == 422
        assert r.json()["detail"][0]["loc"] == ["body", "email"]
        assert "my-secret-value" not in r.text


def test_lone_surrogate_in_body_is_a_client_error(env):
    with TestClient(app, raise_server_exceptions=False) as c:
        r = c.post(f"{P}/auth/login", content=b'{"email": "a\\ud800", "password": "x"}',
                   headers={**H, "Content-Type": "application/json"})
        assert r.status_code == 422


# ---------------------------------------------------------------- регион sko
def test_legacy_region_is_read_as_sko(env):
    with TestClient(app) as c:
        register(c)
        f = make_field(c, region="north_kazakhstan")
        assert f["region"] == "sko"
        cfg = c.get(f"{P}/config").json()
        ids = [r["id"] for r in cfg["regions"]]
        assert "sko" in ids and "pavlodar" in ids and "north_kazakhstan" not in ids
        # старая запись в базе читается как sko
        with sqlite3.connect(env) as conn:
            conn.execute("UPDATE fields SET region = 'north_kazakhstan'")
        assert c.get(f"{P}/fields/{f['id']}").json()["region"] == "sko"
        assert c.get(f"{P}/fields").json()["fields"][0]["region"] == "sko"
        assert c.get(f"{P}/fields/{f['id']}/overview").json()["field"]["region"] == "sko"


def test_legacy_region_in_request_for_analysis(env):
    with TestClient(app) as c:
        demo = demo_field_record()
        r = c.post(f"{P}/field/analyze", json={"geometry": demo["geometry"], "region": "north_kazakhstan",
                                               "history": demo["history"]})
        assert r.status_code == 200 and r.json()["field"]["region"] == "sko"


def test_pavlodar_field_can_be_analysed(env):
    with TestClient(app) as c:
        demo = demo_field_record()
        r = c.post(f"{P}/field/analyze", json={"geometry": demo["geometry"], "region": "pavlodar",
                                               "history": demo["history"]})
        assert r.status_code == 200
        ref = r.json()["region_reference"]
        assert ref["presowing_stock_mm"] == 120 and 100 < ref["season_precip_mm"] < 250


# ---------------------------------------------------------------- soil_type и советы
def test_soil_type_must_be_core_id_or_empty(env):
    with TestClient(app) as c:
        register(c)
        assert c.post(f"{P}/fields", json=body(soil={"soil_type": "чернозём южный"}), headers=H).status_code == 422
        assert make_field(c, soil={"soil_type": ""})["soil"]["soil_type"] == ""
        assert make_field(c, soil={"soil_type": "sandy_arenosol"})["soil"]["soil_type"] == "sandy_arenosol"


def test_old_free_text_soil_type_moves_to_notes_and_is_not_guessed(env):
    import json
    with TestClient(app) as c:
        register(c)
        fid = make_field(c, soil={"notes": "рН замерен 2021"})["id"]
        with sqlite3.connect(env) as conn:
            conn.execute("UPDATE fields SET soil = ?", (json.dumps({"soil_type": "каштановая", "notes": "рН замерен 2021"}),))
        soil = c.get(f"{P}/fields/{fid}").json()["soil"]
        assert soil["soil_type"] == ""
        assert "каштановая" in soil["notes"] and "рН замерен 2021" in soil["notes"]
        assert c.get(f"{P}/fields/{fid}/advice", params={"crop_id": "spring_wheat"}).status_code == 409


def test_advice_for_field_soil(env):
    with TestClient(app) as c:
        register(c)
        empty = make_field(c)["id"]
        r = c.get(f"{P}/fields/{empty}/advice", params={"crop_id": "spring_wheat", "lang": "kk"})
        assert r.status_code == 409 and r.json()["detail"] == "soil_type_missing"
        fid = make_field(c, soil={"soil_type": "chestnut_dark_light"})["id"]
        r = c.get(f"{P}/fields/{fid}/advice", params={"crop_id": "spring_wheat", "lang": "ru"})
        assert r.status_code == 200
        out = r.json()
        direct = TestClient(app).post("/api/advice", json={"crop_id": "spring_wheat", "soil_id": "chestnut_dark_light",
                                                           "lang": "ru"}).json()
        assert out == direct  # тот же build_advice, что у POST /api/advice
        assert c.get(f"{P}/fields/{fid}/advice", params={"crop_id": "nonsense"}).json()["detail"] == "unknown_crop"
        assert c.get(f"{P}/fields/{fid}/advice").status_code == 422  # crop_id обязателен
        assert c.get(f"{P}/fields/{fid}/advice", params={"crop_id": "spring_wheat", "lang": "en"}).status_code == 422
