"use client";
import { TriangleAlert } from "lucide-react";
import type { DataWarning } from "@/lib/farm/schemas";
import { warningKey, warningVars } from "@/lib/farm/warnings";
import { useI18n } from "../I18n";

// Warnings from the API are always shown, in the interface language. An unknown code
// still appears (with its source and code) so nothing is hidden.
export function Warnings({ warnings }: { warnings: DataWarning[] }) {
  const { t } = useI18n();
  if (warnings.length === 0) return null;
  const seen = new Set<string>();
  const unique = warnings.filter((w) => {
    const id = `${w.code}|${w.source}|${JSON.stringify(w.params)}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  return (
    <section className="warnings" aria-labelledby="warnings-title" data-testid="warnings">
      <h3 id="warnings-title">{t("warningsTitle")}</h3>
      <ul>
        {unique.map((w) => (
          <li key={`${w.code}-${w.source}-${JSON.stringify(w.params)}`} className="notice warn" data-code={w.code}>
            <TriangleAlert size={18} aria-hidden="true" />
            <span>{t(warningKey(w), warningVars(w))}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
