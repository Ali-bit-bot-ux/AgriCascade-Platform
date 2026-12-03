"use client";
import { ArrowLeft, Info, Printer, Stethoscope } from "lucide-react";
import type { Advice, Catalog } from "@/lib/schemas";
import type { Field } from "@/lib/field";
import type { Remote } from "@/lib/useRemote";
import { describeField } from "@/lib/names";
import { useI18n } from "./I18n";
import { ErrorBox, Loading } from "./Status";
import { FitNote } from "./FieldStep";
import { AdviceBody } from "./AdviceBody";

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
          <AdviceBody data={data} />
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