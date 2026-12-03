"use client";
import { createContext, useContext, useMemo } from "react";
import type { Lang } from "@/lib/schemas";
import { makeT, type T } from "@/lib/i18n";
import { makeFormat, type Formatter } from "@/lib/format";
import { contentLang } from "@/lib/entities";

type Value = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  contentLang: "ru" | "kk";
  t: T;
  fmt: Formatter;
};
const Context = createContext<Value | null>(null);

export function I18nProvider({
  lang,
  setLang,
  children,
}: {
  lang: Lang;
  setLang: (lang: Lang) => void;
  children: React.ReactNode;
}) {
  const value = useMemo<Value>(() => {
    const t = makeT(lang);
    return { lang, setLang, contentLang: contentLang(lang), t, fmt: makeFormat(lang, t("noData")) };
  }, [lang, setLang]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useI18n(): Value {
  const value = useContext(Context);
  if (!value) throw new Error("I18nProvider is missing");
  return value;
}
