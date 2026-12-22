import type { Page, Request, Route } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { areaHa } from "../lib/farm/geometry";

// Mocks the "My fields" API in the browser with the real backend example responses.
const dir = path.join(__dirname, "..", "..", "backend", "examples", "farm");
export const example = <T = Record<string, unknown>>(name: string): T =>
  JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), "utf8")) as T;

type Field = Record<string, unknown> & { id: number; name: string; geometry: { coordinates: number[][][] } };
export type FarmMock = {
  fields: Field[];
  loggedIn: boolean;
  requests: { method: string; path: string; body: string | null }[];
  tiles: string[];
  external: string[];
  expireNext: boolean;
  jobPolls: number;
  bareSoilCalls: number;
  saved: SavedRun[];
};
export type SavedRun = { id: number; title: string; created_at: string; summary: Record<string, unknown> };
export type FarmOptions = {
  loggedIn?: boolean;
  tiles?: "ok" | "fail";
  // Bare-soil answers "partial" with a pending job until the job has been polled this many times.
  jobPolls?: number;
};

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const TILE_HOSTS = ["tile.openstreetmap.org", "server.arcgisonline.com"];
const user = { id: 7, email: "farmer@example.com", name: "Farmer", farm_name: "North farm", lang: "ru", is_demo: false, created_at: "2026-12-03T10:00:00+00:00" };

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}
const err = (route: Route, status: number, code: string) => json(route, { detail: code }, status);

export async function mockFarm(page: Page, options: FarmOptions = {}): Promise<FarmMock> {
  const state: FarmMock = {
    fields: example<{ fields: Field[] }>("fields").fields.map((f) => ({ ...f })),
    loggedIn: options.loggedIn ?? false,
    requests: [],
    tiles: [],
    external: [],
    expireNext: false,
    jobPolls: 0,
    bareSoilCalls: 0,
    saved: example<{ analyses: SavedRun[] }>("analyses").analyses,
  };
  let nextId = 100;
  page.on("request", (request: Request) => {
    const url = request.url();
    if (/^(data|blob):/.test(url) || url.startsWith("http://127.0.0.1:3010")) return;
    if (TILE_HOSTS.some((h) => url.includes(h))) state.tiles.push(url);
    else state.external.push(url);
  });
  for (const host of TILE_HOSTS) {
    await page.route(`**://${host}/**`, (route) =>
      options.tiles === "fail" ? route.abort("internetdisconnected") : route.fulfill({ contentType: "image/png", body: PNG }),
    );
  }
  const wantJobs = options.jobPolls ?? 0;

  await page.route("**/api/farm/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/farm", "");
    const method = request.method();
    state.requests.push({ method, path: path + url.search, body: request.postData() });

    if (path === "/auth/me") return state.loggedIn ? json(route, user) : err(route, 401, "not_authenticated");
    if (path === "/auth/login") {
      const body = JSON.parse(request.postData() ?? "{}") as { password?: string };
      if (body.password !== "correct-horse") return err(route, 401, "invalid_credentials");
      state.loggedIn = true;
      return json(route, user);
    }
    if (path === "/auth/register") {
      state.loggedIn = true;
      return json(route, { ...user, email: "new@example.com" }, 201);
    }
    if (path === "/auth/demo") {
      state.loggedIn = true;
      return json(route, { ...user, is_demo: true, name: "Demo" }, 201);
    }
    if (path === "/auth/logout") {
      state.loggedIn = false;
      return json(route, { status: "ok" });
    }
    if (!state.loggedIn) return err(route, 401, "not_authenticated");
    if (path === "/config") return json(route, example("config"));
    if (path === "/fields" && method === "GET") {
      if (state.expireNext) {
        state.expireNext = false;
        state.loggedIn = false;
        return err(route, 401, "not_authenticated");
      }
      return json(route, { fields: state.fields });
    }
    if (path === "/fields" && method === "POST") {
      const body = JSON.parse(request.postData() ?? "{}") as Field & { geometry: { type: "Polygon"; coordinates: number[][][] } };
      const created = { ...body, id: nextId++, area_ha: Math.round(areaHa(body.geometry) * 100) / 100, centroid_lat: 51.7, centroid_lon: 70.9, created_at: "2026-12-03T10:00:00+00:00", updated_at: "2026-12-03T10:00:00+00:00" } as Field;
      state.fields = [created, ...state.fields];
      return json(route, created, 201);
    }
    const one = /^\/fields\/(\d+)$/.exec(path);
    if (one) {
      const id = Number(one[1]);
      const found = state.fields.find((f) => f.id === id);
      if (!found) return err(route, 404, "field_not_found");
      if (method === "GET") return json(route, found);
      if (method === "PUT") {
        const body = JSON.parse(request.postData() ?? "{}") as Partial<Field>;
        const updated = { ...found, ...body } as Field;
        state.fields = state.fields.map((f) => (f.id === id ? updated : f));
        return json(route, updated);
      }
      if (method === "DELETE") {
        state.fields = state.fields.filter((f) => f.id !== id);
        return route.fulfill({ status: 204 });
      }
    }
    const sub = /^\/fields\/(\d+)\/(overview|monitoring|seasons|risk|bare-soil)$/.exec(path);
    if (sub) {
      const kind = sub[2] as string;
      if (kind === "bare-soil") {
        state.bareSoilCalls += 1;
        const data = example<Record<string, unknown>>("bare-soil");
        if (state.jobPolls < wantJobs) {
          return json(route, { ...data, years: [], status: "loading", jobs: [{ source: "modis", status: "pending", job: { id: "job-1", kind: "modis", status: "running", done: 1, total: 4, error: null } }] });
        }
        return json(route, data);
      }
      return json(route, example(kind));
    }
    if (/^\/fields\/\d+\/report\.(pdf|xlsx)$/.test(path)) {
      return route.fulfill({ contentType: "application/octet-stream", body: Buffer.from("report") });
    }
    if (path === "/rotations/compare" && method === "POST") {
      const body = JSON.parse(request.postData() ?? "{}") as { priority: string; variants?: { id: string; crops: string[] }[] };
      const data = example<{ variants: { id: string }[] }>("rotation");
      const own = body.variants?.find((v) => v.id === "own");
      const extra = own ? [{ ...data.variants[1], id: "own", custom: true, crops: own.crops }] : [];
      return json(route, { ...data, priority: body.priority, variants: [...data.variants, ...extra] });
    }
    if (/^\/fields\/\d+\/analyses$/.test(path)) {
      if (method === "GET") return json(route, { analyses: state.saved });
      const body = JSON.parse(request.postData() ?? "{}") as { title: string };
      const run: SavedRun = { ...(example<{ analyses: SavedRun[] }>("analyses").analyses[0] as SavedRun), id: nextId++, title: body.title };
      state.saved = [run, ...state.saved];
      return json(route, { ...run, result: example("rotation") }, 201);
    }
    const run = /^\/analyses\/(\d+)$/.exec(path);
    if (run) {
      const found = state.saved.find((x) => x.id === Number(run[1]));
      if (!found) return err(route, 404, "analysis_not_found");
      if (method === "DELETE") {
        state.saved = state.saved.filter((x) => x !== found);
        return route.fulfill({ status: 204 });
      }
      return json(route, { ...found, result: example("rotation") });
    }
    const job = /^\/jobs\/(.+)$/.exec(path);
    if (job) {
      state.jobPolls += 1;
      const done = state.jobPolls >= wantJobs;
      return json(route, { id: job[1], kind: "modis", status: done ? "done" : "running", done: done ? 4 : 1 + state.jobPolls, total: 4, error: null });
    }
    return err(route, 404, "not_found");
  });
  return state;
}

export const AGRICASCADE_TILE_HOSTS = TILE_HOSTS;
