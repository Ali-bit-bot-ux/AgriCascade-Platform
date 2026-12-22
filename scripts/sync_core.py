"""Копирует ядро AgriCascade из исходного репозитория в core/ побайтово.

Файлы читаются из коммита (git cat-file), а не из рабочего дерева: преобразование
CRLF в рабочей копии не может изменить байты. Пишет core/MANIFEST.json.

    python scripts/sync_core.py                 # синхронизация (источник: SOURCE_REPO или ../EcoEconomicAnalyzer)
    python scripts/sync_core.py --check         # сверка core/ с манифестом, источник не нужен
"""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import json
import os
import subprocess
import sys
from collections.abc import Mapping, Sequence
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CORE = ROOT / "core"
DEFAULT_SOURCE = ROOT.parent / "EcoEconomicAnalyzer"

# Шаблоны путей (относительно корня исходного репозитория), которые входят в ядро.
PATTERNS: Sequence[str] = (
    "modules/__init__.py",
    "modules/indices.py",
    "modules/early_warning.py",
    "src/__init__.py",
    "src/dataset_loader.py",
    "src/drought_advisor.py",
    "dataset/*.json",
    "data/processed/phase12/*",
    "docs/science/PHASE12_*.md",
    "docs/science/REFERENCE_AUDIT.md",
)
SEARCH_ROOTS: Sequence[str] = ("modules", "src", "dataset", "data/processed/phase12", "docs/science")
MANIFEST_NAME = "MANIFEST.json"


class SyncError(RuntimeError):
    """Ожидаемая ошибка синхронизации (без трассировки в выводе)."""


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def matches(path: str) -> bool:
    return any(fnmatch.fnmatchcase(path, pattern) for pattern in PATTERNS)


def git(source: Path, *args: str) -> bytes:
    result = subprocess.run(["git", "-C", str(source), *args], capture_output=True, check=False)
    if result.returncode != 0:
        raise SyncError(f"git {' '.join(args[:2])} завершился с ошибкой: {result.stderr.decode(errors='replace').strip()}")
    return result.stdout


def dirty_core_paths(source: Path) -> list[str]:
    out = git(source, "status", "--porcelain", "--untracked-files=all", "--", *SEARCH_ROOTS).decode("utf-8", "replace")
    paths = [line[3:].strip().strip('"') for line in out.splitlines() if line.strip()]
    return sorted(p for p in paths if matches(p))


def core_files_at(source: Path, commit: str) -> list[str]:
    out = git(source, "ls-tree", "-r", "--name-only", commit, "--", *SEARCH_ROOTS).decode("utf-8")
    return sorted(p for p in out.splitlines() if matches(p))


def sync(source: Path, core: Path) -> dict[str, object]:
    dirty = dirty_core_paths(source)
    if dirty:
        raise SyncError("в исходном репозитории изменены пути ядра, синхронизация отклонена: " + ", ".join(dirty))
    commit = git(source, "rev-parse", "HEAD").decode().strip()
    files = core_files_at(source, commit)
    if not files:
        raise SyncError("в исходном репозитории не найдено файлов ядра")
    hashes: dict[str, str] = {}
    for rel in files:
        data = git(source, "cat-file", "blob", f"{commit}:{rel}")
        target = core / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        hashes[rel] = sha256(data)
    for stale in unlisted_files(core, hashes):
        (core / stale).unlink()
    manifest = {"source_commit": commit, "files": dict(sorted(hashes.items()))}
    (core / MANIFEST_NAME).write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return manifest


def unlisted_files(core: Path, listed: Mapping[str, object]) -> list[str]:
    found = []
    for path in core.rglob("*"):
        if not path.is_file() or path.name == MANIFEST_NAME or "__pycache__" in path.parts or path.suffix == ".pyc":
            continue
        rel = path.relative_to(core).as_posix()
        if rel not in listed:
            found.append(rel)
    return sorted(found)


def check(core: Path) -> list[str]:
    """Список расхождений core/ с манифестом; пустой список = всё совпадает."""
    manifest_path = core / MANIFEST_NAME
    if not manifest_path.is_file():
        return [f"нет {MANIFEST_NAME}"]
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    files: Mapping[str, str] = manifest.get("files", {})
    problems = []
    for rel, expected in files.items():
        path = core / rel
        if not path.is_file():
            problems.append(f"отсутствует: {rel}")
        elif sha256(path.read_bytes()) != expected:
            problems.append(f"изменён: {rel}")
    problems.extend(f"лишний файл: {rel}" for rel in unlisted_files(core, files))
    return problems


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="сверить core/ с манифестом")
    parser.add_argument("--core-dir", type=Path, default=DEFAULT_CORE)
    parser.add_argument("--source", type=Path, default=Path(os.environ.get("SOURCE_REPO", DEFAULT_SOURCE)))
    args = parser.parse_args(argv)
    try:
        if args.check:
            problems = check(args.core_dir)
            for problem in problems:
                print(problem)
            print("core: расхождения найдены" if problems else "core: совпадает с манифестом")
            return 1 if problems else 0
        manifest = sync(args.source, args.core_dir)
        print(f"core: {len(manifest['files'])} файлов, коммит {manifest['source_commit']}")
        return 0
    except SyncError as error:
        print(f"ошибка: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
