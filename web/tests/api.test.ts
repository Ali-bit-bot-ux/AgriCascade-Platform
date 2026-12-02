import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, requestJson, signalUrl } from "@/lib/api";
import { validationSchema } from "@/lib/schemas";
import { validation } from "./fixtures";

function stubFetch(response: Response) {
  const fn = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fn);
  return fn;
}
const signal = new AbortController().signal;

afterEach(() => vi.unstubAllGlobals());

describe("requestJson", () => {
  it("returns parsed data for a valid response", async () => {
    stubFetch(Response.json(validation));
    await expect(requestJson(validationSchema, "/api/validation", undefined, signal)).resolves.toEqual(validation);
  });
  it("throws on an HTTP error", async () => {
    stubFetch(Response.json({ detail: { code: "x" } }, { status: 503 }));
    await expect(requestJson(validationSchema, "/api/validation", undefined, signal)).rejects.toBeInstanceOf(ApiError);
  });
  it("throws when the body does not match the contract", async () => {
    stubFetch(Response.json({ points: 1 }));
    await expect(requestJson(validationSchema, "/api/validation", undefined, signal)).rejects.toBeInstanceOf(ApiError);
  });
  it("throws on invalid JSON", async () => {
    stubFetch(new Response("<html>", { status: 200 }));
    await expect(requestJson(validationSchema, "/api/validation", undefined, signal)).rejects.toBeInstanceOf(ApiError);
  });
  it("posts a body with a JSON header", async () => {
    const fn = stubFetch(Response.json(validation));
    await requestJson(validationSchema, "/api/advice", '{"a":1}', signal);
    expect(fn.mock.calls[0][1]).toMatchObject({ method: "POST", body: '{"a":1}' });
  });
  it("builds a signal url with encoded parameters", () => {
    expect(signalUrl("sko", 2021)).toBe("/api/signal?region=sko&year=2021");
  });
});