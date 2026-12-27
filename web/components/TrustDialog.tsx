"use client";
import { useEffect, useRef } from "react";
import { ArrowUpRight, BookOpen, X } from "lucide-react";
import type { Validation } from "@/lib/schemas";
import type { Remote } from "@/lib/useRemote";
import { falseAlarmsPer100 } from "@/lib/verdict";
import type { Formatter } from "@/lib/format";
import { useI18n } from "./I18n";
import { ErrorBox, Loading } from "./Status";

const sources = [
  { key: "trustSourceSmap", url: "https://smap.jpl.nasa.gov/mission/description/", name: "SMAP" },
  { key: "trustSourceModis", url: "https://modis.ornl.gov/data/modis_webservice.html", name: "MODIS" },
  {
    key: "trustSourceEra5",
    url: "https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land",
    name: "ERA5-Land",
  },
  { key: "trustSourcePower", url: "https://power.larc.nasa.gov/", name: "NASA POWER" },
] as const;

function ci(fmt: Formatter, range: readonly [number, number] | null, digits: number, tpl: (lo: string, hi: string) => string) {
  return range ? tpl(fmt.num(range[0], digits), fmt.num(range[1], digits)) : null;
}

function Numbers({ v }: { v: Validation }) {
  const { t, fmt } = useI18n();
  const interval = (r: readonly [number, number] | null) =>
    ci(fmt, r, 2, (lo, hi) => t("trustInterval", { lo, hi }));
  const rows = [
    { label: t("trustRowPrecision"), a: fmt.share(v.smai.precision), b: fmt.share(v.precip.precision) },
    { label: t("trustRowRecall"), a: fmt.share(v.smai.recall), b: fmt.share(v.precip.recall) },
    { label: t("trustRowFalseRate"), a: fmt.share(v.smai.false_alarm_rate), b: fmt.share(v.precip.false_alarm_rate) },
    {
      label: t("trustRowYouden"),
      a: `${fmt.num(v.smai.youden, 2)} (${interval(v.smai.youden_ci) ?? t("noData")})`,
      b: `${fmt.num(v.precip.youden, 2)} (${interval(v.precip.youden_ci) ?? t("noData")})`,
    },
  ];
  const lead = v.lead_days;
  const falsePer100 = falseAlarmsPer100(v.smai.precision);
  return (
    <>
      <p>{t("trustIntro", { points: v.points, from: v.years[0], to: v.years[1] })}</p>
      <p>
        <strong>{v.hypothesis_supported ? t("trustHypothesisYes") : t("trustHypothesisNo")}</strong>
      </p>
      {falsePer100 !== null && <p>{t("trustFalseShare", { n: falsePer100 })}</p>}
      <div className="table-scroll" style={{ marginTop: 12 }}>
        <table>
          <caption>{t("trustTableCaption")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("trustColMetric")}</th>
              <th scope="col">{t("trustColSmai")}</th>
              <th scope="col">{t("trustColRain")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <th scope="row">{r.label}</th>
                <td>{r.a}</td>
                <td>{r.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>{t("trustLeadTitle")}</h3>
      <p>
        {lead.median === null || lead.ci === null
          ? t("noData")
          : t("trustLeadText", {
              median: fmt.num(lead.median, 0),
              lo: fmt.num(lead.ci[0], 0),
              hi: fmt.num(lead.ci[1], 0),
              n: lead.n,
              events: lead.n_events,
            })}
      </p>
      {v.second_test && (
        <p>
          {t("trustSecondText", {
            from: v.second_test.years[0],
            to: v.second_test.years[1],
            median: fmt.num(v.second_test.median, 0),
            lo: fmt.num(v.second_test.ci[0], 0),
            hi: fmt.num(v.second_test.ci[1], 0),
            n: v.second_test.n,
            events: v.second_test.n_events,
          })}
        </p>
      )}
      <h3>{t("trustReadTitle")}</h3>
      <ul style={{ display: "grid", gap: 8 }}>
        <li>{t("trustRead1")}</li>
        {lead.median !== null && lead.ci !== null && (
          <li>
            {t("trustRead2", {
              median: fmt.num(lead.median, 0),
              lo: fmt.num(lead.ci[0], 0),
              hi: fmt.num(lead.ci[1], 0),
            })}
          </li>
        )}
        <li>{t("trustRead3")}</li>
        <li>{t("trustRead4")}</li>
      </ul>
    </>
  );
}

export function TrustDialog({ validation, onClose }: { validation: Remote<Validation>; onClose: () => void }) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el?.showModal();
    return () => {
      el?.close();
      opener?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="trust-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-content">
        <div className="row-between">
          <span className="icon-box">
            <BookOpen aria-hidden="true" />
          </span>
          <button type="button" className="icon-btn" aria-label={t("close")} onClick={onClose}>
            <X aria-hidden="true" />
          </button>
        </div>
        <h2 id="trust-title">{t("trustTitle")}</h2>
        {validation.status === "loading" && <Loading label={t("reliabilityLoading")} />}
        {validation.status === "error" && <ErrorBox onRetry={validation.retry} message={t("reliabilityError")} />}
        {validation.data && <Numbers v={validation.data} />}
        <h3>{t("trustSourcesTitle")}</h3>
        <ul className="sources">
          {sources.map((s) => (
            <li key={s.name}>
              <a href={s.url} target="_blank" rel="noreferrer noopener">
                {s.name}
                <ArrowUpRight size={15} aria-hidden="true" />
                <span className="sr-only"> ({t("opensInNewTab")})</span>
              </a>
              <p className="small">{t(s.key)}</p>
            </li>
          ))}
        </ul>
        <p className="small">{t("trustSourceNote")}</p>
      </div>
    </dialog>
  );
}