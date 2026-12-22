"use client";
import { monthDay } from "@/lib/farm/bareSoil";
import { errorKey } from "@/lib/farm/errors";
import { bareSoilSchema } from "@/lib/farm/schemas";
import { useFarm } from "@/lib/farm/useFarm";
import { useJobPolling } from "@/lib/farm/useJobPolling";
import type { DictKey } from "@/lib/i18n";
import { useI18n } from "../../I18n";
import { ErrorBox, Loading } from "../../Status";
import { ChartCard } from "../Cards";
import { DataTable } from "../charts/DataTable";
import { TimeChart } from "../charts/TimeChart";
import { JobProgress } from "../JobProgress";
import { Warnings } from "../Warnings";
import { BareSoilGrid, useMonthNames } from "./BareSoilGrid";

// Names for the thresholds and their sources; an unknown id is shown as it is.
const thresholdKeys: Record<string, [DictKey, DictKey]> = {
  ndvi_bare: ["thrNdviBare", "thrNdviBareUnit"],
  erosive_wind_ms: ["thrErosiveWind", "thrErosiveWindUnit"],
  dry_topsoil: ["thrDryTopsoil", "thrDryTopsoilUnit"],
};
const sourceNames: Record<string, string> = {
  lamb_2022: "Lamb, 2022",
  rweq_1998: "RWEQ, 1998",
  chepil_1956: "Chepil, 1956",
};

export function BareSoilTab({ fieldId }: { fieldId: number }) {
  const { t, lang, fmt } = useI18n();
  const { name, short } = useMonthNames();
  const res = useFarm(bareSoilSchema, `/fields/${fieldId}/bare-soil`);
  const { pending, live } = useJobPolling(res.data?.jobs, res.reload);
  if (res.status === "error") return <ErrorBox onRetry={res.reload} message={t(errorKey(res.error))} />;
  const d = res.data;
  if (!d) return <Loading />;

  const period = `${d.period.start_year}–${d.period.end_year}`;
  const list = (months: number[]) => months.map(name).join(", ");
  const text = (x: { ru: string; kk: string; en?: string }) => (lang === "kk" ? x.kk : lang === "en" ? (x.en ?? x.ru) : x.ru);
  const clim = d.climatology;
  const at = (m: number) => clim.find((c) => c.month === m);
  const hasClim = clim.some((c) => c.n_years > 0);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const day = (v: string) => {
    const md = monthDay(v);
    return md ? `${md.day} ${name(md.month)}` : v;
  };

  return (
    <>
      <JobProgress pending={pending} live={live} />
      <section className="sheet entry">
        <h3>{d.headline.top_months.length ? t("bareHeadline", { months: list(d.headline.top_months) }) : t("bareHeadlineNone")}</h3>
        {d.headline.top_months.length > 0 && (
          <p className="small">{t("bareHeadlinePeak", { value: fmt.num(d.headline.max_median_exposure, 2) })}</p>
        )}
        <p>{text(d.definition.exposure)}</p>
        <p className="small">{t("bareEstimateNote")}</p>
      </section>

      {d.years.some((y) => y.months.length > 0) ? (
        <BareSoilGrid data={d} />
      ) : (
        <section className="sheet empty">
          <h3>{t("bareEmptyTitle")}</h3>
          <p>{pending.length > 0 ? t("bareEmptyPending") : t("bareEmptyText")}</p>
        </section>
      )}

      <ChartCard title={t("bareClimTitle")} source={d.sources.map((s) => s.title).join(" · ")} period={period} kind="statistic">
        {hasClim ? (
          <TimeChart
            title={t("bareClimTitle")}
            unit={t("bareLegendUnit")}
            digits={2}
            zero
            empty={t("noData")}
            ticks={months.map((m) => ({ x: m, label: short(m) }))}
            series={[
              { kind: "bars", label: t("bareClimMedian"), color: "#c27c36", barWidth: 1, pts: months.map((m) => ({ x: m, y: at(m)?.n_years ? (at(m)?.exposure_median ?? null) : null })) },
              { kind: "dots", label: t("bareClimP90"), color: "#5a2a1a", pts: months.map((m) => ({ x: m, y: at(m)?.n_years ? (at(m)?.exposure_p90 ?? null) : null })) },
            ]}
          />
        ) : (
          <p className="notice">{t("bareClimEmpty")}</p>
        )}
        <DataTable
          caption={t("bareClimTitle")}
          columns={[t("colMonth"), t("bareClimMedian"), t("bareClimP90"), t("bareClimYears")]}
          rows={months.map((m) => [name(m), fmt.num(at(m)?.exposure_median, 2), fmt.num(at(m)?.exposure_p90, 2), at(m)?.n_years ?? 0])}
        />
      </ChartCard>

      <section className="sheet panel" aria-labelledby="windows-title">
        <h3 id="windows-title">{t("bareWindowsTitle")}</h3>
        <p className="small">{t("bareWindowsHint")}</p>
        {d.cover_crop_windows.length === 0 ? (
          <div className="notice">
            <div>
              <strong>{t("bareWindowsEmpty")}</strong>
              {d.cover_crop_note && <span className="block">{text(d.cover_crop_note.basis)}</span>}
              {d.cover_crop_note?.advice && <span className="block">{text(d.cover_crop_note.advice)}</span>}
            </div>
          </div>
        ) : (
          <ul className="windows">
            {d.cover_crop_windows.map((w) => (
              <li key={`${w.start}-${w.end}`} className="notice">
                <div>
                  <strong>{t("bareWindowRange", { start: day(w.start), end: day(w.end) })}</strong>
                  <span className="small block">
                    {t("bareUncertainty")}: {t(w.uncertainty === "low" ? "uncLow" : w.uncertainty === "high" ? "uncHigh" : "uncMedium")}
                  </span>
                  <span className="block">{text(w.basis)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {d.thresholds.length > 0 && (
        <section className="sheet panel" aria-labelledby="thr-title">
          <h3 id="thr-title">{t("bareThresholdsTitle")}</h3>
          <div className="table-scroll">
            <table>
              <caption className="sr-only">{t("bareThresholdsTitle")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("colParameter")}</th>
                  <th scope="col">{t("colValue")}</th>
                  <th scope="col">{t("colUnit")}</th>
                  <th scope="col">{t("colSource")}</th>
                  <th scope="col">{t("colStatus")}</th>
                </tr>
              </thead>
              <tbody>
                {d.thresholds.map((x) => (
                  <tr key={x.id}>
                    <th scope="row">{thresholdKeys[x.id] ? t(thresholdKeys[x.id][0]) : x.id}</th>
                    <td>{fmt.num(x.value, Math.abs(x.value) < 1 ? 2 : 1)}</td>
                    <td>{thresholdKeys[x.id] ? t(thresholdKeys[x.id][1]) : x.unit}</td>
                    <td>{sourceNames[x.source] ?? x.source}</td>
                    <td>{x.status === "verified" ? t("statusVerified") : t("statusAssumption")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <Warnings warnings={d.warnings} />
    </>
  );
}
