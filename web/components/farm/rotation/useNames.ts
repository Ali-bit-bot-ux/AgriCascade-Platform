"use client";
import type { FarmConfig } from "@/lib/farm/schemas";
import type { Variant } from "@/lib/farm/rotationSchemas";
import { useI18n } from "../../I18n";

type Text = { ru: string; kk: string; en?: string };

// Names from the server in the language of the interface.
export function useNames(config: FarmConfig) {
  const { lang, t } = useI18n();
  const text = (x: Text) => x[lang] ?? x.ru;
  const crop = (id: string) => {
    const found = config.crops.find((c) => c.id === id);
    return found ? text(found.name) : id;
  };
  const variant = (v: Variant) => (v.custom || !v.name ? t("rotOwnTitle") : text(v.name));
  return { text, crop, variant };
}
