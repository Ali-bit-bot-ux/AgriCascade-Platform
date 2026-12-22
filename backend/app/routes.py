"""Маршруты /api: тонкий слой над сервисами."""

from fastapi import APIRouter, Query

from .schemas import (
    Advice,
    AdviceRequest,
    Catalog,
    Health,
    Signal,
    TimeMachine,
    Validation,
)
from .services.advice import build_advice
from .services.catalog import build_catalog, build_health
from .services.signal import build_signal
from .services.time_machine import build_time_machine
from .services.validation import build_validation

router = APIRouter(prefix="/api")


@router.get("/health", response_model=Health)
def health() -> Health:
    return build_health()


@router.get("/catalog", response_model=Catalog)
def catalog() -> Catalog:
    return build_catalog()


@router.get("/signal", response_model=Signal)
def signal(region: str = Query(...), year: int = Query(...)) -> Signal:
    return build_signal(region, year)


@router.get("/validation", response_model=Validation)
def validation() -> Validation:
    return build_validation()


@router.get("/time-machine", response_model=TimeMachine)
def time_machine() -> TimeMachine:
    return build_time_machine()


@router.post("/advice", response_model=Advice)
def advice(request: AdviceRequest) -> Advice:
    return build_advice(request.crop_id, request.soil_id, request.stage_index, request.lang)
