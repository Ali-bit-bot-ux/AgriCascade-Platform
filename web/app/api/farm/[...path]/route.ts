import type { NextRequest } from "next/server";
import {
  MAX_BODY_BYTES,
  clientResponseHeaders,
  farmUpstreamUrl,
  fetchWithRetry,
  isFarmMethod,
  upstreamRequestHeaders,
} from "@/lib/proxy";

export const dynamic = "force-dynamic";

const upstream = process.env.AGRICASCADE_API_URL ?? "http://127.0.0.1:8010";
type Params = { params: Promise<{ path: string[] }> };

const fail = (status: number, code: string, message: string) =>
  Response.json({ detail: { code, message } }, { status });

// Same-origin proxy for "My fields". The upstream is fixed, the path is checked segment by
// segment, and only listed headers cross in either direction (session cookie included).
async function forward(request: NextRequest, { params }: Params) {
  if (!isFarmMethod(request.method)) return fail(405, "method_not_allowed", "Method not allowed");
  const { path } = await params;
  const url = farmUpstreamUrl(upstream, path, request.nextUrl.search);
  if (!url) return fail(404, "not_found", "Unknown endpoint");
  const hasBody = request.method === "POST" || request.method === "PUT";
  const body = hasBody ? await request.arrayBuffer() : undefined;
  if (body && body.byteLength > MAX_BODY_BYTES) return fail(413, "invalid_input", "Request too large");
  try {
    const response = await fetchWithRetry(url, {
      method: request.method,
      headers: upstreamRequestHeaders(request.headers),
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
    const empty = [204, 205, 304].includes(response.status);
    return new Response(empty ? null : response.body, {
      status: response.status,
      headers: clientResponseHeaders(response.headers),
    });
  } catch {
    return fail(502, "upstream_unavailable", "The data service is not available");
  }
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const DELETE = forward;
