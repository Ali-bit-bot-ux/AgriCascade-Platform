"""Общие фикстуры: клиент к приложению поверх настоящего core/ (офлайн)."""

import json
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

REPO = Path(__file__).resolve().parents[2]
CORE = REPO / "core"
PHASE12 = CORE / "data" / "processed" / "phase12"
DATASET = CORE / "dataset"

REGIONS = ("sko", "kostanay", "akmola", "pavlodar")
YEARS = tuple(range(2015, 2025))


def _no_constant(name: str) -> Any:
    raise AssertionError(f"недопустимая JSON-константа {name}")


@pytest.fixture(scope="session")
def client() -> TestClient:
    return TestClient(create_app())


@pytest.fixture(scope="session")
def get_json(client):
    """GET -> (status, тело); тело разбирается строго: NaN/Infinity запрещены."""

    def run(url: str):
        response = client.get(url)
        return response.status_code, json.loads(response.text, parse_constant=_no_constant)

    return run


@pytest.fixture(scope="session")
def post_json(client):
    def run(url: str, payload: Any):
        response = client.post(url, json=payload)
        return response.status_code, json.loads(response.text, parse_constant=_no_constant)

    return run


def load_dataset(name: str):
    return json.loads((DATASET / name).read_text(encoding="utf-8"))
