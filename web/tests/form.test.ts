import { describe, expect, it } from "vitest";
import { emptyForm, fromField, isDirty, isValid, toInput, toNumber, validate } from "@/lib/farm/form";
import type { FieldRecord } from "@/lib/farm/schemas";

const geometry = {
  type: "Polygon" as const,
  coordinates: [[[70, 52], [70.0146, 52], [70.0146, 52.009], [70, 52.009], [70, 52]]],
};
const good = { ...emptyForm("sko"), name: "Field 1", geometry };

describe("toNumber", () => {
  it("keeps empty as null, never 0, and rejects text", () => {
    expect(toNumber("")).toBeNull();
    expect(toNumber("  ")).toBeNull();
    expect(toNumber("5,5")).toBe(5.5);
    expect(toNumber("0")).toBe(0);
    expect(Number.isNaN(toNumber("abc"))).toBe(true);
    expect(Number.isNaN(toNumber("1e3"))).toBe(true);
  });
});

describe("validate", () => {
  it("accepts a minimal valid form", () => {
    expect(isValid(validate(good))).toBe(true);
  });
  it("requires a name and a contour", () => {
    expect(validate({ ...good, name: "  " }).name).toBe("nameRequired");
    expect(validate({ ...good, geometry: null }).geometry).toBe("geometryMissing");
  });
  it("flags duplicate or out-of-range history years and missing crops", () => {
    const row = (year: string, crop = "wheat") => ({ year, crop });
    expect(validate({ ...good, history: [row("2020"), row("2020")] }).history).toBe("historyDuplicate");
    expect(validate({ ...good, history: [row("1980")] }).history).toBe("historyYear");
    expect(validate({ ...good, history: [row("")] }).history).toBe("historyYear");
    expect(validate({ ...good, history: [row("2020", "")] }).history).toBe("historyCrop");
    expect(isValid(validate({ ...good, history: [row("2020"), row("2021")] }))).toBe(true);
  });
  it("checks soil ranges", () => {
    expect(validate({ ...good, humus: "25" }).humus).toBe("humusRange");
    expect(validate({ ...good, humus: "x" }).humus).toBe("humusRange");
    expect(validate({ ...good, ph: "2" }).ph).toBe("phRange");
    expect(validate({ ...good, surveyYear: "1900" }).surveyYear).toBe("surveyRange");
    expect(validate({ ...good, surveyYear: "2020.5" }).surveyYear).toBe("surveyRange");
    expect(isValid(validate({ ...good, humus: "4,5", ph: "7", surveyYear: "2021" }))).toBe(true);
  });
});

describe("toInput and fromField", () => {
  it("builds the API body with sorted history and null for empty soil numbers", () => {
    const body = toInput({
      ...good,
      name: " Field 1 ",
      history: [{ year: "2022", crop: "oats" }, { year: "2020", crop: "wheat" }],
      texture: "loam",
      soilType: "chestnut_dark_light",
      humus: "",
    });
    expect(body.name).toBe("Field 1");
    expect(body.history.map((h) => h.year)).toEqual([2020, 2022]);
    expect(body.soil).toMatchObject({ humus_pct: null, ph: null, texture: "loam", soil_type: "chestnut_dark_light", survey_year: null });
  });
  it("drops an unknown texture instead of sending it", () => {
    expect(toInput({ ...good, texture: "gravel" }).soil.texture).toBeNull();
  });
  it("shows a free-text soil type as 'I do not know'", () => {
    const record: FieldRecord = {
      id: 1, name: "A", region: "sko", geometry, area_ha: 70, centroid_lat: 52, centroid_lon: 70,
      soil: { humus_pct: null, ph: 6.5, texture: null, soil_type: "чернозём южный", survey_year: null, notes: "" },
      notes: "", history: [{ year: 2020, crop: "wheat" }], history_is_scenario: true, created_at: "x", updated_at: "x",
    };
    const form = fromField(record, ["chestnut_dark_light"]);
    expect(form.soilType).toBe("");
    expect(form.ph).toBe("6.5");
    expect(form.humus).toBe("");
    expect(fromField(record, ["чернозём южный"]).soilType).toBe("чернозём южный");
  });
});

describe("isDirty", () => {
  it("is false for equal forms and true after an edit", () => {
    expect(isDirty(good, { ...good })).toBe(false);
    expect(isDirty(good, { ...good, notes: "x" })).toBe(true);
  });
});
