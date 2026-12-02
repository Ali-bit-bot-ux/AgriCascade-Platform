# AgriCascade Platform

Веб-версия AgriCascade для хакатонов: «Моё поле → Сигнал → Что делать». Конкурсная версия проекта живёт в отдельном репозитории EcoEconomicAnalyzer.

```
core/      побайтовая копия ядра AgriCascade (манифест с SHA-256), руками не правится
backend/   FastAPI поверх ядра
web/       Next.js, дизайн FieldShift
docs/      контракт API
```

## Запуск (Windows)
Нужны Python 3.12+ и Node.js 22.13+. Первый раз:
```powershell
python -m pip install -r backend/requirements.txt
npm --prefix web ci
```
Потом одной командой:
```powershell
powershell -ExecutionPolicy Bypass -File scripts/start.ps1
```
Сайт: http://127.0.0.1:3010 · API: http://127.0.0.1:8010/docs

Проверки: `python scripts/sync_core.py --check`, `cd backend; python -m pytest`, `npm --prefix web run lint|typecheck|test|build|test:e2e`.

## Авторство
Проекты делались совместно; согласие на использование кода подтвердил участник команды Али Кәрімбай (2026-12-03).

- **AgriCascade** (ядро, методика, датасет): Кәрімбай Али, Төлебай Рамазан.
- **FieldShift** (дизайн и веб-интерфейс): Amangeldi Balbala и команда FieldShift.
- **[nispvl](https://github.com/bibappp/nispvl)** («Агро-Севооборот», хакатон): bibappp, Zenyqtoo, Zere Iliyas и команда. Поля на карте, модель севооборота и отчёты PDF/XLSX переносятся следующими срезами.

## Честные ограничения
Показаны сезоны 2015–2024, а не текущая погода. SMAI опережает NDVI на 15 дней по медиане (9–20), но около 65 % тревог ложные. Советы не заменяют агронома.
