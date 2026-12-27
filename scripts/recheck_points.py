"""Пересчитывает проверку Phase 12 только по точкам внутри Казахстана -> backend/app/data/validation_kz.json.

Точки ядра выбирались в прямоугольниках вокруг областей: 22 из 160 оказались в России, ещё 13 в соседних
областях Казахстана. Список точек с настоящей областью: backend/app/data/points_kz.csv (границы geoBoundaries,
сверены с FAO GAUL). Определения, выбор правила и бутстреп те же, что в ядре. Запуск: python scripts/recheck_points.py"""

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "core"), str(ROOT / "backend")]

import numpy as np
import pandas as pd
from modules import early_warning as ew

PHASE12, OUT = ROOT / "core" / "data" / "processed" / "phase12", ROOT / "backend" / "app" / "data"
YEARS, SEED, N_BOOT = list(range(2015, 2025)), 20261203, 2000


@lru_cache(maxsize=1)
def frames():
    keep = set(pd.read_csv(OUT / "points_kz.csv")["point_id"])
    split = lambda name: {k: g for k, g in pd.read_parquet(PHASE12 / name).groupby("point_id") if k in keep}
    dekads = {k: ew.dekad_means(g) for k, g in split("smap_daily.parquet").items()}
    return dekads, split("ndvi_16day.parquet"), split("power_precip.parquet")


def fold(held: int):
    """Один отложенный год: то же, что тело ew.nested_selection для уровня точек."""
    dekads, ndvi, _ = frames()
    cells = ew.cell_year_outcomes(dekads, ndvi, {}, YEARS, [y for y in YEARS if y != held], excluded=(held,),
                                  with_ndvi_alarm=False, with_power=False)
    return held, ew.select_rule(ew.pooled_rule_counts(cells))


def outcomes(ids):
    return ew.cell_year_outcomes(*({k: d[k] for k in ids} for d in frames()), YEARS, YEARS)


def skill(per_year):
    ci = ew.percentile_ci(ew.bootstrap_by_year(per_year, lambda s: ew.rates(ew.add_counts(s))["youden"], N_BOOT, SEED))
    counts = ew.add_counts(per_year.values())
    return {"counts": counts, **{k: round(v, 6) for k, v in ew.rates(counts).items()}, "youden_ci95": [round(x, 6) for x in ci]}


def median_of(years):
    values = np.concatenate(years)
    return float(np.median(values)) if len(values) else None


def main() -> None:
    ids = sorted(frames()[0])
    with ProcessPoolExecutor(6) as pool:
        parts = [pool.submit(outcomes, ids[i::6]) for i in range(6)]
        rules = dict(pool.map(fold, YEARS))
        cells = pd.concat([p.result() for p in parts], ignore_index=True)
    table = ew.apply_rules(cells, rules)
    smai, rain = (skill(ew.year_counts(table, c)) for c in ("smai_alarm_date", "power_alarm_date"))
    weak = table[table["event"] == 1.0]
    lead = (weak["ndvi_alarm_date"] - weak["smai_alarm_date"]).dt.days
    by_year = {y: lead[weak["year"] == y].dropna().tolist() for y in YEARS}
    ci = ew.percentile_ci(ew.bootstrap_by_year(by_year, median_of, N_BOOT, SEED))
    path = OUT / "validation_kz.json"
    old = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    result = {
        "points": len(ids), "years": [YEARS[0], YEARS[-1]],
        "rule_per_year": {str(y): list(r) for y, r in sorted(rules.items())},
        "hypothesis_supported": bool(ci[0] > 0 and smai["youden"] > rain["youden"]),
        "smai": smai, "precip": rain,
        "lead_days": {"median": float(lead.median()), "ci95": list(ci), "n": int(lead.notna().sum()), "n_events": len(weak)},
        "second_test": old.get("second_test"),  # вносится вручную: расчёт хранится отдельно от платформы
    }
    path.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
