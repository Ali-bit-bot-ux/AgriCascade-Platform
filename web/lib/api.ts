import type { ZodType } from "zod";

export class ApiError extends Error {}

// Fetches same-origin JSON and checks it against the contract schema.
// Any mismatch becomes one generic error: raw server text is never shown to the user.
export async function requestJson<T>(
  schema: ZodType<T>,
  url: string,
  body: string | undefined,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body,
    signal,
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(`HTTP ${response.status}`);
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new ApiError("invalid JSON");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiError("response does not match the contract");
  return parsed.data;
}

export function signalUrl(region: string, year: number): string {
  return `/api/signal?region=${encodeURIComponent(region)}&year=${year}`;
}