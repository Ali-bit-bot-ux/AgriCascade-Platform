"""Маршруты учётных записей, полей и сохранённых анализов."""
from __future__ import annotations

import asyncio
import sqlite3
import threading
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from ...errors import ApiError
from ...services.advice import build_advice
from .. import auth, db
from ..config import get_settings
from ..geometry import GeometryError, parse_field
from ..model.rules import RulesError
from ..schemas import AnalysisIn, BareSoilOut, FieldIn, FieldReportIn, LoginIn, ProfileIn, RegisterIn
from ..services import field_data
from ..services import fields as fs
from ..services import layers as layer_svc
from ..services.analysis import AnalysisError

router = APIRouter()


def _err(exc: Exception) -> HTTPException:
    if isinstance(exc, fs.NotFound):
        return HTTPException(404, detail=f"{exc}_not_found")
    if isinstance(exc, AnalysisError | layer_svc.LayerError):
        return HTTPException(503, detail=str(exc))
    return HTTPException(422, detail=str(exc))


HANDLED = (fs.NotFound, GeometryError, RulesError, ValueError, AnalysisError, layer_svc.LayerError)


# ---------------------------------------------------------------- auth
@router.post("/auth/register", status_code=201)
async def register(body: RegisterIn, response: Response, _: None = Depends(auth.require_csrf)) -> dict:
    if not get_settings().allow_registration:
        raise HTTPException(403, detail="registration_disabled")
    email = auth.validate_credentials(body.email, body.password)
    try:
        with db.connect() as conn:
            cur = conn.execute(
                "INSERT INTO users (email, name, farm_name, lang, password_hash, created_at) VALUES (?,?,?,?,?,?)",
                (email, body.name.strip(), body.farm_name.strip(), body.lang, auth.hash_password(body.password), db.now_iso()),
            )
            uid = cur.lastrowid
            row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
    except sqlite3.IntegrityError as exc:
        raise HTTPException(409, detail="email_taken") from exc
    auth.create_session(response, uid)
    return auth.public_user(dict(row))


@router.post("/auth/login")
async def login(body: LoginIn, response: Response, _: None = Depends(auth.require_csrf)) -> dict:
    email = body.email.strip().lower()
    auth.check_rate(email)
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ? AND is_demo = 0", (email,)).fetchone()
    # проверяем хэш даже для несуществующего адреса, чтобы время ответа не выдавало наличие учётной записи
    stored = row["password_hash"] if row else auth.hash_password("timing-equaliser")
    if not auth.verify_password(body.password, stored) or row is None:
        auth.record_failure(email)
        raise HTTPException(401, detail="invalid_credentials")
    auth.clear_failures(email)
    auth.create_session(response, row["id"])
    return auth.public_user(dict(row))


@router.post("/auth/logout")
async def logout(request: Request, response: Response, _: None = Depends(auth.require_csrf)) -> dict:
    auth.destroy_session(request, response)
    return {"status": "ok"}


@router.post("/auth/demo", status_code=201)
async def demo_login(request: Request, response: Response, _: None = Depends(auth.require_csrf)) -> dict:
    """Демо без регистрации: отдельная песочница с демо-полями (удаляется через несколько дней)."""
    settings = get_settings()
    fs.cleanup_demo_users(settings.demo_ttl_days)
    lang = request.query_params.get("lang", "ru")
    if lang not in ("ru", "kk", "en"):
        lang = "ru"
    try:
        user = await fs.create_demo_user(lang)
    except HANDLED as exc:
        raise _err(exc) from exc
    auth.create_session(response, user["id"])
    return auth.public_user(user)


@router.get("/auth/me")
async def me(user: dict = Depends(auth.current_user)) -> dict:
    return auth.public_user(user)


@router.put("/auth/me")
async def update_me(body: ProfileIn, user: dict = Depends(auth.authed)) -> dict:
    with db.connect() as conn:
        conn.execute(
            "UPDATE users SET name = ?, farm_name = ?, lang = ? WHERE id = ?",
            (body.name.strip(), body.farm_name.strip(), body.lang, user["id"]),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
    return auth.public_user(dict(row))


# ---------------------------------------------------------------- поля
@router.get("/fields")
async def fields_list(user: dict = Depends(auth.current_user)) -> dict:
    return {"fields": fs.list_fields(user["id"])}


@router.post("/fields", status_code=201)
async def fields_create(body: FieldIn, user: dict = Depends(auth.authed)) -> dict:
    try:
        return fs.create_field(user["id"], body)
    except HANDLED as exc:
        raise _err(exc) from exc


@router.get("/fields/{field_id}")
async def fields_get(field_id: int, user: dict = Depends(auth.current_user)) -> dict:
    try:
        return fs.get_field(user["id"], field_id)
    except HANDLED as exc:
        raise _err(exc) from exc


@router.put("/fields/{field_id}")
async def fields_update(field_id: int, body: FieldIn, user: dict = Depends(auth.authed)) -> dict:
    try:
        return fs.update_field(user["id"], field_id, body)
    except HANDLED as exc:
        raise _err(exc) from exc


@router.delete("/fields/{field_id}", status_code=204)
async def fields_delete(field_id: int, user: dict = Depends(auth.authed)) -> Response:
    try:
        fs.delete_field(user["id"], field_id)
    except HANDLED as exc:
        raise _err(exc) from exc
    return Response(status_code=204)


# ---------------------------------------------------------------- анализы
@router.get("/analyses")
async def analyses_recent(limit: int = 20, user: dict = Depends(auth.current_user)) -> dict:
    return {"analyses": fs.list_analyses(user["id"], limit=min(max(limit, 1), 100))}


@router.get("/fields/{field_id}/analyses")
async def analyses_list(field_id: int, user: dict = Depends(auth.current_user)) -> dict:
    try:
        fs.get_field(user["id"], field_id)
    except HANDLED as exc:
        raise _err(exc) from exc
    return {"analyses": fs.list_analyses(user["id"], field_id)}


@router.post("/fields/{field_id}/analyses", status_code=201)
async def analyses_create(field_id: int, body: AnalysisIn, user: dict = Depends(auth.authed)) -> dict:
    try:
        return await fs.create_analysis(user["id"], field_id, body)
    except HANDLED as exc:
        raise _err(exc) from exc


@router.get("/analyses/{analysis_id}")
async def analyses_get(analysis_id: int, user: dict = Depends(auth.current_user)) -> dict:
    try:
        return fs.get_analysis(user["id"], analysis_id)
    except HANDLED as exc:
        raise _err(exc) from exc


@router.delete("/analyses/{analysis_id}", status_code=204)
async def analyses_delete(analysis_id: int, user: dict = Depends(auth.authed)) -> Response:
    try:
        fs.delete_analysis(user["id"], analysis_id)
    except HANDLED as exc:
        raise _err(exc) from exc
    return Response(status_code=204)


# ---------------------------------------------------------------- данные поля: обзор, мониторинг, история, риски
@router.get("/fields/{field_id}/overview")
async def field_overview(field_id: int, user: dict = Depends(auth.current_user)) -> dict:
    """Анализ данных поля (как /api/field/analyze) для сохранённого поля; запускает фоновые загрузки."""
    try:
        f = fs.get_field(user["id"], field_id)
        return await field_data.overview(f)
    except HANDLED as exc:
        raise _err(exc) from exc


@router.get("/fields/{field_id}/monitoring")
async def field_monitoring(field_id: int, start: str | None = None, end: str | None = None,
                           user: dict = Depends(auth.current_user)) -> dict:
    for v in (start, end):
        if v is not None and not (len(v) == 7 and v[4] == "-" and v[:4].isdigit() and v[5:].isdigit()):
            raise HTTPException(422, detail="start/end must be YYYY-MM")
    try:
        f = fs.get_field(user["id"], field_id)
        return await field_data.monitoring(f, start, end)
    except HANDLED as exc:
        raise _err(exc) from exc


@router.get("/fields/{field_id}/bare-soil", response_model=BareSoilOut)
async def field_bare_soil(field_id: int, start_year: int | None = None, end_year: int | None = None,
                          user: dict = Depends(auth.current_user)) -> dict:
    """Часы голой почвы по месяцам. Форма ответа — docs/contracts/bare_soil.example.json."""
    try:
        f = fs.get_field(user["id"], field_id)
        return await field_data.bare_soil(f, start_year, end_year)
    except HANDLED as exc:
        raise _err(exc) from exc


@router.get("/fields/{field_id}/seasons")
async def field_seasons(field_id: int, user: dict = Depends(auth.current_user)) -> dict:
    try:
        f = fs.get_field(user["id"], field_id)
        return await field_data.seasons(f)
    except HANDLED as exc:
        raise _err(exc) from exc


@router.get("/fields/{field_id}/risk")
async def field_risk(field_id: int, user: dict = Depends(auth.current_user)) -> dict:
    try:
        f = fs.get_field(user["id"], field_id)
        return await field_data.risk(f)
    except HANDLED as exc:
        raise _err(exc) from exc


@router.get("/fields/{field_id}/suitability")
async def field_suitability(field_id: int, user: dict = Depends(auth.current_user)) -> dict:
    try:
        f = fs.get_field(user["id"], field_id)
        return await field_data.suitability(f)
    except HANDLED as exc:
        raise _err(exc) from exc


@router.get("/fields/{field_id}/layers/{kind}")
async def field_layer(field_id: int, kind: str, date: str | None = None, user: dict = Depends(auth.current_user)) -> dict:
    if kind not in layer_svc.KINDS:
        raise HTTPException(404, detail=f"unknown layer '{kind}'")
    try:
        f = fs.get_field(user["id"], field_id)
        return await layer_svc.build_layer_for_field(kind, parse_field(f["geometry"]), date)
    except HANDLED as exc:
        raise _err(exc) from exc


# ---------------------------------------------------------------- советы AgriCascade для почвы поля
@router.get("/fields/{field_id}/advice")
async def field_advice(field_id: int, crop_id: str, lang: Literal["ru", "kk"] = "ru",
                       user: dict = Depends(auth.current_user)) -> dict:
    """Советы ядра AgriCascade (app.services.advice) для почвы поля и выбранной культуры ядра."""
    try:
        f = fs.get_field(user["id"], field_id)
    except HANDLED as exc:
        raise _err(exc) from exc
    soil_type = f["soil"].get("soil_type") or ""
    if not soil_type:
        raise HTTPException(409, detail="soil_type_missing")
    try:
        return build_advice(crop_id, soil_type, None, lang).model_dump(mode="json")
    except ApiError as exc:
        raise HTTPException(exc.status, detail=exc.code) from exc


# ---------------------------------------------------------------- экспорт PDF и XLSX
REPORT_MEDIA = {"pdf": "application/pdf", "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}


async def _report_data(user: dict, field_id: int, analysis_id: int | None, settings: AnalysisIn | None = None):
    from ..services.report_data import gather

    f = fs.get_field(user["id"], field_id)
    info = {"name": f["name"], "farm_name": user.get("farm_name", ""), "notes": f["notes"], "soil": f["soil"],
            "history_is_scenario": f["history_is_scenario"]}
    if analysis_id is None:
        return await gather(fs.compare_request(f, settings or AnalysisIn()), info)
    saved = fs.get_analysis(user["id"], analysis_id)
    if saved["field_id"] != field_id:
        raise fs.NotFound("analysis")
    # поле могли изменить после расчёта: контур, область и история берутся из самого расчёта
    result = saved["result"]
    then = {**f, "geometry": result["field"]["geometry"], "region": result["field"]["region"], "history": result["history"]}
    return await gather(fs.compare_request(then, AnalysisIn(**saved["request"])), info, result)


_report_lock = threading.Lock()  # matplotlib.pyplot не рассчитан на несколько потоков


async def _report_response(data, lang: str, ext: str, variant: str | None = None) -> Response:
    """Отчёт готовится секунды: в отдельном потоке, чтобы остальные посетители не ждали."""

    def build() -> Response:
        with _report_lock:
            return _report_file(data, lang, ext, variant)

    return await asyncio.to_thread(build)


def _report_file(data, lang: str, ext: str, variant: str | None = None) -> Response:
    from .routes import report_filename

    if ext == "pdf":
        from ..report.pdf import build_report

        content = build_report(data, lang=lang, selected_variant_id=variant)
    else:
        from ..report.xlsx import build_workbook

        content = build_workbook(data, lang=lang)
    return Response(content, media_type=REPORT_MEDIA[ext],
                    headers={"Content-Disposition": f'attachment; filename="{report_filename(lang, ext)}"'})


@router.get("/fields/{field_id}/report.{ext}")
async def field_report(field_id: int, ext: Literal["pdf", "xlsx"], lang: str = "ru", analysis_id: int | None = None,
                       variant: str | None = None, user: dict = Depends(auth.current_user)) -> Response:
    """Отчёт по сохранённому расчёту (``analysis_id``) или по настройкам по умолчанию."""
    if lang not in ("ru", "kk", "en"):
        raise HTTPException(422, detail="lang must be ru, kk or en")
    try:
        data = await _report_data(user, field_id, analysis_id)
    except HANDLED as exc:
        raise _err(exc) from exc
    return await _report_response(data, lang, ext, variant)


@router.post("/fields/{field_id}/report.{ext}")
async def field_report_current(field_id: int, ext: Literal["pdf", "xlsx"], body: FieldReportIn,
                               user: dict = Depends(auth.authed)) -> Response:
    """Отчёт по текущим настройкам экрана: считает заново и ничего не сохраняет."""
    try:
        data = await _report_data(user, field_id, None, body)
    except HANDLED as exc:
        raise _err(exc) from exc
    return await _report_response(data, body.lang, ext)
