"""Данные сохранённого поля для экранов. Для демо-полей результат общий (см. demo_cache)."""
from __future__ import annotations

from ..data_sources.base import demo_field_records
from . import bare_soil as bare_soil_svc
from . import fields as fs
from . import monitoring as mon
from .analysis import analyze
from .demo_cache import shared


async def overview(f: dict) -> dict:
    async def compute() -> dict:
        return (await analyze(f["geometry"], f["region"], start_jobs=True)).response

    return await shared("overview", f["geometry"], compute, f["region"])


async def monitoring(f: dict, start: str | None = None, end: str | None = None) -> dict:
    return await shared("monitoring", f["geometry"], lambda: mon.monitoring(f["geometry"], f["region"], start, end),
                        f["region"], start, end)


async def seasons(f: dict) -> dict:
    return await shared("seasons", f["geometry"], lambda: mon.seasons(f["geometry"], f["region"]), f["region"])


async def risk(f: dict) -> dict:
    return await shared("risk", f["geometry"], lambda: mon.risk(f["geometry"], f["region"]), f["region"])


async def suitability(f: dict) -> dict:
    return await shared("suitability", f["geometry"],
                        lambda: mon.suitability(f["geometry"], f["region"], f["history"]), f["region"], f["history"])


async def bare_soil(f: dict, start_year: int | None = None, end_year: int | None = None) -> dict:
    result = await shared("bare-soil", f["geometry"],
                          lambda: bare_soil_svc.bare_soil(f["id"], f["geometry"], start_year, end_year, region=f["region"]),
                          f["region"], start_year, end_year)
    return {**result, "field_id": f["id"]}  # номер поля у каждого посетителя свой


async def prepare_demo() -> None:
    """Прогрев при старте сервера: всё, что открывают на показе."""
    for rec in demo_field_records():
        await fs.demo_analysis(rec)
        f = {**{k: rec[k] for k in ("geometry", "region", "history")}, "id": 0}
        for load in (overview, risk, seasons, bare_soil):
            await load(f)
