"use client";
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, Info, MapPinned } from "lucide-react";
import type { Catalog } from "@/lib/schemas";
import type { Field, Selection } from "@/lib/field";
import { yearsRange } from "@/lib/field";
import { cropEnglish, entityName, regionEnglish, soilEnglish } from "@/lib/entities";
import { describeField, stageLabel } from "@/lib/names";
import { useI18n } from "./I18n";

type SelectProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  describedBy?: string;
};

function Select({ id, label, value, onChange, options, describedBy }: SelectProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="select-box">
        <select
          id={id}
          value={value}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" />
      </div>
    </div>
  );
}

export function FitNote({ catalog, field }: { catalog: Catalog; field: Field }) {
  const { t, lang } = useI18n();
  const info = describeField(catalog, field, lang);
  const vars = { crop: info.cropName, soil: info.soilName };
  const keys = {
    risk: ["fitRiskTitle", "fitRiskText"],
    optimal: ["fitOptimalTitle", "fitOptimalText"],
    neutral: ["fitNeutralTitle", "fitNeutralText"],
  } as const;
  const [titleKey, textKey] = keys[info.fit];
  const Icon = info.fit === "risk" ? AlertTriangle : info.fit === "optimal" ? CheckCircle2 : Info;
  return (
    <div className={`notice field-notice ${info.fit === "risk" ? "warn" : ""}`} data-fit={info.fit}>
      <Icon size={18} aria-hidden="true" />
      <div>
        <strong>{t(titleKey)}</strong>
        {t(textKey, vars)}
      </div>
    </div>
  );
}

export function FieldStep({
  catalog,
  field,
  onChange,
  onNext,
}: {
  catalog: Catalog;
  field: Field;
  onChange: (patch: Partial<Selection>) => void;
  onNext: () => void;
}) {
  const { t, lang } = useI18n();
  const info = describeField(catalog, field, lang);
  const [from, to] = catalog.years;
  return (
    <form
      className="sheet entry"
      onSubmit={(e) => {
        e.preventDefault();
        onNext();
      }}
    >
      <div className="sheet-title">
        <span className="icon-box">
          <MapPinned aria-hidden="true" />
        </span>
        <h2 data-step-heading tabIndex={-1}>
          {t("fieldTitle")}
        </h2>
      </div>
      <p className="intro">{t("fieldIntro")}</p>
      <div className="field-grid">
        <Select
          id="region"
          label={t("region")}
          value={field.region}
          onChange={(region) => onChange({ region })}
          options={catalog.regions.map((r) => ({
            value: r.id,
            label: entityName(r, lang, regionEnglish),
          }))}
        />
        <Select
          id="year"
          label={t("year")}
          value={String(field.year)}
          describedBy="year-hint"
          onChange={(v) => onChange({ year: Number(v) })}
          options={yearsRange(catalog).map((y) => ({ value: String(y), label: String(y) }))}
        />
        <Select
          id="soil"
          label={t("soil")}
          value={field.soil}
          onChange={(soil) => onChange({ soil })}
          options={catalog.soils.map((s) => ({
            value: s.id,
            label: entityName(s, lang, soilEnglish),
          }))}
        />
        <Select
          id="crop"
          label={t("crop")}
          value={field.crop}
          onChange={(crop) => onChange({ crop, stage: null })}
          options={catalog.crops.map((c) => ({
            value: c.id,
            label: entityName(c, lang, cropEnglish),
          }))}
        />
        <div className="wide">
          <Select
            id="stage"
            label={t("stage")}
            value={field.stage === null ? "" : String(field.stage)}
            onChange={(v) => onChange({ stage: v === "" ? null : Number(v) })}
            options={[
              { value: "", label: t("stageAny") },
              ...info.crop.stages.map((s) => ({
                value: String(s.index),
                label: stageLabel(s.name, lang),
              })),
            ]}
          />
        </div>
      </div>
      <p id="year-hint" className="hint">
        {t("yearHint", { from, to })}
      </p>
      <FitNote catalog={catalog} field={field} />
      <div className="form-actions">
        <button type="submit" className="primary">
          {t("toSignal")}
          <ArrowRight aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}