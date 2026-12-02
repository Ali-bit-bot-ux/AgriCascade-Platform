"use client";
import { useEffect, useState } from "react";
import type { ZodType } from "zod";
import { requestJson } from "./api";

export type Remote<T> = {
  status: "idle" | "loading" | "ok" | "error";
  data: T | null;
  retry: () => void;
};
type Settled<T> = { id: string | null; ok: boolean; data: T | null };

// Loads one resource. The result is tied to the request id, so a slow answer for an
// earlier selection is ignored: it never matches the current id and is aborted anyway.
export function useRemote<T>(
  schema: ZodType<T>,
  url: string | null,
  body?: string,
): Remote<T> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T>>({
    id: null,
    ok: false,
    data: null,
  });
  const id = url === null ? null : `${url}|${body ?? ""}|${attempt}`;
  useEffect(() => {
    if (url === null || id === null) return;
    const controller = new AbortController();
    requestJson(schema, url, body, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setSettled({ id, ok: true, data });
      },
      () => {
        if (!controller.signal.aborted) setSettled({ id, ok: false, data: null });
      },
    );
    return () => controller.abort();
  }, [schema, url, body, id]);
  const retry = () => setAttempt((n) => n + 1);
  if (id === null) return { status: "idle", data: null, retry };
  if (settled.id !== id) return { status: "loading", data: null, retry };
  return settled.ok
    ? { status: "ok", data: settled.data, retry }
    : { status: "error", data: null, retry };
}