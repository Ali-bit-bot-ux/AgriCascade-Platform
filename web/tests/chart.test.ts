import { describe, expect, it } from "vitest";
import { bandPath, extent, integerTicks, linePath, linear, monthTicks } from "@/lib/chart";

describe("chart helpers", () => {
  it("breaks a line at a missing value", () => {
    const d = linePath([
      { x: 0, y: 1 },
      { x: 1, y: null },
      { x: 2, y: 3 },
    ]);
    expect(d).toBe("M0.0 1.0M2.0 3.0");
  });
  it("draws no band across a gap", () => {
    const d = bandPath([
      { x: 0, lo: 5, hi: 1 },
      { x: 1, lo: null, hi: null },
      { x: 2, lo: 6, hi: 2 },
    ]);
    expect(d.match(/Z/g)).toHaveLength(2);
  });
  it("ignores nulls when finding the extent", () => {
    expect(extent([null, 2, -1, null])).toEqual([-1, 2]);
    expect(extent([null, null])).toBeNull();
  });
  it("maps a linear scale and handles a flat domain", () => {
    expect(linear(0, 10, 0, 100)(5)).toBe(50);
    expect(Number.isFinite(linear(3, 3, 0, 100)(3))).toBe(true);
  });
  it("makes whole-number ticks", () => {
    expect(integerTicks(-2.3, 1.2)).toEqual([-2, -1, 0, 1]);
  });
  it("lists month starts inside a range", () => {
    const ticks = monthTicks(Date.UTC(2021, 4, 20), Date.UTC(2021, 6, 31));
    expect(ticks.map((t) => new Date(t).getUTCMonth())).toEqual([5, 6]);
  });
});