"use client";
import { ArrowLeft, ArrowRight, Info } from "lucide-react";
import type { Catalog, Signal, Validation } from "@/lib/schemas";
import type { Field } from "@/lib/field";
import type { Remote } from "@/lib/useRemote";
import { describeField } from "@/lib/names";
import { useI18n } from "./I18n";
import { ErrorBox, Loading } from "./Status";
import { VerdictCard } from "./VerdictCard";
import { SignalChart } from "./SignalChart";
import { SignalTables } from "./SignalTables";
import { RainCard } from "./RainCard";
import { PointsMap } from "./PointsMap";
import { OutcomeBlock } from "./OutcomeBlock";
import { Reliability } from "./Reliability";

export function SignalStep({
  catalog,
  field,
  signal,
  validation,
  onBack,
  onNext,
  onTrust,
}: {
  catalog: Catalog;
  field: Field;
  signal: Remote<Signal>;
  validation: Remote<Validation>;
  onBack: () => void;
  onNext: () => void;
  onTrust: () => void;
}) {
  const { t, lang, fmt } = useI18n();
  const info = describeField(catalog, field, lang);
  const data = signal.data;
  return (
    <div className="stack">
      <section className="sheet entry">
        <h2 data-step-heading tabIndex={-1}>
          {t("signalTitle")}
        </h2>
        <p className="intro" style={{ marginBottom: 0 }}>
          {t("signalIntro", { region: info.regionName, year: field.year })}
        </p>
      </section>
      {signal.status === "loading" && <Loading />}
      {signal.status === "error" && <ErrorBox onRetry={signal.retry} />}
      {data && (
        <>
          <VerdictCard signal={data} />
      <section className="sheet explain" aria-labelledby="explain-title">
        <h3 id="explain-title">{t("explainTitle")}</h3>
        <p>{t("explainSmai")}</p>
        <p>{t("explainNdvi")}</p>
        {data && (
          <p className="small">
            <Info size={14} aria-hidden="true" />{" "}
            {t("explainRule", {
              threshold: fmt.num(data.rule.threshold, 1),
              dekads: data.rule.dekads,
            })}
          </p>
        )}
      </section>
          <section className="sheet panel" aria-labelledby="chart-title">
            <h3 id="chart-title">{t("chartTitle")}</h3>
            <SignalChart signal={data} />
            <SignalTables signal={data} />
          </section>
          <div className="two-col">
            <RainCard precip={data.precip} years={catalog.years} />
            <PointsMap points={data.points} />
          </div>
          <OutcomeBlock signal={data} />
        </>
      )}
      <Reliability validation={validation} onMore={onTrust} />
      <div className="form-actions split no-print">
        <button type="button" className="link" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
          {t("step1")}
        </button>
        <button type="button" className="primary" onClick={onNext}>
          {t("toAdvice")}
          <ArrowRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}