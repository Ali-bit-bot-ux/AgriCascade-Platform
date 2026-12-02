# Контракт API — первый срез

Сценарий: **Моё поле → Сигнал → Что делать**. Если код расходится с этим файлом, неправ код. Менять контракт может только тимлид.

## Общие правила
- Префикс `/api`. JSON, UTF-8. Даты `YYYY-MM-DD`. Неизвестное число — `null`, никогда не 0 и не выдуманное значение.
- Языки содержимого: `ru`, `kk`. Английского текста в датасете нет: интерфейс EN показывает английские названия и честно пишет, что советы доступны на русском и казахском.
- Ошибка: `{"detail": {"code": "unknown_region", "message": "..."}}`. Неверный ввод — 422, нет данных — 503. Трассировки наружу не отдаются.
- Все расчёты берутся из ядра AgriCascade (`core/`). Своих копий формул в бэкенде нет.

## GET /api/health
`{"status": "ok", "core_commit": "<sha>", "dataset": {"soils": 7, "crops": 16, "practices": 17, "references": 20}}`

## GET /api/catalog
```json
{
  "regions": [{"id": "sko", "name": {"ru": "", "kk": ""}}],
  "years": [2015, 2024],
  "soils": [{"id": "", "name": {"ru": "", "kk": ""}, "wrb": "", "awc_mm_per_m": 155, "vulnerability": {"ru": "", "kk": ""}}],
  "crops": [{"id": "", "name": {"ru": "", "kk": ""}, "type": {"ru": "", "kk": ""},
             "risk_soil_ids": [], "optimal_soil_ids": [],
             "stages": [{"index": 0, "name": {"ru": "", "kk": ""}}]}]
}
```
Области: `sko`, `kostanay`, `akmola`, `pavlodar`. Годы 2015–2024: в 2025–2026 SMAP расходится с ERA5-Land и POWER.

## GET /api/signal?region=sko&year=2021
Данные — `core/data/processed/phase12/`. Норма — все годы 2015–2024, кроме выбранного.
```json
{
  "region": "sko", "year": 2021,
  "rule": {"threshold": -1.0, "dekads": 2, "window": ["2021-05-21", "2021-07-31"]},
  "points_total": 40,
  "smai": [{"period": 53, "end": "2021-05-31", "median": -0.4, "p25": -1.0, "p75": 0.2, "n_points": 40}],
  "ndvi": [{"start": "2021-05-25", "end": "2021-06-09", "median_z": 0.1, "p25_z": -0.5, "p75_z": 0.6, "n_points": 40}],
  "precip": {"may_june_mm": 61.0, "percentile_vs_other_years": 11.0, "below_p20": true},
  "alarm": {"smai_share": 0.6, "smai_date": "2021-06-30", "ndvi_share": 0.5, "ndvi_date": "2021-07-11"},
  "outcome": {"event_share": 0.7, "event": true},
  "points": [{"id": "sko_00", "lat": 53.64, "lon": 69.8, "smai_alarm": "2021-06-20", "ndvi_alarm": null, "event": true}],
  "verdict": "warning"
}
```
- Правило показа фиксировано: порог −1,0, две декады подряд. Его чаще всего выбирала вложенная проверка Phase 12. Оно не подгоняется под выбранный год.
- `smai_date` / `ndvi_date`: дата, когда тревога стоит не менее чем у половины точек; иначе `null`.
- `percentile_vs_other_years`: доля других лет (в процентах) с меньшей суммой осадков; сумма — медиана по точкам.
- `verdict`: `warning` — тревога SMAI у ≥ 50 % точек **и** `below_p20`; `watch` — выполнено ровно одно; `calm` — ни одного. Это наглядное сочетание, **не проверенный классификатор**: интерфейс обязан так и написать.
- `event` — что показал NDVI к концу сезона. Интерфейс показывает это отдельно, как «что было на самом деле по NDVI», а не как прогноз.

## GET /api/validation
Числа читаются из `results.json`, в коде не дублируются.
```json
{
  "points": 160, "years": [2015, 2024], "hypothesis_supported": false,
  "smai": {"precision": 0.351, "recall": 0.691, "false_alarm_rate": 0.32, "youden": 0.371, "youden_ci": [0.147, 0.546]},
  "precip": {"precision": 0.521, "recall": 0.669, "false_alarm_rate": 0.154, "youden": 0.514, "youden_ci": [0.321, 0.664]},
  "lead_days": {"median": 15, "ci": [9, 20], "n": 210, "n_events": 320}
}
```

## POST /api/advice
Запрос: `{"crop_id": "spring_wheat", "soil_id": "chestnut_dark_light", "stage_index": 1, "lang": "ru"}`; `stage_index` необязателен.
```json
{
  "crop": {"id": "", "name": ""}, "soil": {"id": "", "name": ""},
  "soil_fit": "optimal",
  "stage_warning": null,
  "match": "exact",
  "evidence": {"level": "partial", "label": "", "note": ""},
  "risk_mechanism": "",
  "actions": {"emergency": [""], "season": [""], "strategic": [""]},
  "practices": [{"id": "", "name": "", "horizon": "emergency", "effect": "", "protocol": "", "limitations": "",
                 "evidence": {"level": "partial", "label": "", "note": ""}, "reference_ids": [""]}],
  "references": [{"id": "", "title": "", "authors": "", "year": 2015, "journal": "", "url": "", "access": "abstract", "finding": ""}]
}
```
- `soil_fit`: `optimal` | `risk` | `neutral` из списков культуры. При `risk` интерфейс показывает предупреждение до советов.
- `match`: `exact` | `soil_only` (сценарий другой культуры на этой почве) | `template`.
- `references` содержит ровно те источники, на которые ссылаются показанные практики.
- `evidence.level`: `literature` | `partial` | `unverified`. `access`: `abstract` | `full_text` | `metadata_only`.
- `actions`, `practices` и `references` — тексты на выбранном языке; внутренние коды `REF-…` пользователю не показываются.

## Уточнения после интеграции (2026-12-03)
- `event` точки: максимум NDVI за 25 июня – 15 августа ниже среднего других лет этой точки более чем на 1 σ. `event_share` — доля таких точек; `event` области — доля ≥ 50 %.
- Доли тревог считаются от `points_total`.
- Коды ошибок: `unknown_region`, `unknown_year`, `unknown_crop`, `unknown_soil`, `unknown_stage`, `invalid_input`, `not_found`, `method_not_allowed`, `data_unavailable`, `internal_error`; у веб-прокси ещё `upstream_unavailable`.
