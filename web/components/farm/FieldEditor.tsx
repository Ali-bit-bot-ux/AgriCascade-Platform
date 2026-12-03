"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MapPinned, Save, Trash2 } from "lucide-react";
import { z } from "zod";
import { catalogSchema, type Catalog } from "@/lib/schemas";
import { entityName, regionEnglish } from "@/lib/entities";
import { farmRequest } from "@/lib/farm/api";
import { errorKey } from "@/lib/farm/errors";
import {
  emptyForm,
  fromField,
  isDirty,
  isValid,
  toInput,
  validate,
  type ErrorCode,
  type Errors,
  type FormState,
} from "@/lib/farm/form";
import { farmConfigSchema, fieldSchema, type FarmConfig, type FieldRecord } from "@/lib/farm/schemas";
import { useFarm } from "@/lib/farm/useFarm";
import type { DictKey } from "@/lib/i18n";
import { useRemote } from "@/lib/useRemote";
import { useI18n } from "../I18n";
import { ErrorBox, Loading } from "../Status";
import { BoundaryPanel } from "./BoundaryPanel";
import { ConfirmDialog } from "./ConfirmDialog";
import { AreaField, SelectField, TextField } from "./fields";
import { HistoryPanel } from "./HistoryPanel";
import { SoilPanel } from "./SoilPanel";
import { useUnsavedGuard } from "./useUnsavedGuard";

const codeKeys: Record<ErrorCode, DictKey> = {
  nameRequired: "errNameRequired",
  geometryMissing: "errGeometryMissing",
  geometryTooSmall: "errGeometryTooSmall",
  geometryTooBig: "errGeometryTooBig",
  historyYear: "errHistoryYear",
  historyDuplicate: "errHistoryDuplicate",
  historyCrop: "errHistoryCrop",
  humusRange: "errHumus",
  phRange: "errPh",
  surveyRange: "errSurveyYear",
};
const noContent = z.undefined();

function EditorForm({
  initial,
  field,
  catalog,
  config,
}: {
  initial: FormState;
  field: FieldRecord | null;
  catalog: Catalog;
  config: FarmConfig;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const errors: Errors = validate(form);
  const dirty = isDirty(form, initial) && done === null;
  const { dialog, leave } = useUnsavedGuard(dirty);
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  const text = (code?: ErrorCode) => (code ? t(codeKeys[code]) : null);
  // A too large or too small contour is shown at once; other errors wait for the first save attempt.
  const geometryError = text(errors.geometry && (submitted || form.geometry ? errors.geometry : undefined));
  const show = (key: keyof Errors) => (submitted ? text(errors[key]) : null);

  useEffect(() => {
    if (done !== null) router.push(done);
  }, [done, router]);
  useEffect(() => {
    if (submitted && !isValid(errors)) summary.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitted]);

  const save = async () => {
    setSubmitted(true);
    setServerError(null);
    if (!isValid(errors)) return;
    setBusy(true);
    try {
      const saved = await farmRequest(fieldSchema, field ? `/fields/${field.id}` : "/fields", {
        method: field ? "PUT" : "POST",
        body: toInput(form),
      });
      setDone(`/fields/${saved.id}`);
    } catch (e) {
      setServerError(t(errorKey(e)));
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!field) return;
    setBusy(true);
    try {
      await farmRequest(noContent, `/fields/${field.id}`, { method: "DELETE" });
      setDone("/fields");
    } catch (e) {
      setConfirmDelete(false);
      setServerError(t(errorKey(e)));
      setBusy(false);
    }
  };
  const cancelHref = field ? `/fields/${field.id}` : "/fields";
  const problems = Object.values(errors).length;

  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <section className="sheet entry">
        <div className="sheet-title">
          <span className="icon-box">
            <MapPinned aria-hidden="true" />
          </span>
          <h2 data-step-heading tabIndex={-1}>
            {field ? t("editTitle", { name: field.name }) : t("newTitle")}
          </h2>
        </div>
        <p className="intro" style={{ marginBottom: 0 }}>
          {t("editorIntro")}
        </p>
        {submitted && problems > 0 && (
          <div ref={summary} tabIndex={-1} className="notice alert field-notice" role="alert" data-testid="error-summary">
            {t("errorSummary", { n: problems })}
          </div>
        )}
        {serverError && (
          <p className="notice alert field-notice" role="alert">
            {serverError}
          </p>
        )}
      </section>
      <BoundaryPanel geometry={form.geometry} error={geometryError} onChange={(geometry) => set({ geometry })} />
      <section className="sheet entry" aria-labelledby="general-title">
        <h3 id="general-title">{t("generalTitle")}</h3>
        <div className="field-grid">
          <div className="wide">
            <TextField
              id="name"
              label={t("fieldName")}
              required
              maxLength={80}
              placeholder={t("fieldNamePlaceholder")}
              value={form.name}
              error={show("name")}
              onChange={(name) => set({ name })}
            />
          </div>
          <SelectField
            id="region"
            label={t("region")}
            value={form.region}
            onChange={(region) => set({ region })}
            options={catalog.regions.map((r) => ({ value: r.id, label: entityName(r, lang, regionEnglish) }))}
          />
          <div className="wide">
            <AreaField id="notes" label={t("notes")} maxLength={4000} value={form.notes} onChange={(notes) => set({ notes })} />
          </div>
        </div>
      </section>
      <HistoryPanel
        rows={form.history}
        scenario={form.historyIsScenario}
        crops={config.crops}
        max={config.history.max_years}
        error={show("history")}
        onRows={(history) => set({ history })}
        onScenario={(historyIsScenario) => set({ historyIsScenario })}
      />
      <SoilPanel form={form} errors={submitted ? errors : {}} catalog={catalog} onChange={set} />
      <div className="form-actions split no-print">
        <div className="inline-actions">
          <button type="button" className="link" onClick={() => (dirty ? leave(cancelHref) : router.push(cancelHref))}>
            {t("cancel")}
          </button>
          {field && (
            <button type="button" className="secondary danger-outline" onClick={() => setConfirmDelete(true)}>
              <Trash2 aria-hidden="true" />
              {t("deleteField")}
            </button>
          )}
        </div>
        <button type="submit" className="primary" disabled={busy}>
          <Save aria-hidden="true" />
          {t("save")}
        </button>
      </div>
      {dialog}
      {confirmDelete && field && (
        <ConfirmDialog
          title={t("deleteTitle", { name: field.name })}
          text={t("deleteText")}
          confirmLabel={t("deleteConfirm")}
          danger
          busy={busy}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => void remove()}
        />
      )}
    </form>
  );
}

export function FieldEditor() {
  const { t } = useI18n();
  const params = useParams<{ id?: string }>();
  const id = params.id ? Number(params.id) : null;
  const catalog = useRemote(catalogSchema, "/api/catalog");
  const config = useFarm(farmConfigSchema, "/config");
  const field = useFarm(fieldSchema, id === null ? null : `/fields/${id}`);
  if (catalog.status === "error" || config.status === "error" || field.status === "error") {
    const error = config.error ?? field.error;
    const retry = () => {
      catalog.retry();
      config.reload();
      field.reload();
    };
    return <ErrorBox onRetry={retry} message={error ? t(errorKey(error)) : undefined} />;
  }
  const ready = catalog.data && config.data && (id === null || field.data);
  if (!ready || !catalog.data || !config.data) return <Loading />;
  const initial = field.data
    ? fromField(field.data, catalog.data.soils.map((s) => s.id))
    : emptyForm(catalog.data.regions.find((r) => r.id === "sko")?.id ?? catalog.data.regions[0]?.id ?? "sko");
  return <EditorForm key={field.data?.id ?? "new"} initial={initial} field={field.data} catalog={catalog.data} config={config.data} />;
}
