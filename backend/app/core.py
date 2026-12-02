"""Единственное место, где core/ попадает в sys.path и импортируется."""

import importlib
import sys
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from types import ModuleType

from .errors import CoreUnavailable
from .settings import get_settings


@dataclass(frozen=True)
class Core:
    root: Path
    early_warning: ModuleType
    indices: ModuleType
    dataset: object          # src.dataset_loader.DroughtDataset
    advisor: object          # src.drought_advisor.DroughtAdvisor


def _import_from(root: Path, name: str) -> ModuleType:
    module = importlib.import_module(name)
    if root not in Path(module.__file__).resolve().parents:
        raise CoreUnavailable("Модуль ядра загружен не из core/.")
    return module


@lru_cache(maxsize=1)
def load_core() -> Core:
    root = get_settings().core_dir
    if not (root / "modules" / "early_warning.py").is_file():
        raise CoreUnavailable("Каталог ядра не найден.")
    if str(root) not in sys.path:
        sys.path.insert(0, str(root))
    try:
        early_warning = _import_from(root, "modules.early_warning")
        indices = _import_from(root, "modules.indices")
        loader = _import_from(root, "src.dataset_loader")
        advisor_module = _import_from(root, "src.drought_advisor")
        dataset = loader.DroughtDataset(str(root / "dataset"))
    except CoreUnavailable:
        raise
    except Exception as exc:  # ядро сломано или неполно: наружу только код
        raise CoreUnavailable() from exc
    return Core(root, early_warning, indices, dataset, advisor_module.DroughtAdvisor(dataset))
