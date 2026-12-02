"use client";
import type { Advice } from "@/lib/schemas";
import type { DictKey } from "@/lib/i18n";
import { shortReference } from "@/lib/references";
import { useI18n } from "./I18n";
import { EvidenceBadge } from "./Evidence";

const horizonKeys: Record<Advice["practices"][number]["horizon"], DictKey> = {
  emergency: "horizonEmergency",
  season: "horizonSeason",
  strategic: "horizonStrategic",
};

export function Practices({
  practices,
  references,
}: {
  practices: Advice["practices"];
  references: Advice["references"];
}) {
  const names = new Map(references.map((r) => [r.id, shortReference(r)]));
  const { t, lang } = useI18n();
  const content = lang === "en" ? "ru" : undefined;
  return (
    <section className="sheet panel" aria-labelledby="practices-title">
      <h3 id="practices-title">{t("practicesTitle")}</h3>
      <div className="practice-list">
        {practices.map((p) => (
          <article key={p.id} className="practice" lang={content}>
            <h4>{p.name}</h4>
            <div>
              <EvidenceBadge evidence={p.evidence} />
            </div>
            <dl>
              <div>
                <dt>{t("practiceHorizon")}</dt>
                <dd>{t(horizonKeys[p.horizon])}</dd>
              </div>
              {p.effect && (
                <div>
                  <dt>{t("practiceEffect")}</dt>
                  <dd>{p.effect}</dd>
                </div>
              )}
              {p.protocol && (
                <div>
                  <dt>{t("practiceProtocol")}</dt>
                  <dd>{p.protocol}</dd>
                </div>
              )}
              {p.limitations && (
                <div>
                  <dt>{t("practiceLimits")}</dt>
                  <dd>{p.limitations}</dd>
                </div>
              )}
              {p.reference_ids.length > 0 && (
                <div>
                  <dt>{t("practiceSources")}</dt>
                  <dd>
                    {p.reference_ids.map((id, i) => (
                      <span key={id}>
                        {i > 0 && ", "}
                        <a href={`#ref-${id}`}>{names.get(id) ?? id}</a>
                      </span>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
            {p.evidence.note && <p className="small">{p.evidence.note}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}