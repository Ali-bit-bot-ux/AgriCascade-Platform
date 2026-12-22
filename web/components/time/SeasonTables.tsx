"use client";
import { litShare, type Season, type SeasonStats, type TimeMachineData } from "@/lib/timeMachine";
import { useI18n } from "../I18n";

type Regions = { id: string; name: string }[];

export function RegionTable({ season, today, regions }: { season: Season; today: string; regions: Regions }) {
  const { t, fmt } = useI18n();
  const rows = [
    ...season.regions.map((r) => ({
      id: r.region,
      name: regions.find((x) => x.id === r.region)?.name ?? r.region,
      stats: r.stats,
      points: season.points.filter((p) => p.region === r.region),
    })),
    { id: "all", name: t("tmAll"), stats: season.total, points: season.points },
  ];
  const day = (value: string | null) => (value === null ? t("tmFew") : fmt.date(value));
  const lead = (s: SeasonStats) => (s.lead.median === null ? t("tmFew") : fmt.num(s.lead.median, 0));
  return (
    <section className="sheet panel" aria-labelledby="tm-table-title">
      <h3 id="tm-table-title">{t("tmTableTitle")}</h3>
      <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="tm-table-title">
        <table className="tm-table" data-testid="tm-regions">
          <thead>
            <tr>
              <td rowSpan={2} />
              <th scope="colgroup" colSpan={2}>{t("tmTableNow", { date: fmt.date(today) })}</th>
              <th scope="colgroup" colSpan={5}>{t("tmTableSeason")}</th>
            </tr>
            <tr>
              <th scope="col">{t("tmColSmai")}</th>
              <th scope="col">{t("tmColNdvi")}</th>
              <th scope="col">{t("tmColSmaiDate")}</th>
              <th scope="col">{t("tmColNdviDate")}</th>
              <th scope="col">{t("tmColLead")}</th>
              <th scope="col">{t("tmColBad")}</th>
              <th scope="col">{t("tmColFalse")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} data-region={r.id}>
                <th scope="row">{r.name}</th>
                <td>{fmt.share(litShare(r.points, "smai", today))}</td>
                <td>{fmt.share(litShare(r.points, "ndvi", today))}</td>
                <td>{day(r.stats.smai_date)}</td>
                <td>{day(r.stats.ndvi_date)}</td>
                <td>{lead(r.stats)}</td>
                <td>{fmt.share(r.stats.bad_share)}</td>
                <td>{t("tmOf", { a: r.stats.false_alarms, b: r.stats.smai_alarms })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small tm-note">{t("tmTableNote")}</p>
    </section>
  );
}

export function YearsTable({ data, year }: { data: TimeMachineData; year: number }) {
  const { t, fmt } = useI18n();
  return (
    <section className="sheet panel" aria-labelledby="tm-years-title">
      <h3 id="tm-years-title">{t("tmYearsTitle")}</h3>
      <p>{t("tmYearsIntro", { from: data.baseline[0], to: data.baseline[1] })}</p>
      <div className="table-scroll tm-note" tabIndex={0} role="region" aria-labelledby="tm-years-title">
        <table className="tm-table" data-testid="tm-years">
          <thead>
            <tr>
              <th scope="col">{t("tmColYear")}</th>
              <th scope="col">{t("tmColSmai")}</th>
              <th scope="col">{t("tmColNdvi")}</th>
              <th scope="col">{t("tmColRain")}</th>
              <th scope="col">{t("tmColBad")}</th>
              <th scope="col">{t("tmColFalse")}</th>
              <th scope="col">{t("tmColMissed")}</th>
            </tr>
          </thead>
          <tbody>
            {data.seasons.map(({ year: y, total: s }) => (
              <tr key={y} data-year={y} aria-current={y === year ? "true" : undefined}>
                <th scope="row">{y}</th>
                <td>{fmt.share(s.smai_share)}</td>
                <td>{fmt.share(s.ndvi_share)}</td>
                <td>{fmt.share(s.rain_share)}</td>
                <td>{fmt.share(s.bad_share)}</td>
                <td>{t("tmOf", { a: s.false_alarms, b: s.smai_alarms })}</td>
                <td>{t("tmOf", { a: s.missed, b: s.bad_points })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small tm-note">{t("tmYearsNote")}</p>
    </section>
  );
}
