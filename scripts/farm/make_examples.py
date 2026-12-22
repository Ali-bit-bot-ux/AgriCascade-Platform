"""Пишет ответы /api/farm/* демо-аккаунта в backend/examples/farm/*.json (офлайн, на временной базе).

Запуск из корня репозитория: python scripts/farm/make_examples.py
"""
from __future__ import annotations

import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
os.environ["OFFLINE"] = "1"
os.environ["DB_PATH"] = str(Path(tempfile.mkdtemp()) / "examples.db")

from app.main import app  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

OUT = ROOT / "backend" / "examples" / "farm"
H = {"X-Requested-With": "agro"}


def save(name: str, response) -> None:
    assert response.status_code == 200, (name, response.status_code, response.text[:200])
    (OUT / f"{name}.json").write_text(json.dumps(response.json(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with TestClient(app) as c:
        assert c.post("/api/farm/auth/demo", headers=H).status_code == 201
        save("me", c.get("/api/farm/auth/me"))
        save("fields", c.get("/api/farm/fields"))
        fid = next(f["id"] for f in c.get("/api/farm/fields").json()["fields"] if f["region"] == "akmola")
        base = f"/api/farm/fields/{fid}"
        save("field", c.get(base))
        for name in ("overview", "monitoring", "bare-soil", "seasons", "risk", "suitability"):
            save(name, c.get(f"{base}/{name}"))
        save("config", c.get("/api/farm/config"))
        save("analyses", c.get(f"{base}/analyses"))
        body = c.get(base).json()
        request = {**{k: body[k] for k in ("region", "geometry", "history")}, "priority": "max_income", "horizon_years": 4}
        save("rotation", c.post("/api/farm/rotations/compare", json=request, headers=H))
        body["soil"] = {**body["soil"], "soil_type": "chernozem_southern_ordinary"}
        put = {k: body[k] for k in ("name", "region", "geometry", "history", "history_is_scenario", "soil", "notes")}
        assert c.put(base, json=put, headers=H).status_code == 200
        save("advice", c.get(f"{base}/advice", params={"crop_id": "spring_wheat", "lang": "ru"}))
    print("written", sorted(p.name for p in OUT.glob("*.json")))


if __name__ == "__main__":
    main()
