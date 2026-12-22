import importlib.util
import shutil
import subprocess
import sys

import pytest

from .conftest import CORE, REPO

_spec = importlib.util.spec_from_file_location("sync_core", REPO / "scripts" / "sync_core.py")
sync_core = importlib.util.module_from_spec(_spec)
sys.modules["sync_core"] = sync_core
_spec.loader.exec_module(sync_core)


@pytest.fixture()
def core_copy(tmp_path):
    target = tmp_path / "core"
    shutil.copytree(CORE, target, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
    return target


def test_real_core_matches_manifest():
    assert sync_core.check(CORE) == []


def test_untouched_copy_passes(core_copy):
    assert sync_core.check(core_copy) == []


def test_modified_file_is_detected(core_copy):
    path = core_copy / "modules" / "indices.py"
    path.write_bytes(path.read_bytes() + b"\n")
    assert sync_core.check(core_copy) == ["изменён: modules/indices.py"]


def test_crlf_conversion_is_detected(core_copy):
    path = core_copy / "dataset" / "soils.json"
    path.write_bytes(path.read_bytes().replace(b"\n", b"\r\n"))
    assert sync_core.check(core_copy) == ["изменён: dataset/soils.json"]


def test_missing_and_extra_files_are_detected(core_copy):
    (core_copy / "src" / "dataset_loader.py").unlink()
    (core_copy / "modules" / "extra.py").write_text("x = 1\n", encoding="utf-8")
    problems = sync_core.check(core_copy)
    assert "отсутствует: src/dataset_loader.py" in problems
    assert "лишний файл: modules/extra.py" in problems


def test_missing_manifest_is_reported(core_copy):
    (core_copy / "MANIFEST.json").unlink()
    assert sync_core.check(core_copy)


def test_cli_check_exit_codes(core_copy):
    script = str(REPO / "scripts" / "sync_core.py")
    ok = subprocess.run([sys.executable, script, "--check", "--core-dir", str(core_copy)], capture_output=True, check=False)
    assert ok.returncode == 0
    (core_copy / "modules" / "indices.py").write_bytes(b"changed")
    bad = subprocess.run([sys.executable, script, "--check", "--core-dir", str(core_copy)], capture_output=True, check=False)
    assert bad.returncode == 1


def _git(cwd, *args):
    subprocess.run(["git", "-C", str(cwd), *args], check=True, capture_output=True)


@pytest.fixture()
def source_repo(tmp_path):
    """Репозиторий: blob с LF, в рабочей копии CRLF (eol=crlf), статус чистый."""
    repo = tmp_path / "src_repo"
    repo.mkdir()
    _git(repo, "init", "-q")
    _git(repo, "config", "user.email", "t@example.com")
    _git(repo, "config", "user.name", "t")
    (repo / ".gitattributes").write_bytes(b"* text eol=crlf\n")
    names = ("modules/__init__.py", "modules/indices.py", "src/__init__.py", "dataset/a.json")
    for rel in names:
        path = repo / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"line1\nline2\n")
    _git(repo, "add", "-A")
    _git(repo, "commit", "-q", "-m", "init")
    for rel in names:
        (repo / rel).unlink()
    _git(repo, "checkout", "--", ".")
    return repo


def test_sync_reads_blobs_not_crlf_worktree(source_repo, tmp_path):
    assert (source_repo / "modules" / "indices.py").read_bytes() == b"line1\r\nline2\r\n"  # рабочая копия CRLF
    assert sync_core.dirty_core_paths(source_repo) == []
    core = tmp_path / "out"
    manifest = sync_core.sync(source_repo, core)
    assert (core / "modules" / "indices.py").read_bytes() == b"line1\nline2\n"
    assert manifest["files"]["modules/indices.py"] == sync_core.sha256(b"line1\nline2\n")
    assert len(manifest["source_commit"]) == 40
    assert sync_core.check(core) == []


def test_sync_refuses_dirty_core_paths(source_repo, tmp_path):
    (source_repo / "modules" / "indices.py").write_bytes(b"edited\n")
    with pytest.raises(sync_core.SyncError):
        sync_core.sync(source_repo, tmp_path / "out")
    assert not (tmp_path / "out").exists()


def test_sync_ignores_dirty_paths_outside_core(source_repo, tmp_path):
    (source_repo / "dataset" / "notes.txt").write_text("x", encoding="utf-8")
    (source_repo / "modules" / "other.py").write_text("x", encoding="utf-8")
    sync_core.sync(source_repo, tmp_path / "out")
