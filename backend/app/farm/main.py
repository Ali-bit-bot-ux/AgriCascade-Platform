"""Пакет farm («Мои поля», код nispvl): отдельное приложение FastAPI, монтируется в app.main под /api/farm.

Отдельное приложение нужно, чтобы ответы farm сохранили собственный формат ошибок
(``{"detail": "<код или текст>"}``, на нём построены типы фронтенда nispvl) и не смешивались
с контрактом платформы (``{"detail": {"code", "message"}}``).
"""
from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .api.accounts import router as accounts_router
from .api.routes import router
from .config import get_settings
from .db import init_db
from .model.rules import get_rules

log = logging.getLogger("agricascade.farm")


def warm_up() -> None:
    """Прогрев при старте платформы: правила проверяются (ошибка в YAML останавливает запуск),
    каталог кэша и база создаются, просроченные демо-песочницы удаляются."""
    get_rules()
    get_settings().cache_dir.mkdir(parents=True, exist_ok=True)
    init_db()
    from .services.fields import cleanup_demo_users

    cleanup_demo_users(get_settings().demo_ttl_days)


def _printable(value: object) -> object:
    """Строка без одиночных суррогатов: их нельзя записать в UTF-8, и ответ об ошибке сам падал бы с 500."""
    return value.encode("utf-8", "replace").decode("utf-8") if isinstance(value, str) else value


async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    """Обычный список ошибок FastAPI, но без ``input`` и ``ctx``: в них возвращался бы введённый пароль."""
    detail = [{"type": e["type"], "loc": [_printable(p) for p in e["loc"]], "msg": _printable(e["msg"])}
              for e in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": detail})


def create_farm_app() -> FastAPI:
    # CORS задаёт внешнее приложение платформы (app.main): здесь он не дублируется.
    sub = FastAPI(
        title="Агро-Севооборот API (farm)",
        description="Инструмент поддержки решений по севообороту для Северного Казахстана. "
        "Окончательное решение принимает фермер.",
        version="0.1.0",
    )
    sub.add_exception_handler(RequestValidationError, _validation_error)  # type: ignore[arg-type]
    sub.include_router(router)
    sub.include_router(accounts_router)
    return sub
