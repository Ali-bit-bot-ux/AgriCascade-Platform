import type { NextRequest } from "next/server";
import { fetchWithRetry } from "@/lib/proxy";

export const dynamic = "force-dynamic";

const upstream = (process.env.AGRICASCADE_API_URL ?? "http://127.0.0.1:8010").replace(/\/+$/, "");
const allowed: Record<string, readonly string[]> = {
  GET: ["health", "catalog", "signal", "time-machine", "validation"],
  POST: ["advice"],
};

type Params = { params: Promise<{ path: string[] }> };

// Same-origin proxy to the backend. Only the contract's endpoints pass through,
// and upstream failures never leak addresses or stack traces to the browser.
async function forward(request: NextRequest, { params }: Params) {
  const { path } = await params;
  const endpoint = path.join("/");
  if (!allowed[request.method]?.includes(endpoint)) {
    return Response.json(
      { detail: { code: "not_found", message: "Unknown endpoint" } },
      { status: 404 },
    );
  }
  const url = `${upstream}/api/${endpoint}${request.nextUrl.search}`;
  try {
    const response = await fetchWithRetry(url, {
      method: request.method,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: request.method === "POST" ? await request.text() : undefined,
      // As long as the farm proxy: the backend works through one queue, so a short request can wait behind a long one.
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
    return new Response(await response.text(), {
      status: response.status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch {
    return Response.json(
      { detail: { code: "upstream_unavailable", message: "The data service is not available" } },
      { status: 502 },
    );
  }
}

export const GET = forward;
export const POST = forward;