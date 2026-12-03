"use client";
import { useState } from "react";
import { cellValue, exposureColor, inkFor } from "@/lib/farm/bareSoil";
import type { BareSoil } from "@/lib/farm/schemas";
import { useI18n } from "../../I18n";
import { KindBadge } from "../Cards";

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export function useMonthNames() {
  const { fmt, lang } = useI18n();
  const name = (m: number) => fmt.month(Date.UTC(2001, m - 1, 1));
  const short = (m: number) => (lang === "kk" ? name(m).slice(0, 3) : name(m));
  return { name, short };
}

type Pos = { y: number; m: number };

function moistureLabel(source: string | null, t: (k: "bareMoistureMixed" | "noData") => string): string {
  if (source === "smap") return "SMAP";
  if (source === "power_gwettop") return "POWER GWETTOP";
  if (source === "mixed") return t("bareMoistureMixed");
  return source ?? t("noData");
}

// Years by months. Every cell is a button with a text label; arrow keys move between cells.
export function BareSoilGrid({ data }: { data: BareSoil }) {
  const { t, fmt } = useI18n();
  const { name, short } = useMonthNames();
  const [pinned, setPinned] = useState<Pos | null>(null);
  const years = [...data.years].sort((a, b) => b.year - a.year);
  const first = years[0];
  const tabPos = pinned ?? (first ? { y: first.year, m: 1 } : null);
  const cell = pinned ? years.find((y) => y.year === pinned.y)?.months.find((m) => m.month === pinned.m) : undefined;

  const move = (y: number, m: number, dy: number, dm: number) => {
    const yi = years.findIndex((r) => r.year === y);
    const target = years[yi + dy];
    const mm = m + dm;
    if (!target || mm < 1 || mm > 12) return;
    setPinned({ y: target.year, m: mm });
    requestAnimationFrame(() => document.getElementById(`bs-${target.year}-${mm}`)?.focus());
  };

  return (
    <section className="sheet panel" aria-labelledby="grid-title">
      <h3 id="grid-title">{t("bareGridTitle")}</h3>
      <div className="table-scroll">
        <div className="bare-grid" role="grid" aria-label={t("bareGridLabel")}>
          <div role="row" className="bare-row">
            <div role="columnheader" />
            {MONTHS.map((m) => (
              <div key={m} role="columnheader" className="bare-head">
                {short(m)}
              </div>
            ))}
          </div>
          {years.map((y) => (
            <div role="row" className="bare-row" key={y.year}>
              <div role="rowheader" className="bare-year">
                {y.year}
              </div>
              {MONTHS.map((m) => {
                const c = y.months.find((x) => x.month === m);
                const value = cellValue(c);
                const snow = c?.state === "snow";
                const selected = pinned?.y === y.year && pinned.m === m;
                const label = snow ? t("bareSnow") : value === null ? t("bareMissing") : fmt.num(value, 2);
                return (
                  <button
                    key={m}
                    id={`bs-${y.year}-${m}`}
                    type="button"
                    role="gridcell"
                    className="bare-cell"
                    data-state={snow ? "snow" : value === null ? "missing" : "ok"}
                    data-partial={c?.quality === "partial" ? "true" : undefined}
                    aria-selected={selected}
                    aria-label={t("bareCellLabel", { month: name(m), year: y.year, value: label, quality: t(c?.quality === "ok" ? "qualityOk" : c?.quality === "partial" ? "qualityPartial" : "qualityMissing") })}
                    tabIndex={tabPos?.y === y.year && tabPos.m === m ? 0 : -1}
                    style={value === null ? undefined : { background: exposureColor(value), color: inkFor(value) }}
                    onClick={() => setPinned({ y: y.year, m })}
                    onFocus={() => setPinned({ y: y.year, m })}
                    onKeyDown={(e) => {
                      const d: Record<string, [number, number]> = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] };
                      const step = d[e.key];
                      if (!step) return;
                      e.preventDefault();
                      move(y.year, m, step[0], step[1]);
                    }}
                  >
                    {snow ? t("bareSnowShort") : value === null ? "—" : fmt.num(value, 2)}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <ul className="bare-legend">
        <li>
          <span className="ramp" aria-hidden="true" />
          {t("bareLegendUnit")}
        </li>
        <li>
          <span className="swatch" data-state="snow" aria-hidden="true" /> {t("bareSnow")}
        </li>
        <li>
          <span className="swatch" data-state="missing" aria-hidden="true" /> {t("bareMissing")}
        </li>
        <li>
          <span className="swatch" data-partial="true" aria-hidden="true" /> {t("barePartial")}
        </li>
      </ul>
      <div className="bare-detail" aria-live="polite" data-testid="bare-detail">
        {pinned ? (
          <>
            <h4>{t("bareDetailTitle", { month: name(pinned.m), year: pinned.y })}</h4>
            <dl className="facts">
              <div><dt>{t("bareExposure")}</dt><dd>{fmt.num(cellValue(cell), 2)}</dd></div>
              <div><dt>{t("bareBareDays")}</dt><dd>{fmt.num(cell?.bare_days, 0)}</dd></div>
              <div><dt>{t("bareWindDays")}</dt><dd>{fmt.num(cell?.erosive_wind_days, 0)}</dd></div>
              <div><dt>{t("bareDryDays")}</dt><dd>{fmt.num(cell?.dry_days, 0)}</dd></div>
              <div><dt>{t("bareJointDays")}</dt><dd>{cell ? `${fmt.num(cell.joint_days, 0)} / ${cell.days_in_month}` : t("noData")}</dd></div>
              <div><dt>{t("bareMoisture")}</dt><dd>{moistureLabel(cell?.moisture_source ?? null, t)}</dd></div>
            </dl>
          </>
        ) : (
          <p className="small">{t("bareSelectHint")}</p>
        )}
      </div>
      <p className="small">
        <KindBadge kind="estimate" /> {data.sources.map((s) => s.title).join(" · ")} · {data.period.start_year}–{data.period.end_year}
      </p>
    </section>
  );
}
