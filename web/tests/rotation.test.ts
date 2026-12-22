import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dictionaries } from "@/lib/i18n";
import { farmConfigSchema, fieldSchema } from "@/lib/farm/schemas";
import { rotationSchema, savedListSchema } from "@/lib/farm/rotationSchemas";
import { paramKeys } from "@/lib/farm/rotationParams";
import { OWN_ID, compareBody, defaultSettings, fitOwn, incomeScale, safeUrl, saveBody, splitParam, variantParams } from "@/lib/farm/rotation";

const load = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../backend/examples/farm/${name}.json`, import.meta.url), "utf8"));
const config = farmConfigSchema.parse(load("config"));
const field = fieldSchema.parse(load("field"));
const rotation = rotationSchema.parse(load("rotation"));
const name = { ru: "Свой", kk: "Өз", en: "Own" };

describe("real responses", () => {
  it("fit the schemas", () => {
    expect(rotation.variants).toHaveLength(4);
    expect(savedListSchema.parse(load("analyses")).analyses.length).toBeGreaterThan(0);
  });
  it("name every model value in every language", () => {
    const kinds = new Set(rotation.variants.flatMap(variantParams).map((p) => splitParam(p.path, []).kind));
    for (const kind of kinds) {
      expect(paramKeys[kind], kind).toBeDefined();
      for (const dict of Object.values(dictionaries)) expect(dict[paramKeys[kind]]).toBeTruthy();
    }
  });
});

describe("request", () => {
  it("sends only the needed settings by default", () => {
    const body = compareBody(field, defaultSettings(config), config, name);
    expect(body).toEqual({
      geometry: field.geometry, region: field.region, history: field.history,
      priority: config.priorities[0].id, horizon_years: 4,
    });
  });
  it("adds the own rotation next to the ready ones, one crop per year", () => {
    const s = { ...defaultSettings(config), horizon: 5, stressYear: 2010, own: ["wheat", "pea"] };
    const body = saveBody("  Весна ", s, config, name);
    expect(body).toMatchObject({ title: "Весна", stress_year: 2010, horizon_years: 5 });
    expect(body.variants?.map((v) => v.id)).toEqual([...config.default_variants.map((v) => v.id), OWN_ID]);
    expect(body.variants?.at(-1)).toMatchObject({ custom: true, crops: ["wheat", "pea", "wheat", "pea", "wheat"] });
  });
  it("fits the own rotation without changing the original", () => {
    const own = ["a", "b", "c", "d"];
    expect(fitOwn(own, 3)).toEqual(["a", "b", "c"]);
    expect(own).toHaveLength(4);
  });
});

describe("display helpers", () => {
  it("puts zero on the income scale and keeps every range inside it", () => {
    const scale = incomeScale(rotation.variants);
    expect(scale.min).toBeLessThanOrEqual(0);
    for (const v of rotation.variants) {
      expect(scale.at(v.economics.margin_price_minus20_kzt_ha)).toBeGreaterThanOrEqual(0);
      expect(scale.at(v.economics.margin_price_plus20_kzt_ha)).toBeLessThanOrEqual(100);
    }
  });
  it("lists each value once, unsupported first", () => {
    const list = variantParams(rotation.variants[1]);
    expect(new Set(list.map((p) => p.path)).size).toBe(list.length);
    const firstVerified = list.findIndex((p) => p.status === "verified");
    expect(list.slice(firstVerified).every((p) => p.status === "verified")).toBe(true);
  });
  it("splits parameter paths", () => {
    expect(splitParam("crops.lentil.ky", ["lentil"])).toEqual({ kind: "ky", crop: "lentil" });
    expect(splitParam("predecessors.wheat_after_lentil.yield_effect_pct", ["lentil"])).toEqual({ kind: "yield_effect_pct", crop: "lentil" });
    expect(splitParam("predecessors.x_after_legume.yield_effect_pct", ["lentil"]).crop).toBeNull();
    expect(splitParam("model.water.moisture_coef_max", [])).toEqual({ kind: "moisture_coef_max", crop: null });
  });
  it("links only to web addresses", () => {
    expect(safeUrl("https://www.fao.org/x")).toBe("https://www.fao.org/x");
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("")).toBeNull();
  });
});
