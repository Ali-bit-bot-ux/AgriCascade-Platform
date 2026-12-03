"use client";
import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { errorKey } from "@/lib/farm/errors";
import { monitoringSchema, seasonsSchema, type DataWarning, type SeasonRow } from "@/lib/farm/schemas";
import { useFarm } from "@/lib/farm/useFarm";
import { useJobPolling } from "@/lib/farm/useJobPolling";
import { useI18n } from "../../I18n";
import { ErrorBox, Loading } from "../../Status";
import { Stat } from "../Cards";
import { JobProgress } from "../JobProgress";
import { Warnings } from "../Warnings";
import { SelectField } from "../fields";
import { ClimateCharts } from "./ClimateCharts";

// Default season: the newest one that has a rain total.
const defaultYear = (rows: SeasonRow[]) => [...rows].reverse().find((r) => r.precip_mm !== null)?.year ?? rows.at(-1)?.year ?? null;

function SeasonStats({ row }: { row: SeasonRow }) {
  const { t, fmt } = useI18n();
  const period = String(row.year);
  const n = (v: number | null, d = 0) => (v === null ? null : fmt.num(v, d));
  return (
    <section className="sheet panel" aria-labelledby="season-stats">
      <h3 id="season-stats">{t("seasonStats", { year: row.year })}</h3>
      <dl className="stats">
        <Stat label={t("statSeasonPrecipYear")} value={n(row.precip_mm)} unit={t("unitMm")} source="NASA POWER" period={period} kind="reanalysis" />
        <Stat label={t("statTemp")} value={n(row.t_mean, 1)} unit="°C" source="NASA POWER" period={period} kind="reanalysis" />
        <Stat label={t("statTempAnomaly")} value={n(row.t_anomaly, 1)} unit="°C" source="NASA POWER" period={period} kind="reanalysis" />
        <Stat label={t("statHotDays")} value={n(row.hot_days)} unit={t("unitDays")} source="NASA POWER" period={period} kind="reanalysis" />
        <Stat label={t("statNdviMax")} value={n(row.ndvi_max, 2)} unit="NDVI" source="MODIS" period={row.ndvi_max_date ?? period} kind="observation" />
        <Stat label={t("statSmapSpring")} value={n(row.smap_spring, 3)} unit={t("unitM3")} source="NASA SMAP" period={`${period} (${t("spring")})`} kind="observation" />
        <Stat label={t("statSmapRatio")} value={row.smap_ratio === null ? null : fmt.share(row.smap_ratio)} source="NASA SMAP" period={period} kind="statistic" />
      </dl>
      {row.is_dry && <p className="small">{t("seasonDry")}</p>}
    </section>
  );
}

export function ClimateTab({ fieldId, overviewWarnings }: { fieldId: number; overviewWarnings: DataWarning[] }) {
  const { t } = useI18n();
  const [picked, setPicked] = useState<number | null>(null);
  const seasons = useFarm(seasonsSchema, `/fields/${fieldId}/seasons`);
  const rows = seasons.data?.years ?? [];
  const year = picked ?? defaultYear(rows);
  const monitoring = useFarm(
    monitoringSchema,
    year === null ? null : `/fields/${fieldId}/monitoring?start=${year}-04&end=${year}-10`,
  );
  const { pending, live } = useJobPolling(monitoring.data?.jobs, monitoring.reload);
  const row = rows.find((r) => r.year === year);

  if (seasons.status === "error") return <ErrorBox onRetry={seasons.reload} message={t(errorKey(seasons.error))} />;
  if (!seasons.data) return <Loading />;
  return (
    <>
      <section className="sheet panel season-pick">
        <SelectField
          id="season"
          label={t("seasonChoose")}
          hint={t("seasonHint", { from: seasons.data.baseline.years[0], to: seasons.data.baseline.years[1] })}
          value={year === null ? "" : String(year)}
          onChange={(v) => setPicked(Number(v))}
          options={[...rows].reverse().map((r) => ({ value: String(r.year), label: String(r.year) }))}
        />
        {year !== null && year >= 2025 && (
          <p className="notice warn" data-testid="smap-2025">
            <TriangleAlert size={18} aria-hidden="true" />
            {t("warnSmap2025", {})}
          </p>
        )}
      </section>
      <JobProgress pending={pending} live={live} />
      {row && <SeasonStats row={row} />}
      {monitoring.status === "loading" && <Loading />}
      {monitoring.status === "error" && <ErrorBox onRetry={monitoring.reload} message={t(errorKey(monitoring.error))} />}
      {monitoring.data && year !== null && <ClimateCharts data={monitoring.data} seasons={rows} year={year} />}
      <Warnings warnings={overviewWarnings} />
    </>
  );
}
