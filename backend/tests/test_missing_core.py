"""Нет ядра: сервер стартует и отвечает 503 в формате контракта, без путей наружу."""
import os
import subprocess
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
CODE = """
from fastapi.testclient import TestClient
from app.main import app
with TestClient(app, raise_server_exceptions=False) as c:
    for path in ("/api/health", "/api/catalog", "/api/signal?region=sko&year=2021", "/api/time-machine"):
        r = c.get(path)
        print(r.status_code, r.json()["detail"]["code"], "CORE_MARK" in r.text)
    print(c.get("/api/validation").status_code)  # числа проверки лежат вне ядра
"""


def test_missing_core_returns_503(tmp_path):
    env = dict(os.environ, CORE_DIR=str(tmp_path / "CORE_MARK"), PYTHONIOENCODING="utf-8")
    out = subprocess.run([sys.executable, "-c", CODE], cwd=BACKEND, env=env, capture_output=True, text=True, timeout=120,
                         check=False)
    lines = out.stdout.split("\n")[:5]
    assert lines == ["503 data_unavailable False"] * 4 + ["200"], out.stdout + out.stderr[-800:]
