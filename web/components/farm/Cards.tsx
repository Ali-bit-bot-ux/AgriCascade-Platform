"use client";
import type { DictKey } from "@/lib/i18n";
import { useI18n } from "../I18n";

export type Kind = "observation" | "reanalysis" | "estimate" | "statistic";
const kindKeys: Record<Kind, DictKey> = {
  observation: "kindObservation",
  reanalysis: "kindReanalysis",
  estimate: "kindEstimate",
  statistic: "kindStatistic",
};

export function KindBadge({ kind }: { kind: Kind }) {
  const { t } = useI18n();
  return (
    <span className="kind" data-kind={kind}>
      {t(kindKeys[kind])}
    </span>
  );
}

// One number with its unit, source and period. A missing value shows "no data", never 0.
export function Stat({
  label,
  value,
  unit,
  source,
  period,
  kind,
}: {
  label: string;
  value: string | null;
  unit?: string;
  source: string;
  period?: string;
  kind: Kind;
}) {
  const { t } = useI18n();
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        <span className="stat-value">
          {value ?? t("noData")}
          {value !== null && unit ? <small> {unit}</small> : null}
        </span>
        <span className="stat-meta">
          <KindBadge kind={kind} /> {source}
          {period ? ` · ${period}` : ""}
        </span>
      </dd>
    </div>
  );
}

export function ChartCard({
  title,
  source,
  period,
  kind,
  children,
}: {
  title: string;
  source: string;
  period: string;
  kind: Kind;
  children: React.ReactNode;
}) {
  return (
    <section className="sheet panel chart-card">
      <h3>{title}</h3>
      {children}
      <p className="small chart-source">
        <KindBadge kind={kind} /> {source} · {period}
      </p>
    </section>
  );
}
