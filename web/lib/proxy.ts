// Rules of the /api/farm/* proxy. Kept apart from the route so they can be tested.

export const FARM_METHODS = ["GET", "POST", "PUT", "DELETE"] as const;
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._~-]*$/;
const MAX_QUERY = 2000;
export const MAX_BODY_BYTES = 2_000_000;

// Request headers that may reach the backend. Everything else is dropped.
const requestAllow = ["cookie", "x-requested-with", "content-type", "accept"];
// Never forwarded in either direction (RFC 9110 section 7.6.1 plus length headers that no longer match).
const hopByHop = new Set([
  "connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "proxy-connection",
  "te", "trailer", "transfer-encoding", "upgrade", "content-length", "content-encoding",
]);
const responseAllow = ["content-type", "content-disposition", "cache-control"];

// Returns the upstream URL, or null when the path or query is not acceptable.
// The upstream host is fixed; the caller can only choose path segments below /api/.
export function farmUpstreamUrl(base: string, segments: string[], search: string): string | null {
  if (segments.length === 0 || segments.length > 6) return null;
  for (const s of segments) {
    if (!SEGMENT.test(s) || s === ".." || s.includes("..")) return null;
  }
  if (search.length > MAX_QUERY || /[\r\n]/.test(search)) return null;
  return `${base.replace(/\/+$/, "")}/api/farm/${segments.join("/")}${search}`;
}

// The backend may close an idle connection just as we reuse it, and the request then fails before reaching it.
// Reading is safe to repeat, so a GET gets one more try; a timeout does not, and changes are never repeated.
export async function fetchWithRetry(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if ((init.method ?? "GET") !== "GET" || init.signal?.aborted) throw error;
    return fetch(url, init);
  }
}

export function isFarmMethod(method: string): boolean {
  return (FARM_METHODS as readonly string[]).includes(method);
}

export function upstreamRequestHeaders(incoming: Headers): Headers {
  const out = new Headers();
  for (const name of requestAllow) {
    const value = incoming.get(name);
    if (value !== null && !hopByHop.has(name)) out.set(name, value);
  }
  return out;
}

export function clientResponseHeaders(upstream: Headers): Headers {
  const out = new Headers();
  for (const name of responseAllow) {
    const value = upstream.get(name);
    if (value !== null && !hopByHop.has(name)) out.set(name, value);
  }
  for (const cookie of upstream.getSetCookie()) out.append("set-cookie", cookie);
  out.set("cache-control", "no-store");
  return out;
}
