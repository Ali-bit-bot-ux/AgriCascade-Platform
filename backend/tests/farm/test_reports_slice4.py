"""Срез 4: отчёты по текущим настройкам и по сохранённому расчёту, SMAP 2025+, свои веса, без внутренних кодов."""
from __future__ import annotations

import io
import re

import pytest
from app.farm import auth
from app.farm.analytics.smap_policy import BIAS_FROM_YEAR
from app.farm.config import get_settings
from app.farm.data_sources.base import demo_field_record
from app.farm.report.pdf import strings
from app.farm.report.xlsx import L
from app.main import app
from fastapi.testclient import TestClient
from openpyxl import load_workbook
from pypdf import PdfReader

pytestmark = pytest.mark.skipif(demo_field_record() is None, reason="нет data/demo")
H = {"X-Requested-With": "agro"}
P = "/api/farm"
WEIGHTS = {"soil": 5, "water": 0, "income": 0, "risk": 0}


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    s = get_settings()
    old = (s.db_path, s.offline)
    s.db_path, s.offline = tmp_path_factory.mktemp("db") / "t.db", True
    auth._failed.clear()
    with TestClient(app) as c:
        assert c.post(f"{P}/auth/register", json={"email": "r@example.org", "password": "correct horse 1"}, headers=H).status_code == 201
        yield c
    s.db_path, s.offline = old


def field_body(**kw):
    demo = demo_field_record()
    return {"name": "Поле отчёта", "region": "akmola", "geometry": demo["geometry"], "history": demo["history"],
            "soil": {"texture": "clay_loam", "humus_pct": 4.1}, **kw}


@pytest.fixture(scope="module")
def fid(client):
    return client.post(f"{P}/fields", json=field_body(), headers=H).json()["id"]


def text_of(response) -> str:
    assert response.status_code == 200, response.text[:300]
    text = "".join(p.extract_text() for p in PdfReader(io.BytesIO(response.content)).pages)
    return re.sub(r"\s+", " ", text)


@pytest.fixture(scope="module")
def current_pdf(client, fid):
    return client.post(f"{P}/fields/{fid}/report.pdf", json={"weights": WEIGHTS, "horizon_years": 3, "lang": "ru"}, headers=H)


@pytest.fixture(scope="module")
def current_xlsx(client, fid):
    r = client.post(f"{P}/fields/{fid}/report.xlsx", json={"weights": WEIGHTS, "horizon_years": 3, "lang": "ru"}, headers=H)
    assert r.status_code == 200
    return load_workbook(io.BytesIO(r.content))


def test_current_report_uses_the_settings_and_saves_nothing(client, fid, current_pdf):
    text = text_of(current_pdf)
    assert "почва 100 %, вода 0 %" in text
    assert "свои веса" in text and "Свои веса" in text  # и в выводах, и в объяснении варианта
    assert "Максимальный доход" not in text
    assert client.get(f"{P}/fields/{fid}/analyses").json()["analyses"] == []
    assert current_pdf.headers["content-disposition"] == 'attachment; filename="agricascade-report-ru.pdf"'


def test_pdf_has_smap_note_brand_and_no_internal_codes(current_pdf):
    text = text_of(current_pdf)
    assert strings("ru")["smap_bias_note"].split(".")[0] in text
    assert "AgriCascade" in text and "nispvl" in text
    assert "Севооборот " not in text.split("Краткие выводы")[0].replace("Отчёт по севообороту", "")
    for code in ("crops.", "kzt_", "_t_ha", "clay_loam", "assumption;", "HTTP 403"):
        assert code not in text, code


def test_report_needs_csrf_and_known_format(client, fid):
    assert client.post(f"{P}/fields/{fid}/report.pdf", json={}).status_code == 403
    assert client.post(f"{P}/fields/{fid}/report.docx", json={}, headers=H).status_code == 422
    assert client.post(f"{P}/fields/{fid}/report.pdf", json={"weights": {**WEIGHTS, "soil": 0}}, headers=H).status_code == 422


def test_xlsx_average_excludes_biased_smap_years(current_xlsx):
    ws = current_xlsx[L["ru"]["s4"][:31]]
    rows = {r[0].value: r for r in ws.iter_rows()}
    formula = rows[L["ru"]["average"]][10].value
    assert "AVERAGEIFS" in formula and f'"<{BIAS_FROM_YEAR}"' in formula
    assert rows[2025][10].font.italic and not rows[2020][10].font.italic
    assert strings("ru")["smap_bias_note"] in rows
    assert strings("ru")["smap_bias_note"] in {r[0].value for r in current_xlsx[L["ru"]["s2"][:31]].iter_rows()}


def test_xlsx_shows_names_instead_of_codes(current_xlsx):
    values = {c.value for name in current_xlsx.sheetnames for r in current_xlsx[name].iter_rows() for c in r if isinstance(c.value, str)}
    assert not values & {"custom", "low", "medium", "wheat_mono", "assumption", "preliminary", "agronomist_review"}
    assert "свои веса" in values


def test_saved_report_repeats_the_saved_numbers_after_the_field_changed(client):
    fid = client.post(f"{P}/fields", json=field_body(name="Меняется"), headers=H).json()["id"]
    saved = client.post(f"{P}/fields/{fid}/analyses", json={"title": "До правки"}, headers=H).json()
    lentils = [{"year": y, "crop": "lentil"} for y in range(2023, 2027)]
    assert client.put(f"{P}/fields/{fid}", json=field_body(name="Меняется", history=lentils), headers=H).status_code == 200
    r = client.get(f"{P}/fields/{fid}/report.xlsx", params={"analysis_id": saved["id"], "lang": "en"})
    wb = load_workbook(io.BytesIO(r.content))
    ws = wb["Crop Rotation Comparison"]
    for i, v in enumerate(saved["result"]["variants"], start=2):
        assert ws[f"L{i}"].value == v["economics"]["revenue_kzt_ha"]
    history = next(r[1].value for r in wb["Field Overview"].iter_rows() if r[0].value == "Crop history")
    assert "entil" not in history


def test_selected_variant_is_not_called_the_best(client, fid):
    text = text_of(client.get(f"{P}/fields/{fid}/report.pdf", params={"variant": "wheat_mono"}))
    assert "Показан выбранный вами сценарий «Как сейчас: пшеница»" in text
    assert "«Как сейчас: пшеница» получил" not in text
