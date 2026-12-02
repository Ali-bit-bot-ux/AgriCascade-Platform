import { describe, expect, it } from "vitest";
import { emptySelection, resolveField, yearsRange } from "@/lib/field";
import { describeField } from "@/lib/names";
import { entityName, cropEnglish } from "@/lib/entities";
import { safeUrl } from "@/lib/url";
import { catalog } from "./fixtures";

describe("resolveField", () => {
  it("fills defaults from the catalog", () => {
    expect(resolveField(catalog, emptySelection)).toEqual({
      region: "sko",
      soil: "chestnut_dark_light",
      crop: "spring_wheat",
      stage: null,
      year: 2021,
    });
  });
  it("drops unknown ids, out-of-range years and stages of another crop", () => {
    const f = resolveField(catalog, { region: "mars", soil: "x", crop: "sunflower", stage: 1, year: 2030 });
    expect(f).toMatchObject({ region: "sko", crop: "sunflower", stage: null, year: 2021 });
  });
  it("lists the years of the catalog", () => {
    expect(yearsRange(catalog)).toHaveLength(10);
  });
});

describe("describeField", () => {
  it("flags a risky soil for the crop", () => {
    const f = resolveField(catalog, { ...emptySelection, soil: "sandy_arenosol" });
    expect(describeField(catalog, f, "ru").fit).toBe("risk");
  });
  it("flags optimal and neutral soils", () => {
    const optimal = resolveField(catalog, { ...emptySelection, soil: "chernozem_southern_ordinary" });
    expect(describeField(catalog, optimal, "ru").fit).toBe("optimal");
    expect(describeField(catalog, resolveField(catalog, emptySelection), "ru").fit).toBe("neutral");
  });
  it("uses English entity names only in English", () => {
    const f = resolveField(catalog, emptySelection);
    expect(describeField(catalog, f, "en").cropName).toBe("Spring wheat");
    expect(describeField(catalog, f, "en").regionName).toBe("North Kazakhstan");
    expect(describeField(catalog, f, "kk").cropName).toBe("Жаздық бидай");
  });
  it("falls back to Russian for an unmapped English name", () => {
    expect(entityName({ id: "new", name: { ru: "Новая", kk: "Жаңа" } }, "en", cropEnglish)).toBe("Новая");
  });
});

describe("safeUrl", () => {
  it("allows http(s) only", () => {
    expect(safeUrl("https://doi.org/10.1/x")).toBe("https://doi.org/10.1/x");
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl(null)).toBeNull();
    expect(safeUrl("not a url")).toBeNull();
  });
});