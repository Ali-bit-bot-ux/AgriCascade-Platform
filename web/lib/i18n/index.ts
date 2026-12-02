import { ru } from "./ru";
import { kk } from "./kk";
import { en } from "./en";
import type { Dict, DictKey } from "./types";
import type { Lang } from "@/lib/schemas";

export type { Dict, DictKey };
export const dictionaries: Record<Lang, Dict> = { ru, kk, en };
export const languages: readonly Lang[] = ["kk", "ru", "en"];

export type Vars = Record<string, string | number>;

// Replaces {name} placeholders. A placeholder without a value is left visible so
// a missing variable shows up in tests instead of silently disappearing.
export function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  );
}

export function makeT(lang: Lang) {
  const dict = dictionaries[lang];
  return (key: DictKey, vars?: Vars): string => interpolate(dict[key], vars);
}
export type T = ReturnType<typeof makeT>;

export function placeholders(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}
