"use client";
import Link from "next/link";
import { ArrowRight, MapPinned, Plus } from "lucide-react";
import { catalogSchema, type Catalog } from "@/lib/schemas";
import { entityName, regionEnglish } from "@/lib/entities";
import { fieldsSchema, type FieldRecord } from "@/lib/farm/schemas";
import { useFarm } from "@/lib/farm/useFarm";
import { errorKey } from "@/lib/farm/errors";
import { useRemote } from "@/lib/useRemote";
import { useI18n } from "../I18n";
import { ErrorBox, Loading } from "../Status";
import { FieldOutline } from "./FieldOutline";
import { RiskBadge } from "./RiskBadge";

function FieldCard({ field, catalog, index }: { field: FieldRecord; catalog: Catalog | null; index: number }) {
  const { t, lang, fmt } = useI18n();
  const region = catalog?.regions.find((r) => r.id === field.region);
  const regionName = region ? entityName(region, lang, regionEnglish) : field.region;
  return (
    <li className="field-card sheet" data-testid="field-card">
      <Link href={`/fields/${field.id}`} className="field-card-link">
        <FieldOutline geometry={field.geometry} label={t("outlineLabel", { name: field.name })} />
        <span className="field-card-text">
          <strong>{field.name}</strong>
          <span className="small">{regionName}</span>
          <span className="small">
            {t("areaLabel")}: {fmt.num(field.area_ha, 1)} {t("unitHa")}
          </span>
        </span>
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
      <RiskBadge fieldId={field.id} delayMs={index * 350} />
    </li>
  );
}

export function FieldsPage() {
  const { t } = useI18n();
  const fields = useFarm(fieldsSchema, "/fields");
  const catalog = useRemote(catalogSchema, "/api/catalog");
  const add = (
    <Link href="/fields/new" className="primary">
      <Plus aria-hidden="true" />
      {t("addField")}
    </Link>
  );
  return (
    <div className="stack">
      <section className="sheet entry">
        <div className="row-between wrap-row">
          <div className="sheet-title">
            <span className="icon-box">
              <MapPinned aria-hidden="true" />
            </span>
            <h2 data-step-heading tabIndex={-1}>
              {t("fieldsTitle")}
            </h2>
          </div>
          {add}
        </div>
        <p className="intro" style={{ marginBottom: 0 }}>
          {t("fieldsIntro")}
        </p>
      </section>
      {fields.status === "loading" && <Loading />}
      {fields.status === "error" && fields.error?.status !== 401 && (
        <ErrorBox onRetry={fields.reload} message={t(errorKey(fields.error))} />
      )}
      {fields.data && fields.data.fields.length === 0 && (
        <section className="sheet empty" data-testid="empty-state">
          <h3>{t("emptyTitle")}</h3>
          <ol className="steps-list">
            <li>{t("emptyStep1")}</li>
            <li>{t("emptyStep2")}</li>
            <li>{t("emptyStep3")}</li>
          </ol>
          <div>{add}</div>
        </section>
      )}
      {fields.data && fields.data.fields.length > 0 && (
        <ul className="field-list">
          {fields.data.fields.map((f, i) => (
            <FieldCard key={f.id} field={f} catalog={catalog.data} index={i} />
          ))}
        </ul>
      )}
    </div>
  );
}
