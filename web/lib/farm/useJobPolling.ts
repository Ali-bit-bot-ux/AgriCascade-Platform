"use client";
import { useEffect, useMemo, useState } from "react";
import { farmRequest } from "./api";
import { jobSchema, type Job, type JobState } from "./schemas";

export const POLL_MS = 3000;
export type Pending = { source: string; job: Job };

// Background loads that are still running. A job is pending while its state says so and it has an id.
export function pendingJobs(states: JobState[] | undefined): Pending[] {
  return (states ?? []).flatMap((s) => (s.status === "pending" && s.job ? [{ source: s.source, job: s.job }] : []));
}

// Polls the pending jobs every few seconds and calls `onSettled` once any of them stops running,
// so the caller can load the finished data. Polling stops when nothing is pending or the page is left.
export function useJobPolling(states: JobState[] | undefined, onSettled: () => void) {
  const pending = useMemo(() => pendingJobs(states), [states]);
  const key = pending.map((p) => p.job.id).join("|");
  const [live, setLive] = useState<Record<string, Job>>({});
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const ids = key.split("|");
    const timer = window.setInterval(() => {
      void Promise.all(
        ids.map((id) => farmRequest(jobSchema, `/jobs/${encodeURIComponent(id)}`, { signal: controller.signal }).catch(() => null)),
      ).then((jobs) => {
        if (controller.signal.aborted) return;
        setLive((prev) => {
          const next = { ...prev };
          for (const j of jobs) if (j) next[j.id] = j;
          return next;
        });
        if (jobs.some((j) => j === null || j.status !== "running")) onSettled();
      });
    }, POLL_MS);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
    // onSettled is a fresh function on each render; the key alone decides when polling restarts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { pending, live };
}
