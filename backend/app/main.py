"""Приложение FastAPI. Запуск: uvicorn app.main:app --host 127.0.0.1 --port 8010 (из backend/)."""

import asyncio
import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .errors import ApiError, install_handlers
from .farm.db import close_keepers
from .farm.main import create_farm_app
from .farm.main import warm_up as farm_warm_up
from .farm.services.field_data import prepare_demo
from .routes import router
from .services.catalog import REGION_IDS
from .services.signal_data import raw_frames, region_data
from .services.time_machine import build_time_machine
from .settings import get_settings

log = logging.getLogger("agricascade")


def _warm_up_slow() -> None:
    """Долгие расчёты для показа: демо-поля (первыми, их открывают сразу) и «Машина времени»."""
    try:
        asyncio.run(prepare_demo())
    except Exception:  # прогрев не должен ронять сервер: демо посчитается по запросу
        log.warning("demo warm-up failed", exc_info=True)
    try:
        build_time_machine()
    except ApiError:
        pass  # нет данных: ручка сама ответит 503


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Прогрев: parquet читается один раз при старте. Если данных нет, сервер всё равно стартует (503 по запросу)."""
    try:
        raw_frames()
        for region in REGION_IDS:
            region_data(region)
    except ApiError:
        pass
    farm_warm_up()
    # Около 10 секунд расчёта: в фоне, чтобы сервер начал отвечать сразу.
    threading.Thread(target=_warm_up_slow, name="warm-up", daemon=True).start()
    yield
    close_keepers()


def create_app() -> FastAPI:
    app = FastAPI(title="AgriCascade Platform API", version="0.1.0", lifespan=lifespan)
    app.add_middleware(CORSMiddleware, allow_origins=list(get_settings().cors_origins),
                       allow_methods=["GET", "POST", "OPTIONS"], allow_headers=["Content-Type"])
    install_handlers(app)
    app.include_router(router)
    # «Мои поля» (nispvl): своё приложение со своим форматом ошибок, см. app/farm/main.py
    app.mount("/api/farm", create_farm_app())
    return app


app = create_app()
