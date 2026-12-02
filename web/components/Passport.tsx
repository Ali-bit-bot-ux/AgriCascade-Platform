"use client";
import { CalendarDays, Droplets, Layers3, Leaf, MapPin, ShieldAlert, Sprout, Wheat, Waypoints } from "lucide-react";
import type { Catalog } from "@/lib/schemas";
import type { Field } from "@/lib/field";
import { describeField } from "@/lib/names";
import { useI18n } from "./I18n";

export function Passport({ catalog, field }: { catalog: Catalog; field: Field }) {
  const { t, lang, fmt, contentLang } = useI18n();
  const info = describeField(catalog, field, lang);
  const fitValue = { risk: t("fitRiskTitle"), optimal: t("fitOptimalTitle"), neutral: t("fitNeutralTitle") }[info.fit];
  const rows = [
    { Icon: MapPin, title: t("passportRegion"), value: info.regionName },
    { Icon: Layers3, title: t("passportSoil"), value: info.soilName },
    {
      Icon: Droplets,
      title: t("passportAwc"),
      value:
        info.soil.awc_mm_per_m === null
          ? t("noData")
          : t("passportAwcValue", { n: fmt.num(info.soil.awc_mm_per_m, 0) }),
    },
    {
      Icon: ShieldAlert,
      title: t("passportVulnerability"),
      value: info.soil.vulnerability ? info.soil.vulnerability[contentLang] : t("noData"),
      content: true,
    },
    { Icon: Wheat, title: t("passportCrop"), value: info.cropName },
    {
      Icon: Waypoints,
      title: t("passportStage"),
      value: info.stageName ?? t("stageAny"),
      content: info.stageName !== null,
    },
    { Icon: CalendarDays, title: t("passportYear"), value: String(field.year) },
    { Icon: Sprout, title: t("passportFit"), value: fitValue },
  ];
  return (
    <aside className="passport" aria-label={t("passportTitle")} data-testid="passport">
      <div className="passport-head">
        <div className="sheet-title">
          <span className="paper-icon">
            <Sprout aria-hidden="true" />
          </span>
          <h2>{t("passportTitle")}</h2>
        </div>
      </div>
      <dl>
        {rows.map(({ Icon, title, value, content }) => (
          <div key={title}>
            <dt>
              <Icon size={18} aria-hidden="true" />
              {title}
            </dt>
            <dd lang={content && lang === "en" ? "ru" : undefined}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="passport-foot">
        <Leaf size={16} aria-hidden="true" />
        {t("passportFoot")}
      </p>
    </aside>
  );
}