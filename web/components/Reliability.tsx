"use client";
import { ChevronRight, TriangleAlert } from "lucide-react";
import type { Validation } from "@/lib/schemas";
import type { Remote } from "@/lib/useRemote";
import { falseAlarmsPer100 } from "@/lib/verdict";
import { useI18n } from "./I18n";
import { ErrorBox, Loading } from "./Status";

// Always visible on the signal page. The numbers come from /api/validation and are not copied into code.
export function Reliability({
  validation,
  onMore,
  note,
}: {
  validation: Remote<Validation>;
  onMore: () => void;
  note?: (v: Validation) => string; // replaces the remark about the verdict on pages that show none
}) {
  const { t, fmt } = useI18n();
  const v = validation.data;
  const falsePer100 = v ? falseAlarmsPer100(v.smai.precision) : null;
  return (
    <section className="reliability" aria-labelledby="reliability-title" data-testid="reliability">
      <h3 id="reliability-title">
        <TriangleAlert size={22} aria-hidden="true" />
        {t("reliabilityTitle")}
      </h3>
      {validation.status === "loading" && <Loading label={t("reliabilityLoading")} />}
      {validation.status === "error" && (
        <ErrorBox onRetry={validation.retry} message={t("reliabilityError")} />
      )}
      {v && note && <p style={{ marginBottom: 8 }}>{note(v)}</p>}
      {v && (
        <ul>
          {falsePer100 !== null && (
            <li>
              <ChevronRight size={16} aria-hidden="true" />
              {t("reliabilityFalse", { n: falsePer100 })}
            </li>
          )}
          {v.lead_days.median !== null && v.lead_days.ci !== null && (
            <li>
              <ChevronRight size={16} aria-hidden="true" />
              {t("reliabilityLead", {
                median: fmt.num(v.lead_days.median, 0),
                lo: fmt.num(v.lead_days.ci[0], 0),
                hi: fmt.num(v.lead_days.ci[1], 0),
              })}
            </li>
          )}
          {v.second_test && (
            <li>
              <ChevronRight size={16} aria-hidden="true" />
              {t("reliabilitySecond", {
                from: v.second_test.years[0],
                to: v.second_test.years[1],
                median: fmt.num(v.second_test.median, 0),
              })}
            </li>
          )}
          <li>
            <ChevronRight size={16} aria-hidden="true" />
            {v.hypothesis_supported ? t("reliabilitySupported") : t("reliabilityNoAdvantage")}
          </li>
        </ul>
      )}
      {!note && (
        <ul style={{ marginTop: 8 }}>
          <li>
            <ChevronRight size={16} aria-hidden="true" />
            {t("reliabilityVerdict")}
          </li>
        </ul>
      )}
      <button type="button" className="link" onClick={onMore}>
        {t("reliabilityMore")}
        <ChevronRight aria-hidden="true" />
      </button>
    </section>
  );
}