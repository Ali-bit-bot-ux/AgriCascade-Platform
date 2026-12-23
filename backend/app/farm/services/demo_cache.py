"""Общие для всех посетителей расчёты демо-полей.

Данные демо-полей не меняются, а открывают их все. Поэтому каждый расчёт с одинаковыми входами делается один раз
в день и берётся из памяти. Обычные поля сюда не попадают: их данные могут ещё загружаться."""
from __future__ import annotations

import asyncio
import json
import threading
from collections import OrderedDict
from collections.abc import Awaitable, Callable
from concurrent.futures import Future
from datetime import date
from typing import Any, TypeVar

from ..config import get_settings
from ..data_sources.base import is_demo_field
from ..geometry import GeometryError, parse_field

T = TypeVar("T")
MAX_ITEMS = 256
_results: OrderedDict[tuple, Any] = OrderedDict()
_running: dict[tuple, Future] = {}
_lock = threading.Lock()


def _is_demo(geometry: dict) -> bool:
    try:
        return is_demo_field(parse_field(geometry))
    except GeometryError:
        return False  # ошибку контура сообщит сам расчёт


def _unfinished(result: Any) -> bool:
    """Источник ещё загружается: такой ответ нельзя закреплять на весь день."""
    text = json.dumps(result, default=str)
    return '"status": "pending"' in text or '"status": "running"' in text


async def shared(name: str, geometry: dict, compute: Callable[[], Awaitable[T]], *inputs: Any) -> T:
    """``inputs`` — всё, от чего ещё зависит результат. Возвращённое значение менять нельзя: оно общее."""
    if not _is_demo(geometry):
        return await compute()
    settings = get_settings()
    key = (name, date.today(), settings.offline, str(settings.data_dir),
           json.dumps([geometry, *inputs], sort_keys=True, default=str))
    with _lock:
        if key in _results:
            _results.move_to_end(key)
            return _results[key]
        running = _running.get(key)
        if running is None:
            mine = _running[key] = Future()
    if running is not None:  # тот же расчёт уже идёт (например, прогрев при старте): ждём его, не блокируя сервер
        ok, result = await asyncio.shield(asyncio.wrap_future(running))
        return result if ok else await compute()
    ok, result = False, None
    try:
        result = await compute()
        ok = True
    finally:
        with _lock:
            _running.pop(key, None)
            if ok and not _unfinished(result):
                _results[key] = result
                while len(_results) > MAX_ITEMS:
                    _results.popitem(last=False)
        if not mine.cancelled():
            mine.set_result((ok, result))
    return result


def clear() -> None:
    with _lock:
        _results.clear()
