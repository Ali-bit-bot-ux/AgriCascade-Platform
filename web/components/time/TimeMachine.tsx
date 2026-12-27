"use client";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowRight, History } from "lucide-react";
import { validationSchema } from "@/lib/schemas";
import { useRemote } from "@/lib/useRemote";
import { changeDays, dayToDate, LAST_DAY, nextDay, timeMachineSchema, type TimeMachineData } from "@/lib/timeMachine";
import type { DictKey } from "@/lib/i18n";
import { useI18n } from "../I18n";
import { useTrust } from "../Providers";
import { ErrorBox, Loading } from "../Status";
import { Reliability } from "../Reliability";
import { DateControl } from "./DateControl";
import { LeadBlock, Mistakes } from "./Findings";
import { SeasonMap } from "./SeasonMap";
import { RegionTable, YearsTable } from "./SeasonTables";

const DAY_MS = 110; // the whole season plays in about ten seconds
const REDUCED_STEP_MS = 1500;
const START_YEAR = 2021;
const shortNames: Record<string, DictKey> = {
  sko: "tmShort_sko",
  kostanay: "tmShort_kostanay",
  akmola: "tmShort_akmola",
  pavlodar: "tmShort_pavlodar",
};
const yearHints: Record<number, DictKey> = { 2021: "tmYearDry", 2024: "tmYearCalm" };

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(listener: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}
const useReducedMotion = () =>
  useSyncExternalStore(subscribeMotion, () => window.matchMedia(motionQuery).matches, () => false);

function Loaded({ data }: { data: TimeMachineData }) {
  const { t, fmt } = useI18n();
  const reduced = useReducedMotion();
  const [year, setYear] = useState(START_YEAR);
  const [day, setDay] = useState(0);
  const [playing, setPlaying] = useState(false);
  const season = data.seasons.find((s) => s.year === year) ?? data.seasons[0];
  const changes = useMemo(() => changeDays(season.points), [season]);
  const running = playing && day < LAST_DAY;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setDay(nextDay(day, reduced, changes)), reduced ? REDUCED_STEP_MS : DAY_MS);
    return () => clearTimeout(timer);
  }, [running, day, reduced, changes]);

  const toggle = () => {
    if (!running && day >= LAST_DAY) setDay(0);
    setPlaying(!running);
  };
  const today = dayToDate(season.year, day);
  const regions = season.regions.map((r) => ({
    id: r.region,
    name: shortNames[r.region] ? t(shortNames[r.region]) : r.region,
  }));
  return (
    <>
      <section className="sheet tm-bar">
        <fieldset className="tm-years">
          <legend className="sr-only">{t("tmYear")}</legend>
          {data.seasons.map((s) => (
            <label key={s.year}>
              <input
                type="radio"
                name="tm-year"
                value={s.year}
                checked={s.year === season.year}
                onChange={() => setYear(s.year)}
              />
              <span>
                <b>{s.year}</b>
                {yearHints[s.year] && <small>{t(yearHints[s.year])}</small>}
              </span>
            </label>
          ))}
        </fieldset>
        <DateControl
          year={season.year}
          day={day}
          playing={running}
          onDay={(value) => {
            setPlaying(false);
            setDay(value);
          }}
          onToggle={toggle}
        />
      </section>
      <div className="two-col">
        <SeasonMap points={season.points} layer="smai" today={today} regions={regions} />
        <SeasonMap points={season.points} layer="ndvi" today={today} regions={regions} />
      </div>
      <div>
        <ul className="legend tm-legend">
          {[true, false].map((lit) => (
            <li key={String(lit)}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <circle className={lit ? "tm-dot lit" : "tm-dot"} cx={8} cy={8} r={lit ? 6 : 4.5} />
              </svg>
              {t(lit ? "tmLegendOn" : "tmLegendOff")}
            </li>
          ))}
          <li>{t("tmLegendPoints", { n: season.total.points })}</li>
        </ul>
        <p className="small tm-note">
          {t("tmFirst", {
            smai: fmt.date(season.first_possible.smai),
            ndvi: fmt.date(season.first_possible.ndvi),
            start: fmt.date(season.window[0]),
          })}
        </p>
      </div>
      <RegionTable season={season} today={today} regions={regions} />
      <div className="two-col tm-pair">
        <LeadBlock season={season} />
        <Mistakes data={data} />
      </div>
      <YearsTable data={data} year={season.year} />
    </>
  );
}

export function TimeMachine() {
  const { t } = useI18n();
  const openTrust = useTrust();
  const data = useRemote(timeMachineSchema, "/api/time-machine");
  const validation = useRemote(validationSchema, "/api/validation");
  return (
    <div className="stack">
      <section className="sheet entry">
        <div className="sheet-title">
          <span className="icon-box">
            <History aria-hidden="true" />
          </span>
          <h1 className="tm-title">{t("tmTitle")}</h1>
        </div>
        <p className="intro" style={{ marginBottom: 0 }}>
          {t("tmIntro")}
        </p>
      </section>
      {data.status === "loading" && <Loading />}
      {data.status === "error" && <ErrorBox onRetry={data.retry} />}
      {data.data && <Loaded data={data.data} />}
      <Reliability
        validation={validation}
        onMore={openTrust}
        note={(v) => t("tmCheckNote", { from: v.years[0], to: v.years[1], points: v.points })}
      />
      <section className="sheet panel" aria-labelledby="tm-next-title">
        <h3 id="tm-next-title">{t("tmNextTitle")}</h3>
        <div className="inline-actions">
          <Link href="/advice" className="primary">
            {t("tmNextAdvice")}
            <ArrowRight aria-hidden="true" />
          </Link>
          <Link href="/fields" className="secondary">
            {t("tmNextRotation")}
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>
        <p className="small tm-note">{t("tmNextNote")}</p>
      </section>
    </div>
  );
}
