"use client";
import { entityName, soilEnglish } from "@/lib/entities";
import type { Catalog } from "@/lib/schemas";
import type { Errors, FormState } from "@/lib/farm/form";
import { textures } from "@/lib/farm/schemas";
import type { DictKey } from "@/lib/i18n";
import { useI18n } from "../I18n";
import { SelectField, TextField } from "./fields";

const textureKeys: Record<(typeof textures)[number], DictKey> = {
  sand: "textureSand",
  sandy_loam: "textureSandyLoam",
  loam: "textureLoam",
  clay_loam: "textureClayLoam",
  clay: "textureClay",
};

// Soil of the field as the farmer knows it. The type is one of the seven catalog soils or "I do not know".
export function SoilPanel({
  form,
  errors,
  catalog,
  onChange,
}: {
  form: FormState;
  errors: Errors;
  catalog: Catalog;
  onChange: (patch: Partial<FormState>) => void;
}) {
  const { t, lang } = useI18n();
  const err = (key: keyof Errors, text: DictKey) => (errors[key] ? t(text) : null);
  return (
    <section className="sheet entry" aria-labelledby="soil-title">
      <h3 id="soil-title">{t("soilTitle")}</h3>
      <p className="hint">{t("soilHint")}</p>
      <div className="field-grid">
        <div className="wide">
          <SelectField
            id="soil-type"
            label={t("soilType")}
            value={form.soilType}
            onChange={(soilType) => onChange({ soilType })}
            options={[
              { value: "", label: t("soilUnknown") },
              ...catalog.soils.map((s) => ({ value: s.id, label: entityName(s, lang, soilEnglish) })),
            ]}
          />
        </div>
        <TextField
          id="humus"
          label={t("humus")}
          inputMode="decimal"
          value={form.humus}
          error={err("humus", "errHumus")}
          onChange={(humus) => onChange({ humus })}
        />
        <TextField
          id="ph"
          label={t("ph")}
          inputMode="decimal"
          value={form.ph}
          error={err("ph", "errPh")}
          onChange={(ph) => onChange({ ph })}
        />
        <SelectField
          id="texture"
          label={t("texture")}
          value={form.texture}
          onChange={(texture) => onChange({ texture })}
          options={[{ value: "", label: t("notSpecified") }, ...textures.map((x) => ({ value: x, label: t(textureKeys[x]) }))]}
        />
        <TextField
          id="survey-year"
          type="number"
          inputMode="numeric"
          label={t("surveyYear")}
          value={form.surveyYear}
          error={err("surveyYear", "errSurveyYear")}
          onChange={(surveyYear) => onChange({ surveyYear })}
        />
        <div className="wide">
          <TextField
            id="soil-notes"
            label={t("soilNotes")}
            maxLength={1000}
            value={form.soilNotes}
            onChange={(soilNotes) => onChange({ soilNotes })}
          />
        </div>
      </div>
    </section>
  );
}
