"use client";
import type { DictKey } from "@/lib/i18n";
import type { FieldRecord, Overview } from "@/lib/farm/schemas";
import { useI18n } from "../../I18n";
import { KindBadge } from "../Cards";

const textureKeys: Record<string, DictKey> = {
  sand: "textureSand",
  // SoilGrids summaries from the backend call this class "sandy".
  sandy: "textureSand",
  sandy_loam: "textureSandyLoam",
  loam: "textureLoam",
  clay_loam: "textureClayLoam",
  clay: "textureClay",
};

// The farmer's own soil data next to the global SoilGrids model map. The two are never mixed.
export function SoilCompare({ field, overview }: { field: FieldRecord; overview: Overview }) {
  const { t, fmt } = useI18n();
  const top = overview.soil.summary?.topsoil;
  const mine = field.soil;
  const texture = (id: string | null | undefined) => (id && textureKeys[id] ? t(textureKeys[id]) : t("noData"));
  const rows: [string, string, string][] = [
    [t("humus"), fmt.num(mine.humus_pct, 1), fmt.num(top?.humus_pct, 1)],
    [t("ph"), fmt.num(mine.ph, 1), fmt.num(top?.ph, 1)],
    [t("texture"), texture(mine.texture), texture(overview.soil.summary?.texture_class)],
    [t("claySand"), t("noData"), `${fmt.num(top?.clay_pct, 0)} / ${fmt.num(top?.sand_pct, 0)}`],
    [
      `${t("awc")} (${t("unitMm")})`,
      t("noData"),
      overview.soil.summary?.awc_mm == null ? t("noData") : fmt.num(overview.soil.summary.awc_mm, 0),
    ],
  ];
  return (
    <section className="sheet panel" aria-labelledby="soilcmp-title">
      <h3 id="soilcmp-title">{t("soilCompareTitle")}</h3>
      <div className="table-scroll">
        <table>
          <caption className="sr-only">{t("soilCompareTitle")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("parameter")}</th>
              <th scope="col">{t("soilYours")}</th>
              <th scope="col">
                SoilGrids 0–30 {t("unitCm")} <KindBadge kind="estimate" />
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, a, b]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">
        {t("soilCompareNote")}
        {mine.survey_year ? ` ${t("soilSurvey", { year: mine.survey_year })}` : ""}
      </p>
    </section>
  );
}
