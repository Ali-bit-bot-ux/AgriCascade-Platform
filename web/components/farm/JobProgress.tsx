"use client";
import { Loader2 } from "lucide-react";
import type { Job } from "@/lib/farm/schemas";
import type { Pending } from "@/lib/farm/useJobPolling";
import { useI18n } from "../I18n";

// Progress of satellite data loads that run on the server. Text first, a bar as a second cue.
export function JobProgress({ pending, live }: { pending: Pending[]; live: Record<string, Job> }) {
  const { t } = useI18n();
  if (pending.length === 0) return null;
  return (
    <div className="notice" role="status" aria-busy="true" data-testid="jobs">
      <Loader2 size={18} aria-hidden="true" />
      <div>
        <strong>{t("jobsTitle")}</strong>
        <p>{t("jobsText")}</p>
        <ul className="jobs">
          {pending.map(({ source, job }) => {
            const now = live[job.id] ?? job;
            const pct = now.total > 0 ? Math.round((now.done / now.total) * 100) : null;
            return (
              <li key={job.id}>
                <span>{t("jobsProgress", { source: source.toUpperCase(), done: now.done, total: now.total })}</span>
                {now.status === "failed" && <span> {t("jobsFailed")}</span>}
                {pct !== null && (
                  <div
                    className="bar"
                    role="progressbar"
                    aria-label={source.toUpperCase()}
                    aria-valuemin={0}
                    aria-valuemax={now.total}
                    aria-valuenow={now.done}
                  >
                    <div style={{ width: `${pct}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
