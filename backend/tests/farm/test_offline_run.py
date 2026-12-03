"""OFFLINE=1: демо проходит весь путь без сети; база и кэш не попадают в git."""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import pytest
from app.farm.data_sources.base import demo_field_record

ROOT = Path(__file__).resolve().parents[3]


@pytest.mark.skipif(demo_field_record() is None, reason="нет data/demo")
def test_offline_check_script_passes_with_network_forbidden():
    env = dict(os.environ, OFFLINE="1", PYTHONIOENCODING="utf-8")
    out = subprocess.run([sys.executable, str(ROOT / "scripts" / "farm" / "offline_check.py")], env=env, cwd=ROOT,
                         capture_output=True, text=True, encoding="utf-8", timeout=300, check=False)
    assert out.returncode == 0, out.stdout[-800:] + out.stderr[-800:]
    assert "OK: демо работает без сети" in out.stdout


def test_data_gitignore_covers_database_and_cache():
    lines = (ROOT / "data" / ".gitignore").read_text(encoding="utf-8").split()
    assert "app.db" in lines and "app.db-*" in lines and "cache/*" in lines
