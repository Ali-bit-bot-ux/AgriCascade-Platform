"use client";
import { Info } from "lucide-react";
import type { Advice } from "@/lib/schemas";
import { useI18n } from "./I18n";
import { EvidenceBadge } from "./Evidence";
import { Practices } from "./Practices";
import { References } from "./References";

type Horizon = keyof Advice["actions"];
const columns: { key: Horizon; title: "horizonEmergency" | "horizonSeason" | "horizonStrategic" }[] = [
  { key: "emergency", title: "horizonEmergency" },
  { key: "season", title: "horizonSeason" },
  { key: "strategic", title: "horizonStrategic" },
];

// The advice itself: mechanism, actions by horizon, practices and sources. Shared by the signal flow and "My fields".
export function AdviceBody({ data }: { data: Advice }) {
  const { t, lang } = useI18n();
  const content = lang === "en" ? "ru" : undefined;
  return (
    <>
        {(data.match !== "exact" || data.stage_warning || data.risk_mechanism) && (
          <section className="sheet panel" lang={content}>
            {data.match !== "exact" && (
              <p className="notice warn">
                {t(data.match === "soil_only" ? "adviceMatchSoilOnly" : "adviceMatchTemplate")}
              </p>
            )}
            {data.stage_warning && (
              <p style={{ marginTop: 10 }}>
                <strong>{t("adviceStageWarning")}:</strong> {data.stage_warning}
              </p>
            )}
            {data.risk_mechanism && (
              <p style={{ marginTop: 10 }}>
                <strong>{t("adviceMechanism")}:</strong> {data.risk_mechanism}
              </p>
            )}
          </section>
        )}
        <section className="sheet panel">
          <div className="row-between" style={{ flexWrap: "wrap", marginBottom: 12 }}>
            <h3>{t("adviceEvidence")}</h3>
            <EvidenceBadge evidence={data.evidence} />
          </div>
          {data.evidence.note && <p className="small" lang={content}>{data.evidence.note}</p>}
          <div className="advice-columns" style={{ marginTop: 14 }} lang={content}>
            {columns.map(({ key, title }) => (
              <div key={key} className="advice-col" data-testid={`actions-${key}`}>
                <h4>{t(title)}</h4>
                {data.actions[key].length === 0 ? (
                  <p className="small">{t("actionsEmpty")}</p>
                ) : (
                  <ul>
                    {data.actions[key].map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
        <Practices practices={data.practices} references={data.references} />
        <References references={data.references} />
        <p className="notice warn" data-testid="agronomist-note">
          <Info size={18} aria-hidden="true" />
          {t("agronomistNote")}
        </p>
    </>
  );
}
