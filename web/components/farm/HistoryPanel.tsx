"use client";
import { Plus, Trash2 } from "lucide-react";
import type { FarmConfig } from "@/lib/farm/schemas";
import type { HistoryRow } from "@/lib/farm/form";
import { useI18n } from "../I18n";

type Props = {
  rows: HistoryRow[];
  scenario: boolean;
  crops: FarmConfig["crops"];
  max: number;
  error: string | null;
  onRows: (rows: HistoryRow[]) => void;
  onScenario: (v: boolean) => void;
};

// Crops of past years, oldest first. Each year may appear once.
export function HistoryPanel({ rows, scenario, crops, max, error, onRows, onScenario }: Props) {
  const { t, lang } = useI18n();
  const cropName = (c: FarmConfig["crops"][number]) => (lang === "en" ? (c.name.en ?? c.name.ru) : c.name[lang]);
  const years = rows.map((r) => Number(r.year)).filter(Number.isFinite);
  const add = () => {
    const year = years.length ? Math.min(...years) - 1 : new Date().getFullYear() - 1;
    onRows([{ year: String(year), crop: crops[0]?.id ?? "" }, ...rows]);
  };
  const patch = (i: number, p: Partial<HistoryRow>) => onRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <section className="sheet entry" aria-labelledby="history-title">
      <div className="row-between wrap-row">
        <h3 id="history-title">{t("historyTitle")}</h3>
        <button type="button" className="secondary" disabled={rows.length >= max} onClick={add}>
          <Plus aria-hidden="true" />
          {t("historyAdd")}
        </button>
      </div>
      <p className="hint">{t("historyHint")}</p>
      {rows.length === 0 && <p className="small">{t("historyEmpty")}</p>}
      <ul className="history-rows">
        {rows.map((r, i) => (
          <li key={i} className="history-row">
            <div className="field">
              <label htmlFor={`hy-${i}`}>{t("historyYear")}</label>
              <input
                id={`hy-${i}`}
                className="text-input"
                type="number"
                inputMode="numeric"
                min={1990}
                max={2100}
                value={r.year}
                onChange={(e) => patch(i, { year: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor={`hc-${i}`}>{t("historyCrop")}</label>
              <div className="select-box">
                <select id={`hc-${i}`} value={r.crop} onChange={(e) => patch(i, { crop: e.target.value })}>
                  {crops.map((c) => (
                    <option key={c.id} value={c.id}>
                      {cropName(c)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="button"
              className="icon-btn"
              aria-label={t("historyRemove", { year: r.year })}
              onClick={() => onRows(rows.filter((_, j) => j !== i))}
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <label className="check">
        <input type="checkbox" checked={scenario} onChange={(e) => onScenario(e.target.checked)} />
        <span>
          {t("historyScenario")}
          <span className="hint block">{t("historyScenarioHint")}</span>
        </span>
      </label>
    </section>
  );
}
