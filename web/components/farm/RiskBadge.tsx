"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, CircleCheck, CircleHelp, TriangleAlert } from "lucide-react";
import type { DictKey } from "@/lib/i18n";
import { riskSchema, type RiskLevel } from "@/lib/farm/schemas";
import { useFarm } from "@/lib/farm/useFarm";
import { useI18n } from "../I18n";

const labels: Record<RiskLevel, DictKey> = {
  low: "riskLow",
  moderate: "riskModerate",
  high: "riskHigh",
  unknown: "riskUnknown",
};
const icons = { low: CircleCheck, moderate: TriangleAlert, high: AlertTriangle, unknown: CircleHelp } as const;

export function RiskLevelTag({ level }: { level: RiskLevel }) {
  const { t } = useI18n();
  const Icon = icons[level];
  return (
    <span className="risk-tag" data-level={level}>
      <Icon size={15} aria-hidden="true" />
      {t(labels[level])}
    </span>
  );
}

// Last risk level of one field. Requests are staggered by `delayMs` so a long list does not
// start many heavy calculations at once. The level is a model estimate and is labelled so.
export function RiskBadge({ fieldId, delayMs }: { fieldId: number; delayMs: number }) {
  const { t } = useI18n();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);
  const risk = useFarm(riskSchema, ready ? `/fields/${fieldId}/risk` : null);
  return (
    <div className="risk-line" data-testid={`risk-${fieldId}`}>
      <span className="small">{t("riskLast")}</span>
      {risk.status === "ok" && risk.data ? (
        <>
          <RiskLevelTag level={risk.data.overall} />
          <span className="small">{t("riskSeason", { year: risk.data.latest_season })}</span>
        </>
      ) : risk.status === "error" ? (
        <span className="small">{t("noData")}</span>
      ) : (
        <span className="small">{t("riskCalculating")}</span>
      )}
    </div>
  );
}
