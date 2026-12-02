"use client";
import { History } from "lucide-react";
import type { Signal } from "@/lib/schemas";
import { leadDays } from "@/lib/verdict";
import { useI18n } from "./I18n";

// What NDVI showed afterwards. Styled apart from the signal on purpose: it is a past fact, not a forecast.
export function OutcomeBlock({ signal }: { signal: Signal }) {
  const { t, fmt } = useI18n();
  const { outcome, alarm } = signal;
  const lead = leadDays(signal);
  const share = fmt.share(outcome.event_share);
  return (
    <section className="outcome" aria-labelledby="outcome-title" data-testid="outcome">
      <span className="badge">
        <History aria-hidden="true" />
        {t("outcomeBadge")}
      </span>
      <h3 id="outcome-title">{t("outcomeTitle")}</h3>
      {outcome.event === null ? (
        <p>{t("noData")}</p>
      ) : (
        <p>{t(outcome.event ? "outcomeEventYes" : "outcomeEventNo", { share })}</p>
      )}
      <p>
        {alarm.ndvi_date
          ? t("outcomeNdviAlarm", { share: fmt.share(alarm.ndvi_share), date: fmt.date(alarm.ndvi_date) })
          : t("outcomeNdviNone")}
      </p>
      {alarm.smai_date === null ? (
        <p className="small">{t("outcomeNoSmai")}</p>
      ) : lead !== null && lead >= 0 ? (
        <p>{t("outcomeLead", { n: lead })}</p>
      ) : lead !== null ? (
        <p>{t("outcomeLeadLate", { n: Math.abs(lead) })}</p>
      ) : null}
    </section>
  );
}