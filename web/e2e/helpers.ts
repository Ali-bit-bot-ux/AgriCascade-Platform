import { expect, type Page, type Request, type Route } from "@playwright/test";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { catalog, makeAdvice, signalForYear, validation } from "../tests/fixtures";
import type { Advice } from "../lib/schemas";

export const shotsDir =
  process.env.SHOTS_DIR ?? path.join(os.tmpdir(), "agricascade-web-shots");
fs.mkdirSync(shotsDir, { recursive: true });

export type Mock = {
  requests: { url: string; body: string | null }[];
  external: string[];
};
type Options = {
  signal?: (region: string, year: number, count: number) => Promise<object | number> | object | number;
  validation?: () => object | number;
  advice?: (body: Record<string, unknown>) => Advice | number;
  catalog?: (count: number) => Promise<object | number> | object | number;
};

function reply(route: Route, value: object | number) {
  return typeof value === "number"
    ? route.fulfill({ status: value, json: { detail: { code: "x", message: "x" } } })
    : route.fulfill({ json: value });
}

// Mocks the same-origin API in the browser and records every request that leaves the origin.
export async function mockApi(page: Page, options: Options = {}): Promise<Mock> {
  const mock: Mock = { requests: [], external: [] };
  const counts = { signal: 0, catalog: 0 };
  page.on("request", (request: Request) => {
    const url = request.url();
    if (!/^(data|blob):/.test(url) && !url.startsWith("http://127.0.0.1:3010")) mock.external.push(url);
  });
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    mock.requests.push({ url: url.pathname + url.search, body: request.postData() });
    if (url.pathname === "/api/catalog")
      return reply(route, options.catalog ? await options.catalog(++counts.catalog) : catalog);
    if (url.pathname === "/api/validation")
      return reply(route, options.validation ? options.validation() : validation);
    if (url.pathname === "/api/signal") {
      const region = url.searchParams.get("region") ?? "sko";
      const year = Number(url.searchParams.get("year"));
      const value = options.signal
        ? await options.signal(region, year, ++counts.signal)
        : signalForYear(region, year);
      return reply(route, value);
    }
    if (url.pathname === "/api/advice") {
      const body = JSON.parse(request.postData() ?? "{}") as Record<string, unknown>;
      const value = options.advice
        ? options.advice(body)
        : makeAdvice("optimal", body.lang === "kk" ? "kk" : "ru");
      return reply(route, value);
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return mock;
}

export async function noHorizontalScroll(page: Page) {
  const report = await page.evaluate(() => {
    const width = window.innerWidth;
    const clipped = (e: Element) => {
      for (let p = e.parentElement; p && p !== document.body; p = p.parentElement)
        if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowX)) return true;
      return false;
    };
    const wide = [...document.querySelectorAll("body *")]
      .filter((e) => e.getBoundingClientRect().right > width + 0.5 && !clipped(e))
      .slice(0, 40)
      .map((e) => `${e.tagName.toLowerCase()}.${String((e as HTMLElement).className)}${clipped(e) ? "(clipped)" : ""}:${Math.round(e.getBoundingClientRect().right)}`);
    return { overflow: document.documentElement.scrollWidth - width, wide };
  });
  expect(report.overflow, `wide elements: ${report.wide.join(", ")}`).toBeLessThanOrEqual(0);
}