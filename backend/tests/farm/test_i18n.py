"""Коды ошибок и предупреждений бэкенда известны интерфейсу; шаблоны текстов есть на трёх языках.

Одинаковый набор ключей, подстановки и казахские буквы в словарях проверяет web/tests/i18n.test.ts."""
from __future__ import annotations

import re
from pathlib import Path

import yaml
from app.farm.analytics.smap_policy import WARNING_CODE

FARM = Path(__file__).resolve().parents[2] / "app" / "farm"
WEB_FARM = Path(__file__).resolve().parents[3] / "web" / "lib" / "farm"
#: вкладка «Советы» обрабатывает этот код сама: предлагает выбрать почву
HANDLED_BY_SCREEN = {"soil_type_missing"}


def backend_codes(pattern: str) -> set[str]:
    return {c for p in FARM.rglob("*.py") for c in re.findall(pattern, p.read_text(encoding="utf-8"))}


def web_codes(name: str) -> set[str]:
    """Ключи таблицы ``known`` из web/lib/farm/<name>."""
    table = re.search(r"const known[^=]*=\s*{(.*?)\n};", (WEB_FARM / name).read_text(encoding="utf-8"), re.S)
    assert table, name
    return set(re.findall(r"^\s*(\w+):", table.group(1), re.M))


def test_backend_error_codes_are_translated():
    codes = backend_codes(r'HTTPException\(\s*\d+,\s*detail="(\w+)"')
    assert {"email_taken", "invalid_credentials", "weak_password"} <= codes
    assert codes - web_codes("errors.ts") - HANDLED_BY_SCREEN == set()


def test_backend_warning_codes_are_translated():
    codes = backend_codes(r'DataWarning\(\s*"(\w+)"')
    assert codes
    assert codes - web_codes("warnings.ts") == set()


def test_smap_bias_code_is_recognised_by_the_interface():
    """isSmap2025 в warnings.ts узнаёт код по словам smap и 2025."""
    assert "smap" in WARNING_CODE and "2025" in WARNING_CODE


def test_backend_text_templates_cover_all_languages():
    for name in ("explain.yaml", "report.yaml"):
        data = yaml.safe_load((FARM / "locales" / name).read_text(encoding="utf-8"))
        for key, entry in data.items():
            assert set(entry) == {"ru", "kk", "en"}, (name, key)
