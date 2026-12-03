import type { Lang } from "./schemas";

// The interface language survives navigation and reloads. It is the only thing kept
// in localStorage and it is not a secret.
const KEY = "agricascade.lang";
const all: readonly Lang[] = ["ru", "kk", "en"];
const listeners = new Set<() => void>();

export function parseLang(value: string | null): Lang {
  return all.find((l) => l === value) ?? "ru";
}

export function readLang(): Lang {
  try {
    return parseLang(window.localStorage.getItem(KEY));
  } catch {
    return "ru";
  }
}

export function writeLang(lang: Lang): void {
  try {
    window.localStorage.setItem(KEY, lang);
  } catch {
    /* storage can be blocked; the choice then lasts until the next reload */
  }
  memory = lang;
  listeners.forEach((l) => l());
}

let memory: Lang | null = null;
export function snapshotLang(): Lang {
  memory ??= readLang();
  return memory;
}
export function subscribeLang(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const serverLang = (): Lang => "ru";
