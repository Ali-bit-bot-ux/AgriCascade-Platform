"use client";
import { Check, CircleAlert, CircleHelp, Eye, Minus, ShieldCheck } from "lucide-react";
import type { Signal } from "@/lib/schemas";
import { conditions, verdictLabelKey, verdictTextKey, type Condition } from "@/lib/verdict";
import { useI18n } from "./I18n";

const icons = { calm: ShieldCheck, watch: Eye, warning: CircleAlert } as const;

function ConditionItem({ met, label, detail }: { met: Condition; label: string; detail?: string }) {
  const { t } = useI18n();
  const Icon = met === null ? CircleHelp : met ? Check : Minus;
  const state = met === null ? t("condUnknown") : met ? t("condMet") : t("condNotMet");
  return (
    <li>
      <Icon size={18} aria-hidden="true" />
      <span>
        {label}: <strong>{state}</strong>
        {detail && <span className="small"> ({detail})</span>}
      </span>
    </li>
  );
}

export function VerdictCard({ signal }: { signal: Signal }) {
  const { t, fmt } = useI18n();
  const Icon = icons[signal.verdict];
  const c = conditions(signal);
  const share = fmt.share(signal.alarm.smai_share);
  const smaiDetail =
    signal.alarm.smai_share === null
      ? undefined
      : signal.alarm.smai_date
        ? t("condSmaiDetailDate", { share, date: fmt.date(signal.alarm.smai_date) })
        : t("condSmaiDetail", { share });
  return (
    <section className="verdict" data-verdict={signal.verdict} aria-labelledby="verdict-title">
      <div role="status" aria-live="polite" data-testid="verdict">
        <div className="verdict-head">
          <Icon aria-hidden="true" />
          <h3 id="verdict-title" className="verdict-label">
            <span className="small">{t("verdictLabel")}: </span>
            {t(verdictLabelKey[signal.verdict])}
          </h3>
        </div>
        <p className="verdict-text">{t(verdictTextKey[signal.verdict])}</p>
      </div>
      <ul className="conditions">
        <ConditionItem met={c.smai} label={t("condSmai")} detail={smaiDetail} />
        <ConditionItem met={c.rain} label={t("condRain")} />
      </ul>
      <p className="small" style={{ marginTop: 12 }}>
        {t("verdictNotValidated")}
      </p>
    </section>
  );
}