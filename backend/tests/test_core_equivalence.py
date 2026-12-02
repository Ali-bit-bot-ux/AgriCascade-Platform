"""Оптимизированный разбор точек совпадает с cell_year_outcomes ядра (источник соглашений протокола)."""

import pandas as pd
import pytest

from app.core import load_core
from app.services.catalog import year_range
from app.services.signal import DISPLAY_RULE, point_outcomes
from app.services.signal_data import region_data


@pytest.mark.parametrize("region,year", [("sko", 2021), ("akmola", 2015), ("kostanay", 2019), ("pavlodar", 2024)])
def test_point_outcomes_equal_core_cell_year_outcomes(region, year):
    early = load_core().early_warning
    data = region_data(region)
    mine, _ = point_outcomes(data, year)
    core = early.cell_year_outcomes(data.dekads, data.ndvi, {}, list(year_range()), [year], with_power=False)
    cols = ["unit", "year", "event", early.rule_col(DISPLAY_RULE), "ndvi_alarm_date"]
    pd.testing.assert_frame_equal(mine[cols].reset_index(drop=True), core[cols].reset_index(drop=True),
                                  check_dtype=False)
