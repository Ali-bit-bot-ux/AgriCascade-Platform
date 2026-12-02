"use client";
import { ExternalLink } from "lucide-react";
import type { Advice } from "@/lib/schemas";
import type { DictKey } from "@/lib/i18n";
import { safeUrl } from "@/lib/url";
import { useI18n } from "./I18n";

const accessKeys: Record<Advice["references"][number]["access"], DictKey> = {
  abstract: "accessAbstract",
  full_text: "accessFull",
  metadata_only: "accessMetadata",
};

export function References({ references }: { references: Advice["references"] }) {
  const { t, lang } = useI18n();
  return (
    <section className="sheet panel" aria-labelledby="refs-title" lang={lang === "en" ? "ru" : undefined}>
      <h3 id="refs-title">{t("referencesTitle")}</h3>
      <ol className="references">
        {references.map((r) => {
          const href = safeUrl(r.url);
          return (
            <li key={r.id} id={`ref-${r.id}`}>
              {r.authors && `${r.authors}. `}
              {r.title}
              {r.journal && `. ${r.journal}`}
              {r.year !== null && `, ${r.year}`}
              {r.finding && (
                <p className="small">
                  {t("referenceFinding")}: {r.finding}
                </p>
              )}
              <p className="small">{t(accessKeys[r.access])}</p>
              {href && (
                <a href={href} target="_blank" rel="noreferrer noopener">
                  {t("referenceOpen")}
                  <ExternalLink size={14} aria-hidden="true" />
                  <span className="sr-only"> ({t("opensInNewTab")})</span>
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}