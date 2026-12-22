"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, MapPinned, Pencil, Trash2 } from "lucide-react";
import { z } from "zod";
import { catalogSchema } from "@/lib/schemas";
import { entityName, regionEnglish } from "@/lib/entities";
import { farmRequest } from "@/lib/farm/api";
import { errorKey } from "@/lib/farm/errors";
import { fieldSchema, overviewSchema } from "@/lib/farm/schemas";
import { useFarm } from "@/lib/farm/useFarm";
import type { DictKey } from "@/lib/i18n";
import { useRemote } from "@/lib/useRemote";
import { useI18n } from "../I18n";
import { ErrorBox, Loading } from "../Status";
import { ConfirmDialog } from "./ConfirmDialog";
import { Tabs } from "./Tabs";
import { AdviceTab } from "./tabs/AdviceTab";
import { BareSoilTab } from "./tabs/BareSoilTab";
import { ClimateTab } from "./tabs/ClimateTab";
import { OverviewTab } from "./tabs/OverviewTab";
import { RotationTab } from "./tabs/RotationTab";

const TABS = ["overview", "climate", "bare", "rotation", "advice"] as const;
type TabId = (typeof TABS)[number];
const tabKeys: Record<TabId, DictKey> = {
  overview: "tabOverview",
  climate: "tabClimate",
  bare: "tabBare",
  rotation: "tabRotation",
  advice: "tabAdvice",
};
const noContent = z.undefined();

export function FieldPage() {
  const { t, lang, fmt } = useI18n();
  const id = Number(useParams<{ id: string }>().id);
  const router = useRouter();
  const search = useSearchParams();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const field = useFarm(fieldSchema, Number.isInteger(id) ? `/fields/${id}` : null);
  const overview = useFarm(overviewSchema, Number.isInteger(id) ? `/fields/${id}/overview` : null);
  const catalog = useRemote(catalogSchema, "/api/catalog");
  const requested = search.get("tab");
  const tab: TabId = TABS.find((x) => x === requested) ?? "overview";

  if (field.status === "error") {
    return (
      <div className="stack">
        <ErrorBox onRetry={field.reload} message={t(errorKey(field.error))} />
        <Link href="/fields" className="link">
          <ArrowLeft aria-hidden="true" />
          {t("backToFields")}
        </Link>
      </div>
    );
  }
  if (!field.data) return <Loading />;
  const f = field.data;
  const region = catalog.data?.regions.find((r) => r.id === f.region);
  const regionName = region ? entityName(region, lang, regionEnglish) : f.region;

  const remove = async () => {
    setBusy(true);
    try {
      await farmRequest(noContent, `/fields/${f.id}`, { method: "DELETE" });
      router.push("/fields");
    } catch (e) {
      setConfirm(false);
      setDeleteError(t(errorKey(e)));
      setBusy(false);
    }
  };
  const select = (next: string) => router.replace(`/fields/${f.id}?tab=${next}`, { scroll: false });

  return (
    <div className="stack">
      <section className="sheet entry">
        <Link href="/fields" className="link back-link">
          <ArrowLeft aria-hidden="true" />
          {t("backToFields")}
        </Link>
        <div className="row-between wrap-row">
          <div className="sheet-title">
            <span className="icon-box">
              <MapPinned aria-hidden="true" />
            </span>
            <div>
              <h2 data-step-heading tabIndex={-1}>
                {f.name}
              </h2>
              <p className="small">
                {regionName} · {t("areaLabel")}: {fmt.num(f.area_ha, 1)} {t("unitHa")}
              </p>
            </div>
          </div>
          <div className="inline-actions">
            <Link href={`/fields/${f.id}/edit`} className="secondary">
              <Pencil aria-hidden="true" />
              {t("edit")}
            </Link>
            <button type="button" className="secondary danger-outline" onClick={() => setConfirm(true)}>
              <Trash2 aria-hidden="true" />
              {t("deleteField")}
            </button>
          </div>
        </div>
        {deleteError && (
          <p className="notice alert field-notice" role="alert">
            {deleteError}
          </p>
        )}
      </section>
      <Tabs
        label={t("tabsLabel")}
        value={tab}
        onChange={select}
        items={TABS.map((x) => ({ id: x, label: t(tabKeys[x]) }))}
      />
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="stack">
        {tab === "overview" && <OverviewTab field={f} overview={overview} catalog={catalog.data} regionName={regionName} />}
        {tab === "climate" && <ClimateTab fieldId={f.id} overviewWarnings={overview.data?.warnings ?? []} />}
        {tab === "bare" && <BareSoilTab fieldId={f.id} />}
        {tab === "rotation" && <RotationTab field={f} dryYears={overview.data?.drought.dry_years ?? []} />}
        {tab === "advice" && <AdviceTab field={f} catalog={catalog.data} />}
      </div>
      {confirm && (
        <ConfirmDialog
          title={t("deleteTitle", { name: f.name })}
          text={t("deleteText")}
          confirmLabel={t("deleteConfirm")}
          danger
          busy={busy}
          onCancel={() => setConfirm(false)}
          onConfirm={() => void remove()}
        />
      )}
    </div>
  );
}
