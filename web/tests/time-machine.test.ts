import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dictionaries } from "@/lib/i18n";
import { timeRu } from "@/lib/i18n/time.ru";
import {
  changeDays, dateToDay, dayToDate, isLit, LAST_DAY, litShare, nextDay, timeMachineSchema,
} from "@/lib/timeMachine";

// The real backend response, written by scripts/make_examples.py.
const raw: unknown = JSON.parse(
  readFileSync(new URL("../../backend/examples/time_machine.json", import.meta.url), "utf8"),
);
const data = timeMachineSchema.parse(raw);
const s2021 = data.seasons.find((s) => s.year === 2021)!;
const region = (id: string) => s2021.points.filter((p) => p.region === id);

describe("season calendar", () => {
  it("runs from 1 May to 31 July and converts both ways", () => {
    expect([dayToDate(2021, 0), dayToDate(2021, LAST_DAY)]).toEqual(["2021-05-01", "2021-07-31"]);
    for (const day of [0, 30, 31, 61, LAST_DAY]) expect(dateToDay(dayToDate(2024, day))).toBe(day);
  });
  it("moves by one day, or between changes when motion is reduced", () => {
    const changes = changeDays(s2021.points);
    expect(nextDay(3, false, changes)).toBe(4);
    expect(nextDay(LAST_DAY, false, changes)).toBe(LAST_DAY);
    expect(dayToDate(2021, nextDay(0, true, changes))).toBe("2021-05-31");
    expect(nextDay(LAST_DAY, true, changes)).toBe(LAST_DAY);
  });
});

describe("alarms on a date", () => {
  it("lights a point on its alarm day, not before", () => {
    const p = { id: "a", region: "sko", lat: 0, lon: 0, smai_alarm: "2021-06-10", ndvi_alarm: null, event: true };
    expect([isLit(p, "smai", "2021-06-09"), isLit(p, "smai", "2021-06-10")]).toEqual([false, true]);
    expect(isLit(p, "ndvi", "2021-07-31")).toBe(false);
  });
  it("gives no share for an empty list instead of 0", () => {
    expect(litShare([], "smai", "2021-07-31")).toBeNull();
  });
  it("matches the known 2021 numbers for North Kazakhstan on 31 May", () => {
    expect(litShare(region("sko"), "smai", "2021-05-31")).toBeCloseTo(0.925, 3);
    expect(litShare(region("sko"), "ndvi", "2021-05-31")).toBe(0);
  });
  it("reaches the season totals sent by the backend", () => {
    for (const s of data.seasons) {
      expect(litShare(s.points, "smai", `${s.year}-07-31`)).toBeCloseTo(s.total.smai_share, 2);
      expect(litShare(s.points, "ndvi", `${s.year}-07-31`)).toBeCloseTo(s.total.ndvi_share, 2);
    }
  });
});

describe("contract and wording", () => {
  it("rejects a share sent as text", () => {
    const bad = structuredClone(data) as unknown as { seasons: { total: { smai_share: unknown } }[] };
    bad.seasons[0].total.smai_share = "0.9";
    expect(timeMachineSchema.safeParse(bad).success).toBe(false);
  });
  it("keeps withdrawn claims and hard-coded results out of the texts", () => {
    for (const lang of ["ru", "kk", "en"] as const) {
      const own = Object.keys(timeRu).map((k) => dictionaries[lang][k as keyof typeof timeRu]).join(" ");
      expect(own).not.toMatch(/предсказ|прогнозир|predict|болжайды|p\s*<|F1|AUC|ЧС/i);
      expect(own).not.toMatch(/\b(21|27)\s*(дн|days|күн)/i);
      expect(own).not.toMatch(/\b(13|15|41|110|133)\s*(дн|days|күн|точк|points)/i);
    }
  });
});
