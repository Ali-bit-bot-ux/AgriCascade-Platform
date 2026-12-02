"""Настройки из окружения: CORE_DIR, CORS_ORIGINS (через запятую)."""

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Tuple

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CORS = ("http://localhost:3000", "http://127.0.0.1:3000")


@dataclass(frozen=True)
class Settings:
    core_dir: Path
    cors_origins: Tuple[str, ...]


def _origins(raw: str) -> Tuple[str, ...]:
    items = tuple(part.strip().rstrip("/") for part in raw.split(",") if part.strip())
    return items or DEFAULT_CORS


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    core_dir = Path(os.environ.get("CORE_DIR") or REPO_ROOT / "core").resolve()
    return Settings(core_dir=core_dir, cors_origins=_origins(os.environ.get("CORS_ORIGINS", "")))
