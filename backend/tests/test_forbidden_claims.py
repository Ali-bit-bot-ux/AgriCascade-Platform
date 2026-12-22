"""В ответах не должно быть снятых с показа утверждений и недопустимых источников."""

from .conftest import REGIONS, YEARS, load_dataset

FORBIDDEN = ("27 дней", "0.94", "Gale")


def _strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for key, item in value.items():
            yield key
            yield from _strings(item)
    elif isinstance(value, (list, tuple)):
        for item in value:
            yield from _strings(item)


def _numbers(value):
    if isinstance(value, bool):
        return
    if isinstance(value, (int, float)):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from _numbers(item)
    elif isinstance(value, (list, tuple)):
        for item in value:
            yield from _numbers(item)


def _assert_clean(body, where, numbers=True):
    for text in _strings(body):
        for bad in FORBIDDEN:
            assert bad not in text, (where, bad)
    if numbers:
        assert 0.94 not in list(_numbers(body)), where


def test_static_endpoints_are_clean(get_json):
    for url in ("/api/health", "/api/catalog", "/api/validation"):
        _assert_clean(get_json(url)[1], url)


def test_signals_are_clean(get_json):
    # В сигнале 0.94 может оказаться обычным измеренным значением (z-оценка, доля): проверяем только тексты.
    for region in REGIONS:
        for year in YEARS:
            _assert_clean(get_json(f"/api/signal?region={region}&year={year}")[1], (region, year), numbers=False)


def test_time_machine_is_clean(get_json):
    _assert_clean(get_json("/api/time-machine")[1], "time-machine", numbers=False)


def test_advice_is_clean(post_json):
    crops = [c["id"] for c in load_dataset("crops.json")]
    soils = [s["id"] for s in load_dataset("soils.json")]
    for crop in crops:
        for soil in soils:
            for lang in ("ru", "kk"):
                body = post_json("/api/advice", {"crop_id": crop, "soil_id": soil, "lang": lang})[1]
                _assert_clean(body, (crop, soil, lang))
