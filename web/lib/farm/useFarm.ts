"use client";
import { useCallback, useEffect, useState } from "react";
import type { ZodType } from "zod";
import { FarmError, farmRequest } from "./api";

export type Farm<T> = {
  status: "idle" | "loading" | "ok" | "error";
  data: T | null;
  error: FarmError | null;
  // True while a repeat request runs and the previous data is still shown.
  refreshing: boolean;
  reload: () => void;
};
type Settled<T> = { url: string; attempt: number; data: T | null; error: FarmError | null };

// Loads one farm resource. Results are tied to url and attempt, so a late answer for an
// earlier selection never shows up. A reload keeps the old data on screen until the new one arrives.
export function useFarm<T>(schema: ZodType<T>, path: string | null): Farm<T> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    farmRequest(schema, path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setSettled({ url: path, attempt, data, error: null });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const err = error instanceof FarmError ? error : new FarmError(0, "network");
        setSettled({ url: path, attempt, data: null, error: err });
      },
    );
    return () => controller.abort();
  }, [schema, path, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  if (path === null) return { status: "idle", data: null, error: null, refreshing: false, reload };
  if (!settled || settled.url !== path) {
    return { status: "loading", data: null, error: null, refreshing: false, reload };
  }
  if (settled.attempt !== attempt) {
    return { status: settled.error ? "loading" : "ok", data: settled.data, error: null, refreshing: true, reload };
  }
  return settled.error
    ? { status: "error", data: null, error: settled.error, refreshing: false, reload }
    : { status: "ok", data: settled.data, error: null, refreshing: false, reload };
}
