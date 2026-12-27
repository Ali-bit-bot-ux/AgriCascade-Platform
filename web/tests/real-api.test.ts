import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adviceSchema, catalogSchema, signalSchema, validationSchema } from "@/lib/schemas";

// Real backend responses, written by scripts/make_examples.py.
const load = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../backend/examples/${name}.json`, import.meta.url), "utf8"));

describe("real backend responses match the frontend schemas", () => {
  it("catalog", () => {
    const c = catalogSchema.parse(load("catalog"));
    expect([c.regions.length, c.soils.length, c.crops.length]).toEqual([4, 7, 16]);
  });
  it.each(["signal_sko_2021", "signal_akmola_2024"])("%s", (name) => {
    const signal = signalSchema.parse(load(name));
    expect(signal.points).toHaveLength(signal.points_total);
  });
  it("validation", () => {
    expect(validationSchema.parse(load("validation")).hypothesis_supported).toBe(false);
  });
  it("advice", () => {
    const a = adviceSchema.parse(load("advice_spring_wheat_chestnut_dark_light_ru"));
    expect(a.practices.length).toBeGreaterThan(0);
  });
});
