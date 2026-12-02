import { describe, expect, it } from "vitest";
import { conditions, falseAlarmsPer100, leadDays, verdictLabelKey, verdictTextKey } from "@/lib/verdict";
import { dictionaries } from "@/lib/i18n";
import { makeSignal } from "./fixtures";

describe("verdict text", () => {
  it("has a label and a plain sentence for each verdict in each language", () => {
    for (const lang of ["ru", "kk", "en"] as const)
      for (const v of ["calm", "watch", "warning"] as const) {
        expect(dictionaries[lang][verdictLabelKey[v]].length).toBeGreaterThan(2);
        expect(dictionaries[lang][verdictTextKey[v]].length).toBeGreaterThan(20);
      }
  });
  it("says in every language that the verdict is not a validated classifier", () => {
    expect(dictionaries.ru.verdictNotValidated).toMatch(/не проверенный классификатор/);
    expect(dictionaries.en.verdictNotValidated).toMatch(/not a validated classifier/);
    expect(dictionaries.kk.verdictNotValidated).toMatch(/тексерілген жіктеуіш емес/);
  });
});

describe("conditions", () => {
  it("match the verdict rule: warning needs both, watch exactly one", () => {
    const count = (v: "calm" | "watch" | "warning") => {
      const c = conditions(makeSignal(v));
      return [c.smai, c.rain].filter(Boolean).length;
    };
    expect(count("warning")).toBe(2);
    expect(count("watch")).toBe(1);
    expect(count("calm")).toBe(0);
  });
  it("treats a missing share as unknown, not as false", () => {
    const s = makeSignal("calm");
    expect(conditions({ ...s, alarm: { ...s.alarm, smai_share: null } }).smai).toBeNull();
    expect(conditions({ ...s, precip: { ...s.precip, below_p20: null } }).rain).toBeNull();
  });
});

describe("leadDays", () => {
  it("counts days from the SMAI alarm to the NDVI alarm", () => {
    expect(leadDays(makeSignal("warning"))).toBe(11);
  });
  it("is null when either alarm is missing", () => {
    expect(leadDays(makeSignal("calm"))).toBeNull();
  });
});

describe("falseAlarmsPer100", () => {
  it("turns precision into about N of 100", () => {
    expect(falseAlarmsPer100(0.351)).toBe(65);
    expect(falseAlarmsPer100(null)).toBeNull();
  });
});