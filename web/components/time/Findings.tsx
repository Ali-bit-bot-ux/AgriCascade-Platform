"use client";
import { CircleX, Clock3 } from "lucide-react";
import type { Season, SeasonStats, TimeMachineData } from "@/lib/timeMachine";
import { useI18n } from "../I18n";

const statsOf = (season: Season | undefined, region: string): SeasonStats | null =>
  season?.regions.find((r) => r.region === region)?.stats ?? null;

// The overall median comes first. The best region is only ever shown next to it.
export function LeadBlock({ season }: { season: Season }) {
  const { t, fmt } = useI18n();
  const { lead } = season.total;
  const best = season.year === 2021 ? (statsOf(season, "sko")?.lead.median ?? null) : null;
  return (
    <section className="sheet panel" aria-labelledby="tm-lead-title" data-testid="tm-lead">
      <h3 id="tm-lead-title" className="tm-head">
        <Clock3 size={22} aria-hidden="true" />
        {t("tmLeadTitle")}
      </h3>
      {lead.median === null ? (
        <p>{t("tmLeadNone", { n: lead.n })}</p>
      ) : (
        <>
          <p className="rain-value">{t("tmLeadBig", { n: fmt.num(lead.median, 0) })}</p>
          <p className="tm-note">
            {t("tmLeadAll", {
              year: season.year,
              lo: fmt.num(lead.p25, 0),
              hi: fmt.num(lead.p75, 0),
              n: lead.n,
              share: fmt.share(lead.earlier_share),
            })}
          </p>
          {best !== null && <p className="tm-note">{t("tmLeadBest", { n: fmt.num(best, 0) })}</p>}
        </>
      )}
    </section>
  );
}

// Always visible and always about 2021, whichever season is on the maps.
export function Mistakes({ data }: { data: TimeMachineData }) {
  const { t, fmt } = useI18n();
  const season = data.seasons.find((s) => s.year === 2021);
  const pavlodar = statsOf(season, "pavlodar");
  const akmola = statsOf(season, "akmola");
  return (
    <section className="reliability tm-wrong" aria-labelledby="tm-wrong-title" data-testid="tm-wrong">
      <h3 id="tm-wrong-title">
        <CircleX size={22} aria-hidden="true" />
        {t("tmWrongTitle")}
      </h3>
      <p className="tm-wrong-year">{t("tmWrongYear")}</p>
      {pavlodar && (
        <>
          <h4>{t("tmWrongPavlodarTitle")}</h4>
          <p>
            {t("tmWrongPavlodar", {
              alarms: pavlodar.smai_alarms,
              n: pavlodar.points,
              bad: pavlodar.bad_points,
              false: pavlodar.false_alarms,
              ndvi: pavlodar.ndvi_alarms,
            })}
          </p>
        </>
      )}
      {akmola && (
        <>
          <h4>{t("tmWrongAkmolaTitle")}</h4>
          <p>
            {t("tmWrongAkmola", {
              bad: akmola.bad_points,
              n: akmola.judged_points,
              late: akmola.lead.median === null ? t("noData") : fmt.num(Math.abs(akmola.lead.median), 0),
              missed: akmola.missed,
            })}
          </p>
        </>
      )}
    </section>
  );
}
