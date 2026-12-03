import { describe, expect, it } from "vitest";
import { dictionaries, interpolate, makeT, placeholders } from "@/lib/i18n";
import { ru } from "@/lib/i18n/ru";

const keys = Object.keys(ru).sort();

describe("dictionaries", () => {
  it("have the same keys in ru, kk and en", () => {
    for (const lang of ["ru", "kk", "en"] as const)
      expect(Object.keys(dictionaries[lang]).sort()).toEqual(keys);
  });
  it("have no empty strings", () => {
    for (const lang of ["ru", "kk", "en"] as const)
      for (const key of keys)
        expect((dictionaries[lang] as Record<string, string>)[key].trim(), `${lang}.${key}`).not.toBe("");
  });
  it("use the same placeholders in every language", () => {
    for (const key of keys) {
      const reference = placeholders((ru as Record<string, string>)[key]);
      for (const lang of ["kk", "en"] as const)
        expect(
          placeholders((dictionaries[lang] as Record<string, string>)[key]),
          `${lang}.${key}`,
        ).toEqual(reference);
    }
  });
  it("write Kazakh in Cyrillic with Kazakh letters", () => {
    const text = Object.values(dictionaries.kk).join(" ");
    expect(text).toMatch(/[әіңғүұқөһ]/);
  });
  it("keep brand and no emoji", () => {
    for (const lang of ["ru", "kk", "en"] as const) {
      expect(dictionaries[lang].brand).toBe("AgriCascade");
      expect(Object.values(dictionaries[lang]).join("")).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });
  it("never mention AI", () => {
    for (const lang of ["ru", "kk", "en"] as const)
      expect(Object.values(dictionaries[lang]).join(" ")).not.toMatch(/\bAI\b|(?<![\p{L}])ИИ(?![\p{L}])|нейро/iu);
  });
});

describe("interpolate", () => {
  it("fills placeholders and keeps unknown ones visible", () => {
    expect(interpolate("a {x} b {y}", { x: 1 })).toBe("a 1 b {y}");
    expect(makeT("en")("yearHint", { from: 2015, to: 2024 })).toBe("Past seasons only: 2015–2024.");
  });
});