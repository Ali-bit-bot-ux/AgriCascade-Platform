import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clientResponseHeaders,
  farmUpstreamUrl, fetchWithRetry,
  isFarmMethod,
  upstreamRequestHeaders,
} from "@/lib/proxy";

const base = "http://127.0.0.1:8010";

describe("farmUpstreamUrl", () => {
  it("maps segments below the fixed upstream /api/farm", () => {
    expect(farmUpstreamUrl(base, ["fields", "12", "overview"], "")).toBe(`${base}/api/farm/fields/12/overview`);
    expect(farmUpstreamUrl(`${base}/`, ["auth", "me"], "?a=1")).toBe(`${base}/api/farm/auth/me?a=1`);
  });
  it("refuses traversal, separators and empty paths", () => {
    for (const bad of [["..", "x"], ["a", ".."], ["a/b"], ["a\\b"], ["%2e%2e"], [""], ["a b"], [".hidden"], ["a..b"], ["https:"], ["@evil.com"]]) {
      expect(farmUpstreamUrl(base, bad, ""), JSON.stringify(bad)).toBeNull();
    }
    expect(farmUpstreamUrl(base, [], "")).toBeNull();
  });
  it("refuses a long or multi-line query", () => {
    expect(farmUpstreamUrl(base, ["fields"], `?x=${"a".repeat(3000)}`)).toBeNull();
    expect(farmUpstreamUrl(base, ["fields"], "?a=1\r\nHost: evil")).toBeNull();
  });
  it("never changes the upstream host", () => {
    const url = farmUpstreamUrl(base, ["fields"], "?next=http://evil.example");
    expect(new URL(url as string).host).toBe("127.0.0.1:8010");
  });
});

describe("methods", () => {
  it("allows GET, POST, PUT and DELETE only", () => {
    for (const m of ["GET", "POST", "PUT", "DELETE"]) expect(isFarmMethod(m)).toBe(true);
    for (const m of ["PATCH", "OPTIONS", "HEAD", "TRACE", "CONNECT"]) expect(isFarmMethod(m)).toBe(false);
  });
});

describe("headers", () => {
  it("forwards only the listed request headers", () => {
    const out = upstreamRequestHeaders(
      new Headers({
        cookie: "agro_session=abc",
        "x-requested-with": "agro",
        "content-type": "application/json",
        accept: "application/json",
        authorization: "Bearer secret",
        host: "evil.example",
        connection: "keep-alive",
        "x-forwarded-for": "1.2.3.4",
        "transfer-encoding": "chunked",
        upgrade: "websocket",
      }),
    );
    expect([...out.keys()].sort()).toEqual(["accept", "content-type", "cookie", "x-requested-with"]);
  });
  it("passes response type, filename, cookies and drops hop-by-hop headers", () => {
    const upstream = new Headers({
      "content-type": "application/pdf",
      "content-disposition": 'attachment; filename="r.pdf"',
      connection: "close",
      "keep-alive": "timeout=5",
      "transfer-encoding": "chunked",
      "content-length": "10",
      "content-encoding": "gzip",
      server: "uvicorn",
    });
    upstream.append("set-cookie", "agro_session=abc; HttpOnly; SameSite=Lax; Path=/");
    upstream.append("set-cookie", "other=1; Path=/");
    const out = clientResponseHeaders(upstream);
    expect(out.get("content-type")).toBe("application/pdf");
    expect(out.get("content-disposition")).toContain("r.pdf");
    expect(out.getSetCookie()).toHaveLength(2);
    expect(out.getSetCookie()[0]).toContain("HttpOnly");
    for (const h of ["connection", "keep-alive", "transfer-encoding", "content-length", "content-encoding", "server"])
      expect(out.has(h), h).toBe(false);
    expect(out.get("cache-control")).toBe("no-store");
  });
});

describe("retry after a dropped connection", () => {
  const drop = () => Promise.reject(new TypeError("fetch failed"));
  afterEach(() => vi.unstubAllGlobals());
  it("repeats a GET once", async () => {
    const mock = vi.fn().mockImplementationOnce(drop).mockResolvedValueOnce(new Response("ok"));
    vi.stubGlobal("fetch", mock);
    expect(await (await fetchWithRetry("http://x", { method: "GET" })).text()).toBe("ok");
    expect(mock).toHaveBeenCalledTimes(2);
  });
  it("never repeats a change or a timed-out request", async () => {
    const mock = vi.fn().mockImplementation(drop);
    vi.stubGlobal("fetch", mock);
    await expect(fetchWithRetry("http://x", { method: "POST" })).rejects.toThrow();
    await expect(fetchWithRetry("http://x", { method: "GET", signal: AbortSignal.abort() })).rejects.toThrow();
    expect(mock).toHaveBeenCalledTimes(2);
  });
});
