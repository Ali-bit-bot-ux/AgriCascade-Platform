"use client";
import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, Info, Pencil } from "lucide-react";
import { AdviceBody } from "../../AdviceBody";
import { cropEnglish, entityName, soilEnglish } from "@/lib/entities";
import { stageLabel } from "@/lib/names";
import { adviceSchema, type Catalog } from "@/lib/schemas";
import type { FieldRecord } from "@/lib/farm/schemas";
import { useRemote } from "@/lib/useRemote";
import { useI18n } from "../../I18n";
import { ErrorBox, Loading } from "../../Status";
import { SelectField } from "../fields";

// Advice from the AgriCascade dataset for the soil of this field and a crop chosen here.
export function AdviceTab({ field, catalog }: { field: FieldRecord; catalog: Catalog | null }) {
  const { t, lang, contentLang } = useI18n();
  const [crop, setCrop] = useState("spring_wheat");
  const [stage, setStage] = useState<number | null>(null);
  const soilId = field.soil.soil_type;
  const soil = catalog?.soils.find((s) => s.id === soilId);
  const cropData = catalog?.crops.find((c) => c.id === crop) ?? catalog?.crops[0];
  const ready = Boolean(catalog && soil && cropData);
  const advice = useRemote(
    adviceSchema,
    ready ? "/api/advice" : null,
    ready
      ? JSON.stringify({ crop_id: cropData?.id, soil_id: soilId, ...(stage === null ? {} : { stage_index: stage }), lang: contentLang })
      : undefined,
  );

  if (!catalog) return <Loading />;
  if (!soil) {
    return (
      <section className="sheet entry" data-testid="advice-no-soil">
        <h3>{t("adviceNeedSoilTitle")}</h3>
        <p>{t("adviceNeedSoilText")}</p>
        <Link href={`/fields/${field.id}/edit`} className="primary">
          <Pencil aria-hidden="true" />
          {t("adviceChooseSoil")}
        </Link>
      </section>
    );
  }
  const data = advice.data;
  const soilName = entityName(soil, lang, soilEnglish);
  return (
    <>
      <section className="sheet entry">
        <h3>{t("adviceFieldTitle")}</h3>
        <p className="intro">{t("adviceFieldIntro", { soil: soilName })}</p>
        <div className="field-grid">
          <SelectField
            id="advice-crop"
            label={t("crop")}
            value={cropData?.id ?? crop}
            onChange={(v) => {
              setCrop(v);
              setStage(null);
            }}
            options={catalog.crops.map((c) => ({ value: c.id, label: entityName(c, lang, cropEnglish) }))}
          />
          <SelectField
            id="advice-stage"
            label={t("stage")}
            value={stage === null ? "" : String(stage)}
            onChange={(v) => setStage(v === "" ? null : Number(v))}
            options={[
              { value: "", label: t("stageAny") },
              ...(cropData?.stages ?? []).map((s) => ({ value: String(s.index), label: stageLabel(s.name, lang) })),
            ]}
          />
        </div>
        {lang === "en" && (
          <p className="notice field-notice">
            <Info size={18} aria-hidden="true" />
            {t("adviceEnNote")}
          </p>
        )}
      </section>
      {advice.status === "loading" && <Loading />}
      {advice.status === "error" && <ErrorBox onRetry={advice.retry} />}
      {data && (
        <>
          {data.soil_fit === "risk" && (
            <p className="notice warn" data-testid="soil-risk">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>
                <strong className="block">{t("fitRiskTitle")}</strong>
                {t("fitRiskText", { crop: data.crop.name, soil: data.soil.name })}
              </span>
            </p>
          )}
          <AdviceBody data={data} />
        </>
      )}
    </>
  );
}
