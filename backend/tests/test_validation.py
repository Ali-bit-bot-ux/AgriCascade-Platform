import json

from . import shapes
from .conftest import PHASE12


def test_validation_equals_results_json(get_json):
    status, body = get_json("/api/validation")
    assert status == 200
    shapes.validation(body)
    results = json.loads((PHASE12 / "results.json").read_text(encoding="utf-8"))
    cell = results["primary"]["cell"]
    oos, power, lead = cell["smai_selected_oos"], cell["baseline_power_p20"], cell["lead_days"]
    assert body["points"] == sum(results["coverage"]["points_per_region"].values()) == 160
    assert body["years"] == [min(results["primary"]["years"]), max(results["primary"]["years"])] == [2015, 2024]
    assert body["hypothesis_supported"] is results["decision"]["hypothesis_supported"] is False
    for key in ("precision", "recall", "false_alarm_rate", "youden"):
        assert body["smai"][key] == oos[key]
        assert body["precip"][key] == power[key]
    assert body["smai"]["youden_ci"] == oos["youden_ci95"]
    assert body["precip"]["youden_ci"] == power["youden_ci95"]
    assert body["lead_days"] == {"median": lead["median"], "ci": lead["ci95"], "n": lead["n"],
                                 "n_events": cell["n_events"]}


def test_validation_headline_numbers(get_json):
    _, body = get_json("/api/validation")
    assert round(body["smai"]["precision"], 3) == 0.351
    assert round(body["smai"]["youden"], 3) == 0.371
    assert body["lead_days"]["median"] == 15 and body["lead_days"]["ci"] == [9, 20]
