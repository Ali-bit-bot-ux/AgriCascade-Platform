"use client";
import { Pause, Play } from "lucide-react";
import { dayToDate, LAST_DAY } from "@/lib/timeMachine";
import { useI18n } from "../I18n";

const MONTH_STARTS = [0, 31, 61]; // 1 May, 1 June, 1 July

export function DateControl({
  year,
  day,
  playing,
  onDay,
  onToggle,
}: {
  year: number;
  day: number;
  playing: boolean;
  onDay: (day: number) => void;
  onToggle: () => void;
}) {
  const { t, fmt } = useI18n();
  const today = fmt.date(dayToDate(year, day));
  return (
    <div className="tm-control">
      <button type="button" className="primary" onClick={onToggle}>
        {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        {t(playing ? "tmPause" : "tmPlay")}
      </button>
      <output className="tm-date" data-testid="tm-date" aria-live="off">
        {today}
      </output>
      <div className="tm-slider">
        <input
          type="range"
          min={0}
          max={LAST_DAY}
          step={1}
          value={day}
          aria-label={t("tmSlider")}
          aria-valuetext={today}
          onChange={(e) => onDay(Number(e.target.value))}
        />
        <div className="tm-months" aria-hidden="true">
          {MONTH_STARTS.map((start) => (
            <span key={start} style={{ left: `${(start / LAST_DAY) * 100}%` }}>
              {fmt.date(dayToDate(year, start))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
