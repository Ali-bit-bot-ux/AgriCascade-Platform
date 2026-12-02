"use client";
import { CircleHelp, Sprout } from "lucide-react";
import { languages } from "@/lib/i18n";
import type { Lang } from "@/lib/schemas";
import { useI18n } from "./I18n";

const labels: Record<Lang, string> = { kk: "ҚАЗ", ru: "РУС", en: "EN" };

export function Header({
  onLang,
  onTrust,
}: {
  onLang: (lang: Lang) => void;
  onTrust: () => void;
}) {
  const { t, lang } = useI18n();
  return (
    <header className="no-print">
      <div className="wrap topbar">
        <div className="brand">
          <span className="brand-mark">
            <Sprout size={27} aria-hidden="true" />
          </span>
          {t("brand")}
        </div>
        <span className="brand-sub">{t("brandSub")}</span>
        <div className="toolbar">
          <button type="button" className="help-btn" aria-label={t("trustButton")} onClick={onTrust}>
            <CircleHelp size={19} aria-hidden="true" />
            <span>{t("trustButton")}</span>
          </button>
          <div className="languages" role="group" aria-label={t("language")}>
            {languages.map((l) => (
              <button
                key={l}
                type="button"
                lang={l}
                aria-pressed={lang === l}
                onClick={() => onLang(l)}
              >
                {labels[l]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}