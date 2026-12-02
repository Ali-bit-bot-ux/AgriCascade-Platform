"""Числа и даты в JSON-безопасном виде: NaN, inf и numpy-типы наружу не уходят."""

import math
from typing import Any, Optional

import pandas as pd


def num(value: Any, digits: int = 3) -> Optional[float]:
    if value is None:
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return round(number, digits) if math.isfinite(number) else None


def iso(value: Any) -> Optional[str]:
    if value is None or pd.isna(value):
        return None
    return pd.Timestamp(value).strftime("%Y-%m-%d")
