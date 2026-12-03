"""Пакет farm («Мои поля», код nispvl): отдельное приложение FastAPI, монтируется в app.main под /api/farm.

Отдельное приложение нужно, чтобы ответы farm сохранили собственный формат ошибок
(``{"detail": "<код или текст>"}``, на нём построены типы фронтенда nispvl) и не смешивались
с контрактом платформы (``{"detail": {"code", "message"}}``).
"""
from __future__ import annotations

import logging

from fastapi import FastAPI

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


def create_farm_app() -> FastAPI:
    # CORS задаёт внешнее приложение платформы (app.main): здесь он не дублируется.
    sub = FastAPI(
        title="Агро-Севооборот API (farm)",
        description="Инструмент поддержки решений по севообороту для Северного Казахстана. "
        "Окончательное решение принимает фермер.",
        version="0.1.0",
    )
    sub.include_router(router)
    sub.include_router(accounts_router)
    return sub
