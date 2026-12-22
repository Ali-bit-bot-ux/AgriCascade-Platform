"""Записывает по одному настоящему ответу каждой ручки в backend/examples/*.json (для фронтенда)."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from fastapi.testclient import TestClient

from app.main import create_app

OUT = ROOT / "backend" / "examples"
ADVICE = {"crop_id": "spring_wheat", "soil_id": "chestnut_dark_light", "lang": "ru"}
CASES = (
    ("health.json", "GET", "/api/health", None),
    ("catalog.json", "GET", "/api/catalog", None),
    ("signal_sko_2021.json", "GET", "/api/signal?region=sko&year=2021", None),
    ("signal_akmola_2024.json", "GET", "/api/signal?region=akmola&year=2024", None),
    ("time_machine.json", "GET", "/api/time-machine", None),
    ("validation.json", "GET", "/api/validation", None),
    ("advice_spring_wheat_chestnut_dark_light_ru.json", "POST", "/api/advice", ADVICE),
)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    client = TestClient(create_app())
    for name, method, url, payload in CASES:
        response = client.request(method, url, json=payload)
        response.raise_for_status()
        indent = None if name == "time_machine.json" else 2  # 640 точек: одной строкой
        (OUT / name).write_text(json.dumps(response.json(), ensure_ascii=False, indent=indent) + "\n", encoding="utf-8")
        print(name, len(response.content), "bytes")


if __name__ == "__main__":
    main()
