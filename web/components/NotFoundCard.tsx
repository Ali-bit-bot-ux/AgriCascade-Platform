"use client";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useI18n } from "./I18n";

export function NotFoundCard() {
  const { t } = useI18n();
  return (
    <section className="sheet entry" data-testid="not-found">
      <h1 className="tm-title">{t("notFoundTitle")}</h1>
      <p className="intro">{t("notFoundText")}</p>
      <Link href="/" className="primary" style={{ width: "fit-content" }}>
        <ArrowLeft aria-hidden="true" />
        {t("notFoundHome")}
      </Link>
    </section>
  );
}
