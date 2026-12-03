"""Типы почв поля: id из датасета ядра (core/dataset/soils.json), 7 штук. Свободный текст не принимается."""
from __future__ import annotations

from functools import lru_cache

from ..core import load_core
from ..errors import ApiError

LEGACY_NOTE = "Тип почвы (старая запись): "


@lru_cache(maxsize=1)
def soil_ids() -> tuple[str, ...]:
    try:
        return tuple(load_core().dataset.soils)
    except ApiError:  # ядро недоступно: допустимо только пустое значение
        return ()


def migrate_soil(soil: dict) -> dict:
    """Старый свободный текст в soil_type уходит в soil.notes (id не угадывается), soil_type становится пустым."""
    old = (soil.get("soil_type") or "").strip()
    if not old or old in soil_ids():
        return soil
    notes = (soil.get("notes") or "").strip()
    moved = LEGACY_NOTE + old
    if notes and moved not in notes:
        notes = notes + chr(10) + moved
    elif not notes:
        notes = moved
    return {**soil, "soil_type": "", "notes": notes}
