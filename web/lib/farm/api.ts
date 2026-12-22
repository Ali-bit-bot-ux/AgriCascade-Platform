import type { ZodType } from "zod";

export class FarmError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(`${status} ${code}`);
  }
}

const BASE = "/api/farm";
const unauthorized = new Set<() => void>();
// The session provider listens here: any 401 from a protected call means the session ended.
export function onUnauthorized(listener: () => void): () => void {
  unauthorized.add(listener);
  return () => {
    unauthorized.delete(listener);
  };
}

export function sessionEnded(): void {
  unauthorized.forEach((l) => l());
}

// Farm errors are {"detail": "<code>"}; the platform shape is {"detail": {"code": ...}};
// validation errors are a list. All become one short code. Raw server text is never shown.
export function errorCode(body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return /^[a-z][a-z0-9_]*$/.test(detail) ? detail : "request_failed";
  if (Array.isArray(detail)) return "invalid_input";
  const code = (detail as { code?: unknown } | null | undefined)?.code;
  return typeof code === "string" ? code : "request_failed";
}

export type Options = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  // Login and the session check expect 401 and must not trigger the "session ended" flow.
  quiet401?: boolean;
};

export async function farmRequest<T>(schema: ZodType<T>, path: string, options: Options = {}): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {};
  if (method !== "GET") headers["X-Requested-With"] = "agro";
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: "same-origin",
      signal: options.signal,
      cache: "no-store",
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new FarmError(0, "network");
  }
  if (!response.ok) {
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      /* not JSON */
    }
    if (response.status === 401 && !options.quiet401) sessionEnded();
    throw new FarmError(response.status, errorCode(body));
  }
  if (response.status === 204) return schema.parse(undefined);
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new FarmError(response.status, "contract");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new FarmError(response.status, "contract");
  return parsed.data;
}
