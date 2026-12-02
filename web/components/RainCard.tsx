"use client";
import { CloudRain } from "lucide-react";
import type { Catalog, Signal } from "@/lib/schemas";
import { useI18n } from "./I18n";

export function RainCard({ precip, years }: { precip: Signal["precip"]; years: Catalog["years"] }) {
  const { t, fmt } = useI18n();
  return (
    <section className="sheet panel" aria-labelledby="rain-title">
      <h3 id="rain-title" className="sheet-title">
        <CloudRain size={22} aria-hidden="true" />
        {t("rainTitle")}
      </h3>
      <p className="small">{t("rainTotal")}</p>
      <p className="rain-value">
        {precip.may_june_mm === null ? (
          t("noData")
        ) : (
          <>
            {fmt.num(precip.may_june_mm, 0)} <small>{t("mm")}</small>
          </>
        )}
      </p>
      {precip.percentile_vs_other_years !== null && (
        <p>{t("rainPercentile", { share: fmt.percent(precip.percentile_vs_other_years) })}</p>
      )}
      {precip.below_p20 !== null && (
        <p>
          <strong>{precip.below_p20 ? t("rainBelowYes") : t("rainBelowNo")}</strong>
        </p>
      )}
      <p className="small">{t("rainOtherYears", { from: years[0], to: years[1] })}</p>
    </section>
  );
}