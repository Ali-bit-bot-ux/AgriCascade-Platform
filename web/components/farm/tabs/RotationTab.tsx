"use client";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { errorKey } from "@/lib/farm/errors";
import { compareBody, defaultSettings, saveBody, weightShares, type RotationSettings } from "@/lib/farm/rotation";
import { rotationSchema, savedSchema, type Rotation } from "@/lib/farm/rotationSchemas";
import { farmConfigSchema, type FarmConfig, type FieldRecord } from "@/lib/farm/schemas";
import { useFarm } from "@/lib/farm/useFarm";
import { dictionaries } from "@/lib/i18n";
import { useI18n } from "../../I18n";
import { ErrorBox, Loading } from "../../Status";
import { RotationForm } from "../rotation/RotationForm";
import { ReportButtons } from "../rotation/ReportButtons";
import { SavedRuns } from "../rotation/SavedRuns";
import { VariantCards } from "../rotation/VariantCards";
import { VariantDetails } from "../rotation/VariantDetails";
import { useSavedDate } from "../rotation/useSavedDate";
import { Warnings } from "../Warnings";

const ownName = { ru: dictionaries.ru.rotOwnTitle, kk: dictionaries.kk.rotOwnTitle, en: dictionaries.en.rotOwnTitle };

export function RotationTab({ field, dryYears }: { field: FieldRecord; dryYears: number[] }) {
  const { t } = useI18n();
  const config = useFarm(farmConfigSchema, "/config");
  if (config.status === "error") return <ErrorBox onRetry={config.reload} message={t(errorKey(config.error))} />;
  if (!config.data) return <Loading />;
  return <Planner field={field} dryYears={dryYears} config={config.data} />;
}

function Planner({ field, dryYears, config }: { field: FieldRecord; dryYears: number[]; config: FarmConfig }) {
  const { t } = useI18n();
  const savedDate = useSavedDate();
  const [settings, setSettings] = useState<RotationSettings>(() => defaultSettings(config));
  const [openId, setOpenId] = useState<number | null>(null);
  const body = useMemo(() => JSON.stringify(compareBody(field, settings, config, ownName)), [field, settings, config]);
  const ready = settings.weights === null || weightShares(settings.weights) !== null;
  const live = useFarm(rotationSchema, openId === null && ready ? "/rotations/compare" : null, body);
  const saved = useFarm(savedSchema, openId === null ? null : `/analyses/${openId}`);
  const current = openId === null ? live : saved;
  const data = openId === null ? live.data : (saved.data?.result ?? null);

  return (
    <>
      {openId === null ? (
        <RotationForm settings={settings} config={config} dryYears={dryYears} onChange={setSettings} />
      ) : (
        <section className="sheet entry" data-testid="saved-open">
          {saved.data && (
            <>
              <h3>{saved.data.title || t("rotSavedUntitled")}</h3>
              <p>{t("rotViewing", { date: savedDate(saved.data.created_at) })}</p>
            </>
          )}
          <button type="button" className="secondary" onClick={() => setOpenId(null)}>
            <ArrowLeft aria-hidden="true" />
            {t("rotBack")}
          </button>
        </section>
      )}
      <Caveats field={field} />
      {current.status === "loading" && <Loading label={t("rotCalculating")} />}
      {current.status === "error" && <ErrorBox onRetry={current.reload} message={t(errorKey(current.error))} />}
      {data && <Results data={data} config={config} />}
      {data && (
        <ReportButtons
          key={openId ?? body}
          fieldId={field.id}
          fieldName={field.name}
          source={openId === null ? { body: saveBody("", settings, config, ownName) } : { savedId: openId }}
        />
      )}
      <SavedRuns
        fieldId={field.id}
        config={config}
        makeBody={openId === null ? (title) => saveBody(title, settings, config, ownName) : null}
        canSave={data !== null}
        onOpen={setOpenId}
        onDeleted={(id) => setOpenId((open) => (open === id ? null : open))}
      />
    </>
  );
}

// What the numbers rest on. Shown before the results, not after them.
function Caveats({ field }: { field: FieldRecord }) {
  const { t } = useI18n();
  return (
    <section className="reliability" aria-labelledby="rot-caveat" data-testid="rotation-caveats">
      <h3 id="rot-caveat">
        <AlertTriangle size={20} aria-hidden="true" />
        {t("rotCaveatTitle")}
      </h3>
      <ul>
        <li>{t("rotCaveatYield")}</li>
        <li>{t("rotCaveatFlip")}</li>
        <li>{t("rotCaveatPrices")}</li>
        {field.history.length === 0 && <li>{t("rotHistoryEmpty")}</li>}
        {field.history.length > 0 && field.history_is_scenario && <li>{t("rotHistoryScenario")}</li>}
        <li>{t("rotCaveatAgronomist")}</li>
      </ul>
    </section>
  );
}

function Results({ data, config }: { data: Rotation; config: FarmConfig }) {
  const [picked, setPicked] = useState<string | null>(null);
  const variant = data.variants.find((v) => v.id === picked) ?? data.variants.find((v) => v.id === data.best_variant_id) ?? data.variants[0];
  return (
    <>
      <VariantCards data={data} config={config} selected={variant.id} onSelect={setPicked} />
      <VariantDetails data={data} variant={variant} config={config} />
      <Warnings warnings={data.warnings} />
    </>
  );
}
