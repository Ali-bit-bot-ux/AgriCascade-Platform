"use client";
import { ArrowLeft, Info, Printer, Stethoscope } from "lucide-react";
import type { Advice, Catalog } from "@/lib/schemas";
import type { Field } from "@/lib/field";
import type { Remote } from "@/lib/useRemote";
import { describeField } from "@/lib/names";
import { useI18n } from "./I18n";
import { ErrorBox, Loading } from "./Status";
import { EvidenceBadge } from "./Evidence";
import { Practices } from "./Practices";
import { References } from "./References";
import { FitNote } from "./FieldStep";

type Horizon = keyof Advice["actions"];
const columns: { key: Horizon; title: "horizonEmergency" | "horizonSeason" | "horizonStrategic" }[] = [
  { key: "emergency", title: "horizonEmergency" },
  { key: "season", title: "horizonSeason" },
  { key: "strategic", title: "horizonStrategic" },
];

export function AdviceStep({
  catalog,
  field,
  advice,
  onBack,
}: {
  catalog: Catalog;
  field: Field;
  advice: Remote<Advice>;
  onBack: () => void;
}) {
  const { t, lang } = useI18n();
  const info = describeField(catalog, field, lang);
  const data = advice.data;
  const content = lang === "en" ? "ru" : undefined;
  return (
    <div className="stack">
      <section className="sheet entry">
        <div className="sheet-title">
          <span className="icon-box">
            <Stethoscope aria-hidden="true" />
          </span>
          <h2 data-step-heading tabIndex={-1}>
            {t("adviceTitle")}
          </h2>
        </div>
        <p className="intro" style={{ marginBottom: 0 }}>
          {t("adviceIntro", { crop: info.cropName, soil: info.soilName })}
        </p>
        <FitNote catalog={catalog} field={field} />
        {lang === "en" && (
          <p className="notice field-notice" data-testid="en-note">
            <Info size={18} aria-hidden="true" />
            {t("adviceEnNote")}
          </p>
        )}
      </section>
      {advice.status === "loading" && <Loading />}
      {advice.status === "error" && <ErrorBox onRetry={advice.retry} />}
      {data && (
        <>
          {(data.match !== "exact" || data.stage_warning || data.risk_mechanism) && (
            <section className="sheet panel" lang={content}>
              {data.match !== "exact" && (
                <p className="notice warn">
                  {t(data.match === "soil_only" ? "adviceMatchSoilOnly" : "adviceMatchTemplate")}
                </p>
              )}
              {data.stage_warning && (
                <p style={{ marginTop: 10 }}>
                  <strong>{t("adviceStageWarning")}:</strong> {data.stage_warning}
                </p>
              )}
              {data.risk_mechanism && (
                <p style={{ marginTop: 10 }}>
                  <strong>{t("adviceMechanism")}:</strong> {data.risk_mechanism}
                </p>
              )}
            </section>
          )}
          <section className="sheet panel">
            <div className="row-between" style={{ flexWrap: "wrap", marginBottom: 12 }}>
              <h3>{t("adviceEvidence")}</h3>
              <EvidenceBadge evidence={data.evidence} />
            </div>
            {data.evidence.note && <p className="small" lang={content}>{data.evidence.note}</p>}
            <div className="advice-columns" style={{ marginTop: 14 }} lang={content}>
              {columns.map(({ key, title }) => (
                <div key={key} className="advice-col" data-testid={`actions-${key}`}>
                  <h4>{t(title)}</h4>
                  {data.actions[key].length === 0 ? (
                    <p className="small">{t("actionsEmpty")}</p>
                  ) : (
                    <ul>
                      {data.actions[key].map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
          <Practices practices={data.practices} references={data.references} />
          <References references={data.references} />
          <p className="notice warn" data-testid="agronomist-note">
            <Info size={18} aria-hidden="true" />
            {t("agronomistNote")}
          </p>
        </>
      )}
      <div className="form-actions split no-print">
        <button type="button" className="link" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
          {t("step2")}
        </button>
        <button type="button" className="secondary" onClick={() => window.print()}>
          <Printer aria-hidden="true" />
          {t("print")}
        </button>
      </div>
    </div>
  );
}