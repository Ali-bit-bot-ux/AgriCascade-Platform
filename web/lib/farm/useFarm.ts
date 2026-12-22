"use client";
import { useCallback, useEffect, useState } from "react";
import type { ZodType } from "zod";
import { FarmError, farmRequest, type Options } from "./api";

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
// With `body` (JSON text) the resource is a calculation: it is sent with POST and changes nothing on the server.
export function useFarm<T>(schema: ZodType<T>, path: string | null, body?: string): Farm<T> {
  const key = path === null ? null : body === undefined ? path : `${path} ${body}`;
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  useEffect(() => {
    if (path === null || key === null) return;
    const controller = new AbortController();
    const options: Options = body === undefined ? {} : { method: "POST", body: JSON.parse(body) as unknown };
    farmRequest(schema, path, { ...options, signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setSettled({ url: key, attempt, data, error: null });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const err = error instanceof FarmError ? error : new FarmError(0, "network");
        setSettled({ url: key, attempt, data: null, error: err });
      },
    );
    return () => controller.abort();
  }, [schema, path, body, key, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  if (path === null) return { status: "idle", data: null, error: null, refreshing: false, reload };
  if (!settled || settled.url !== key) {
    return { status: "loading", data: null, error: null, refreshing: false, reload };
  }
  if (settled.attempt !== attempt) {
    return { status: settled.error ? "loading" : "ok", data: settled.data, error: null, refreshing: true, reload };
  }
  return settled.error
    ? { status: "error", data: null, error: settled.error, refreshing: false, reload }
    : { status: "ok", data: settled.data, error: null, refreshing: false, reload };
}
