"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleHelp, Sprout } from "lucide-react";
import { languages } from "@/lib/i18n";
import type { Lang } from "@/lib/schemas";
import { useI18n } from "./I18n";
import { useTrust } from "./Providers";
import { ProfileMenu } from "./farm/ProfileMenu";

const labels: Record<Lang, string> = { kk: "ҚАЗ", ru: "РУС", en: "EN" };

export function Header() {
  const { t, lang, setLang } = useI18n();
  const openTrust = useTrust();
  const path = usePathname();
  const onFields = path.startsWith("/fields") || path === "/login" || path === "/register";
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
          <button type="button" className="help-btn" aria-label={t("trustButton")} onClick={openTrust}>
            <CircleHelp size={19} aria-hidden="true" />
            <span>{t("trustButton")}</span>
          </button>
          <div className="languages" role="group" aria-label={t("language")}>
            {languages.map((l) => (
              <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
                {labels[l]}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="wrap mainnav-row">
        <nav className="mainnav" aria-label={t("navLabel")}>
          <Link href="/" aria-current={path === "/" || path === "/advice" ? "page" : undefined}>
            {t("navSignal")}
          </Link>
          <Link href="/time-machine" aria-current={path === "/time-machine" ? "page" : undefined}>
            {t("navTime")}
          </Link>
          <Link href="/fields" aria-current={onFields ? "page" : undefined}>
            {t("navFields")}
          </Link>
        </nav>
        <ProfileMenu />
      </div>
    </header>
  );
}
