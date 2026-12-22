"use client";
import { useState } from "react";
import { Map as MapIcon } from "lucide-react";
import { entityName, soilEnglish } from "@/lib/entities";
import type { Catalog } from "@/lib/schemas";
import type { Farm } from "@/lib/farm/useFarm";
import { farmConfigSchema, type FieldRecord, type Overview } from "@/lib/farm/schemas";
import { useFarm } from "@/lib/farm/useFarm";
import { errorKey } from "@/lib/farm/errors";
import type { DictKey } from "@/lib/i18n";
import { useI18n } from "../../I18n";
import { ErrorBox, Loading } from "../../Status";
import { Stat } from "../Cards";
import { FieldOutline } from "../FieldOutline";
import { LazyMap } from "../LazyMap";
import { Warnings } from "../Warnings";
import { SoilCompare } from "./SoilCompare";

const trendKeys: Record<string, DictKey> = {
  rising: "trendRising",
  declining: "trendDeclining",
  stable: "trendStable",
  insufficient: "trendInsufficient",
};

export function OverviewTab({
  field,
  overview,
  catalog,
  regionName,
}: {
  field: FieldRecord;
  overview: Farm<Overview>;
  catalog: Catalog | null;
  regionName: string;
}) {
  const { t, lang, fmt } = useI18n();
  const [mapOpen, setMapOpen] = useState(false);
  const config = useFarm(farmConfigSchema, "/config");
  const soil = catalog?.soils.find((s) => s.id === field.soil.soil_type);
  const crop = (id: string) => {
    const c = config.data?.crops.find((x) => x.id === id);
    return c ? (lang === "en" ? (c.name.en ?? c.name.ru) : c.name[lang]) : id;
  };
  const o = overview.data;
  const window = o?.drought.window;
  const period = window ? `${window.from}–${window.to}` : o ? `${o.climate.series_from}–${o.climate.series_to}` : "";
  // The moisture norm uses SMAP for 2015–2024 and POWER for the other years of the window.
  const basis = o?.conditions.moisture_basis === "smap" ? "NASA SMAP + POWER" : "NASA POWER";
  const local = (text: { ru: string; kk: string; en?: string }) => text[lang] ?? text.ru;
  return (
    <>
      <section className="sheet panel overview-grid">
        <div>
          <h3>{t("overviewField")}</h3>
          <FieldOutline geometry={field.geometry} size={160} label={t("outlineLabel", { name: field.name })} />
        </div>
        <dl className="facts">
          <div>
            <dt>{t("region")}</dt>
            <dd>{regionName}</dd>
          </div>
          <div>
            <dt>{t("areaLabel")}</dt>
            <dd>
              {fmt.num(field.area_ha, 1)} {t("unitHa")}
            </dd>
          </div>
          <div>
            <dt>{t("centroid")}</dt>
            <dd>
              {fmt.num(field.centroid_lat, 4)}°, {fmt.num(field.centroid_lon, 4)}°
            </dd>
          </div>
          <div>
            <dt>{t("soilType")}</dt>
            <dd>{soil ? entityName(soil, lang, soilEnglish) : t("soilUnknown")}</dd>
          </div>
          <div>
            <dt>{t("historyTitle")}</dt>
            <dd>
              {field.history.length === 0
                ? t("noData")
                : field.history.map((h) => `${h.year}: ${crop(h.crop)}`).join("; ")}
              {field.history_is_scenario && <span className="small block">{t("historyScenarioBadge")}</span>}
            </dd>
          </div>
          {field.notes && (
            <div>
              <dt>{t("notes")}</dt>
              <dd className="pre">{field.notes}</dd>
            </div>
          )}
        </dl>
        <div className="wide-col">
          {mapOpen ? (
            <LazyMap geometry={field.geometry} editable={false} />
          ) : (
            <>
              <button type="button" className="secondary" onClick={() => setMapOpen(true)}>
                <MapIcon aria-hidden="true" />
                {t("mapOpen")}
              </button>
              <p className="hint">{t("mapOpenHint")}</p>
            </>
          )}
        </div>
      </section>

      {overview.status === "loading" && <Loading label={t("overviewLoading")} />}
      {overview.status === "error" && (
        <ErrorBox onRetry={overview.reload} message={t(errorKey(overview.error))} />
      )}
      {o && (
        <>
          <section className="sheet panel" aria-labelledby="norms-title">
            <h3 id="norms-title">{t("normsTitle")}</h3>
            <dl className="stats">
              <Stat
                label={t("statSeasonPrecip")}
                value={o.conditions.p_season_normal === null ? null : fmt.num(o.conditions.p_season_normal, 0)}
                unit={t("unitMm")}
                source="NASA POWER"
                period={period}
                kind="reanalysis"
              />
              <Stat
                label={t("statStock")}
                value={o.conditions.stock_normal === null ? null : fmt.num(o.conditions.stock_normal, 0)}
                unit={t("unitMm")}
                source={basis}
                period={period}
                kind="estimate"
              />
              <Stat
                label={t("statDryYears")}
                value={o.drought.every_nth === null ? null : t("dryEvery", { n: fmt.num(o.drought.every_nth, 0) })}
                source="NASA POWER"
                period={period}
                kind="statistic"
              />
              <Stat
                label={t("statNdviTrend")}
                value={o.ndvi.trend ? t(trendKeys[o.ndvi.trend.label] ?? "trendInsufficient") : null}
                source="MODIS"
                period={o.ndvi.trend?.from_year ? `${o.ndvi.trend.from_year}–${o.ndvi.trend.to_year}` : undefined}
                kind="observation"
              />
            </dl>
            {o.drought.dry_years.length > 0 && (
              <p className="small">{t("dryYearsList", { years: o.drought.dry_years.join(", ") })}</p>
            )}
          </section>
          <SoilCompare field={field} overview={o} />
          <section className="sheet panel" aria-labelledby="res-title">
            <h3 id="res-title">{t("resolutionTitle")}</h3>
            <ul className="resolution">
              {o.resolutions.map((r) => (
                <li key={r.source}>
                  <strong>{r.title}</strong>
                  <span className="small">{local(r.spatial_resolution)}</span>
                  <span className="small">{local(r.temporal_coverage)}</span>
                </li>
              ))}
            </ul>
          </section>
          <Warnings warnings={o.warnings} />
        </>
      )}
    </>
  );
}
