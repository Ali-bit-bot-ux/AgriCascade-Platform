"use client";
import { Check, ChevronRight } from "lucide-react";
import { useI18n } from "./I18n";
import type { DictKey } from "@/lib/i18n";

export type Step = 1 | 2 | 3;
const names: Record<Step, DictKey> = { 1: "step1", 2: "step2", 3: "step3" };

export function StepsNav({ step, onStep }: { step: Step; onStep: (s: Step) => void }) {
  const { t } = useI18n();
  return (
    <nav className="steps no-print" aria-label={t("stepsLabel")}>
      {([1, 2, 3] as const).map((n) => (
        <div key={n}>
          <button
            type="button"
            aria-current={n === step ? "step" : undefined}
            className={n <= step ? "reached" : ""}
            onClick={() => onStep(n)}
          >
            <b>{n < step ? <Check size={14} aria-hidden="true" /> : n}</b>
            <span>{t(names[n])}</span>
          </button>
          {n < 3 && <ChevronRight className="connector" size={14} aria-hidden="true" />}
        </div>
      ))}
    </nav>
  );
}