import { describe, expect, it } from "vitest";
import { makeFormat } from "@/lib/format";

describe("formatter null handling", () => {
  const fmt = makeFormat("ru", "нет данных");
  it("shows no-data text, never 0", () => {
    expect(fmt.num(null)).toBe("нет данных");
    expect(fmt.num(undefined)).toBe("нет данных");
    expect(fmt.num(Number.NaN)).toBe("нет данных");
    expect(fmt.share(null)).toBe("нет данных");
    expect(fmt.percent(null)).toBe("нет данных");
    expect(fmt.date(null)).toBe("нет данных");
    expect(fmt.date("not-a-date")).toBe("нет данных");
  });
  it("keeps a real zero as zero", () => {
    expect(fmt.num(0)).toBe("0");
    expect(fmt.num(-0.02)).toBe("0");
    expect(fmt.num(-0.02, 2)).toBe("\u22120,02");
    expect(fmt.share(0)).toMatch(/^0\s%$/);
  });
});

describe("formatter values", () => {
  it("formats numbers, shares and percent per language", () => {
    expect(makeFormat("en", "no data").num(61.04, 0)).toBe("61");
    expect(makeFormat("ru", "x").num(1.5)).toBe("1,5");
    expect(makeFormat("en", "x").num(-1.2)).toBe("\u22121.2");
    expect(makeFormat("kk", "x").num(1.5)).toBe("1,5");
    expect(makeFormat("ru", "x").share(0.6)).toBe("60\u00a0%");
    expect(makeFormat("ru", "x").percent(11.2)).toBe("11\u00a0%");
  });
  it("formats a date without shifting the day", () => {
    expect(makeFormat("en", "x").date("2021-06-30")).toBe("30 June");
    expect(makeFormat("ru", "x").date("2021-06-30")).toMatch(/30 июня/);
    expect(makeFormat("kk", "x").date("2021-06-30")).toBe("30 маусым");
    expect(makeFormat("kk", "x").month(Date.UTC(2021, 6, 1))).toBe("шілде");
  });
});