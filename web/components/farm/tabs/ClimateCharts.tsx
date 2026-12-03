"use client";
import { dayMs, monthMs, thinMonthTicks } from "@/lib/farm/chartTicks";
import type { Monitoring, SeasonRow } from "@/lib/farm/schemas";
import { useI18n } from "../../I18n";
import { ChartCard } from "../Cards";
import { DataTable } from "../charts/DataTable";
import { TimeChart } from "../charts/TimeChart";

const DAY = 86_400_000;
const GREEN = "#2f6b45";
const BLUE = "#2b6a8f";
const RED = "#b0472f";
const GREY = "#6b7d6f";
const BAND = "#bcd6bd";

// Four charts for one season. Each has its source, period and a table with the same numbers.
export function ClimateCharts({ data, seasons, year }: { data: Monitoring; seasons: SeasonRow[]; year: number }) {
  const { t, fmt } = useI18n();
  const months = data.climate.months;
  const comps = data.ndvi.composites;
  const days = data.soil_moisture.days;
  const baseline = `${data.climate.baseline[0]}–${data.climate.baseline[1]}`;
  const period = `${data.range.start} – ${data.range.end}`;
  const monthTicks = months.length
    ? thinMonthTicks(monthMs(months[0]?.month ?? ""), monthMs(months.at(-1)?.month ?? ""), 8, (ms) => fmt.month(ms))
    : [];
  const dayTicks = (list: { date: string }[]) =>
    list.length
      ? thinMonthTicks(dayMs(list[0]?.date ?? ""), dayMs(list.at(-1)?.date ?? ""), 8, (ms) => fmt.month(ms))
      : [];
  const ratioRows = seasons.filter((s) => s.smap_ratio !== null);
  const pct = (v: number | null) => (v === null ? t("noData") : fmt.num(v * 100, 0));
  return (
    <>
      <ChartCard title={t("chartRain")} source="NASA POWER" period={`${period}; ${t("normalFor", { baseline })}`} kind="reanalysis">
        <TimeChart
          title={t("chartRain")}
          unit={t("unitMm")}
          empty={t("noData")}
          zero
          ticks={monthTicks}
          series={[
            { kind: "bars", label: t("legendObserved"), color: BLUE, barWidth: 30 * DAY, pts: months.map((m) => ({ x: monthMs(m.month), y: m.precip_mm })) },
            { kind: "line", label: t("legendNormal"), color: GREY, dashed: true, pts: months.map((m) => ({ x: monthMs(m.month), y: m.precip_normal_mm })) },
          ]}
        />
        <DataTable
          caption={`${t("chartRain")}, ${t("unitMm")}`}
          columns={[t("colMonth"), t("legendObserved"), t("legendNormal"), t("colPctNormal")]}
          rows={months.map((m) => [m.month, fmt.num(m.precip_mm, 1), fmt.num(m.precip_normal_mm, 1), fmt.num(m.precip_pct_of_normal, 0)])}
        />
      </ChartCard>

      <ChartCard title={t("chartTemp")} source="NASA POWER" period={`${period}; ${t("normalFor", { baseline })}`} kind="reanalysis">
        <TimeChart
          title={t("chartTemp")}
          unit="°C"
          empty={t("noData")}
          ticks={monthTicks}
          series={[
            { kind: "line", label: t("legendObserved"), color: RED, pts: months.map((m) => ({ x: monthMs(m.month), y: m.t_mean })) },
            { kind: "line", label: t("legendNormal"), color: GREY, dashed: true, pts: months.map((m) => ({ x: monthMs(m.month), y: m.t_normal })) },
          ]}
        />
        <DataTable
          caption={`${t("chartTemp")}, °C`}
          columns={[t("colMonth"), t("legendObserved"), t("legendNormal"), t("colAnomaly"), t("colHotDays", { t: data.hot_day_threshold_c })]}
          rows={months.map((m) => [m.month, fmt.num(m.t_mean, 1), fmt.num(m.t_normal, 1), fmt.num(m.t_anomaly, 1), m.hot_days === null ? t("noData") : m.hot_days])}
        />
      </ChartCard>

      <ChartCard title={t("chartNdvi")} source={`MODIS · ${t("ndviPixels", { n: data.ndvi.n_field_pixels ?? 0 })}`} period={period} kind="observation">
        {data.ndvi.available && comps.length > 0 ? (
          <TimeChart
            title={t("chartNdvi")}
            unit="NDVI"
            digits={2}
            empty={t("noData")}
            ticks={dayTicks(comps)}
            series={[
              { kind: "band", label: t("legendBandPixels"), color: BAND, pts: comps.map((c) => ({ x: dayMs(c.date), lo: c.p10, hi: c.p90 })) },
              { kind: "line", label: t("legendMedianYears"), color: GREY, dashed: true, pts: comps.map((c) => ({ x: dayMs(c.date), y: c.median })) },
              { kind: "line", label: t("legendField"), color: GREEN, pts: comps.map((c) => ({ x: dayMs(c.date), y: c.ndvi })) },
            ]}
          />
        ) : (
          <p className="notice">{t("ndviNone")}</p>
        )}
        <DataTable
          caption="NDVI"
          columns={[t("colDate"), "NDVI", t("legendMedianYears"), "P10", "P90", t("colValid")]}
          rows={comps.map((c) => [c.date, fmt.num(c.ndvi, 3), fmt.num(c.median, 3), fmt.num(c.p10, 3), fmt.num(c.p90, 3), fmt.share(c.valid_fraction)])}
        />
      </ChartCard>

      <ChartCard title={t("chartSmap")} source="NASA SMAP" period={period} kind="observation">
        {data.soil_moisture.available && days.length > 0 ? (
          <TimeChart
            title={t("chartSmap")}
            unit={t("unitM3")}
            digits={2}
            empty={t("noData")}
            ticks={dayTicks(days)}
            series={[{ kind: "dots", label: t("legendSmapDay"), color: BLUE, pts: days.map((d) => ({ x: dayMs(d.date), y: d.sm })) }]}
          />
        ) : (
          <p className="notice">{t("smapNone")}</p>
        )}
        <DataTable
          caption={`SMAP, ${t("unitM3")}`}
          columns={[t("colDate"), t("unitM3")]}
          rows={days.map((d) => [d.date, fmt.num(d.sm, 3)])}
        />
        <h4 className="sub-title">{t("smapByYear")}</h4>
        <TimeChart
          title={t("smapByYear")}
          unit="%"
          empty={t("noData")}
          zero
          ticks={ratioRows.map((r) => ({ x: Date.UTC(r.year, 0, 1), label: String(r.year) }))}
          refLine={{ y: 100, label: t("legendNormalPct") }}
          series={[
            {
              kind: "bars",
              label: t("legendSmapRatio"),
              color: BLUE,
              barWidth: 365 * DAY,
              pts: ratioRows.map((r) => ({ x: Date.UTC(r.year, 0, 1), y: r.smap_ratio === null ? null : r.smap_ratio * 100, mark: r.year === year, faded: r.year >= 2025 })),
            },
          ]}
        />
        <DataTable
          caption={t("smapByYear")}
          columns={[t("colYear"), t("colSmapSpring"), t("colPctNormal")]}
          rows={seasons.map((r) => [r.year, fmt.num(r.smap_spring, 3), pct(r.smap_ratio)])}
        />
        <p className="small">{t("warnSmap2025")}</p>
      </ChartCard>
    </>
  );
}
