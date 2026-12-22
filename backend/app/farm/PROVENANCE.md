# Происхождение пакета app.farm

Источник: https://github.com/bibappp/nispvl (авторы: bibappp, Zenyqtoo, Zere Iliyas и команда), коммит `bfd370d`, каталог `backend/app`.
Согласие авторов на использование кода подтверждено командой (2026-12-03). Логика не переписывалась.

## Что перенесено
| nispvl | здесь |
|---|---|
| `backend/app/**` (правила, локали, шрифты, `data_sources/sources.yaml`) | `backend/app/farm/` |
| `data/demo`, `content/sources.yaml` | `data/demo`, `content/` |
| `scripts/{build_demo,prefetch_smap,offline_check,audit_model,build_region_reference}.py` | `scripts/farm/` (+ `make_examples.py`, новый) |
| `docs/MODEL_AUDIT.md`, `LIMITATIONS.md`, `audit/`, `contracts/` | `backend/app/farm/docs/` |
| `backend/tests/**` | `backend/tests/farm/` |
Не перенесены: фронтенд, Docker, Makefile, `scripts/e2e.cjs`, `screenshots.cjs`, `data/app.db`.
Таблицы `docs/audit/*` сгенерированы до изменений ниже и не пересчитаны (`scripts/farm/audit_model.py` их обновит).

## Что изменено и зачем
1. **Импорты и пути.** Пакет остался на относительных импортах. `config.py`: `REPO_DIR` теперь корень платформы (`data/`, `content/`); БД по умолчанию `data/app.db`. Скрипты и тесты ссылаются на `app.farm.*`.
2. **Монтирование.** `farm/main.py` строит отдельное FastAPI-приложение (`create_farm_app`), `app.main` монтирует его на `/api/farm`. Так ответы farm сохраняют свой формат ошибок (`{"detail": "<код>"}`), а контракт платформы (`{"detail": {"code","message"}}`) не затронут. Префикс `/api` у роутеров убран. CORS задаёт только платформа (не менялся). Прогрев farm (`warm_up`: правила, кэш, БД, чистка демо) вызывается из lifespan платформы. `db.connect()` создаёт схему при первом обращении к файлу (тесты без lifespan).
3. **Настройки.** Ядро: `os.environ`; farm: pydantic-settings (env + `.env`). Описано в `backend/.env.example`. Cookie: HttpOnly, SameSite=Lax, path=/. Заголовок `X-Requested-With: agro` по-прежнему обязателен для POST/PUT/DELETE. Секретов и паролей по умолчанию нет.
4. **Регион `sko`.** `north_kazakhstan` -> `sko` в `regions.yaml`, `erosion.yaml`. Старое значение читается как `sko`: `canonical_region` в `Rules.region`, валидатор схем запросов, чтение полей из БД и `result.field.region` сохранённых анализов.
5. **Павлодарская область** (`regions.yaml`, `erosion.yaml`, `sources.yaml`):
   - `yield_index` 0,77 = 12 ц/га (акимат, 14.10.2024, предварительно) / 15,6 (база трёх областей 2024 г. оставлена прежней, индексы других областей не изменились); assumption / agronomist_review.
   - `presowing_stock_norm_mm` 120 мм: нормы по области не найдено (таблицы PDF Казгидромета не читаются), взято у ближайшей Акмолинской; assumption / preliminary.
   - `reference_points`: Успенка, Железинка, Актогай (координаты OpenStreetMap/Nominatim). `reference_season_precip_mm` = 157,0 мм: `scripts/farm/build_region_reference.py pavlodar` (NASA POWER, медиана за май-август 2002-2026, точки 146 / 161 / 164 мм), verified / definition.
   - `erosion.cover_crop.harvest_end` = 10-01: 99 % убрано к 11.10.2024, завершено к 07.10.2019, но 79 % к 13.10.2026; мягкая граница как у соседей; assumption / agronomist_review.
   - Скрипт `build_region_reference.py` исправлен: не писал обязательное поле `evidence`; принимает список областей.
6. **soil_type.** Только один из 7 id `core/dataset/soils.json` или пусто (422 иначе). Старый текст из БД при чтении переносится в `soil.notes` («Тип почвы (старая запись): ...»), id не подбирается. `GET /api/farm/fields/{id}/advice?crop_id=&lang=ru|kk` вызывает `app.services.advice.build_advice`; пустой тип почвы -> 409 `soil_type_missing`; ошибки ядра -> `detail: <код>` (`unknown_crop`). Id культуры — из каталога ядра (`spring_wheat`), а не из `rules/crops.yaml` farm (`wheat`).
7. **SMAP 2025+** (`analytics/smap_policy.py`, граница `BIAS_FROM_YEAR = 2025`).
8. `requirements.txt`: границы из `pyproject.toml` nispvl. Ruff: конфиг nispvl лежит в `app/farm/ruff.toml`, `tests/farm/ruff.toml`, `scripts/farm/ruff.toml`.

## SMAP 2025+: где считается статистика по SMAP
Ряды 2025+ возвращаются без изменений; в норму не входят; при показе или использовании в `warnings` есть `smap_bias_2025` (`params.years`).
| Место | Что делает | Как учтено |
|---|---|---|
| `analytics/moisture.py: presowing_stock` | медиана SMAP за годы -> поправка запаса влаги | медиана только по годам < 2025; годы 2025+ считаются по POWER (basis `power`) |
| `services/analysis.py` | собирает ответ overview / compare | warning, если в `smap_by_year` есть 2025+ |
| `services/monitoring.py: seasons_from` | `smap_ratio` к медиане, среднее за окно `smap_spring` | медиана < 2025; `smap_ratio` у 2025+ = null, `smap_biased: true`; среднее окна без 2025+; warning |
| `services/monitoring.py: monitoring`, `risk` | суточный ряд SMAP; индикатор влажности | ряд как есть + warning; индикатор берёт последний год с `smap_ratio` (до 2025), период указан |
| `analytics/bare_soil.py: gwettop_threshold` | калибровка порога GWETTOP по распределению SMAP | только дни < 2025 |
| `analytics/bare_soil.py: climatology` | медиана и p90 экспозиции по месяцам | месяцы 2025+ с `moisture_source` smap/mixed не входят |
| `services/bare_soil.py: planner_climate` | вероятность «ветер и сухо» (планировщик) | `mask_biased_smap`: сухость по SMAP 2025+ неизвестна |
| `services/bare_soil.py: compute` | месяцы по годам | показаны, warning |
| `services/layers.py: soil_moisture_layer` | слой SMAP за год | `meta.warnings` |
PDF и XLSX: сноска `smap_bias_note`, если в ряду есть 2025+; в XLSX среднее `smap_spring` считается без этих лет, их ячейки выделены курсивом (график `smap_ratio` 2025+ не рисует).

## Срез 4: изменения в отчётах
- `POST /fields/{id}/report.{pdf,xlsx}` — отчёт по текущим настройкам без сохранения. `GET` с `analysis_id` повторяет числа сохранённого расчёта, даже если поле с тех пор изменили.
- Название продукта в отчётах — AgriCascade, авторы nispvl указаны в конце PDF. Коды параметров, статусов и состава почвы заменены названиями (в XLSX код остался отдельным столбцом).
- Если выбран не лучший вариант (`variant=`), PDF больше не называет его лучшим. При своих весах объяснение пишет «Свои веса», а не название приоритета.
- Из PDF убрана заметка о неподключённом GPM IMERG.

## Эффект на демо-поля (OFFLINE, до -> после)
- Акмолинская: `normal_stock_mm` 109,8 -> 109,8; `smap_median` 0,1764 -> 0,1764; средний SMAP окна 0,183 -> 0,185; порог GWETTOP 0,72 (1880 пар) -> 0,71 (1573); `exposure_index` сценариев 0,1377/0,1411/0,1718/0,1280 -> 0,1376/0,1410/0,1718/0,1277; рекомендованный вариант тот же.
- Костанайская: `normal_stock_mm` 119,4 -> 120,0; `smap_median` 0,2382 -> 0,2460; `stock_dry` 119,4 -> 115,6; `smap_ratio` 2023: 0,78 -> 0,75; 2024: 1,33 -> 1,29; порог GWETTOP 0,68 -> 0,67; `exposure_index` 0,1423/0,1453/0,1713/0,1335 -> 0,1371/0,1401/0,1659/0,1284; баллы сценариев меняются не более чем на 0,03; рекомендованный вариант тот же.

## Найденные проблемы в коде nispvl
- Ответ об ошибке валидации возвращал введённые данные, включая пароль, а при одиночных суррогатах в теле падал с 500. Исправлено в `farm/main.py` (`_validation_error`): в ответе только `type`, `loc`, `msg`.
- `scripts/build_region_reference.py` затирал `evidence` (исправлено).
- Правила `docs/audit/*` и `docs/MODEL_AUDIT.md` написаны до sko/Pavlodar/SMAP-правила и частично устарели.
- Тесты словарей интерфейса (`test_i18n`) читали `frontend/src/locales`. Здесь они сверяют коды бэкенда с `web/lib/farm/errors.ts` и `warnings.ts`; сами словари проверяет `web/tests/i18n.test.ts`.
