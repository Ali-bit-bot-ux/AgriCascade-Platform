import { expect, test, type Page } from "@playwright/test";
import { dictionaries } from "../lib/i18n";
import { makeAdvice } from "../tests/fixtures";
import { mockApi, noHorizontalScroll, shotsDir } from "./helpers";
import { example, mockFarm } from "./farm-helpers";

const ru = dictionaries.ru;
const COORDS = "51.690000, 70.930000\n51.690000, 70.950000\n51.700000, 70.950000\n51.700000, 70.930000";

async function setup(page: Page, options: Parameters<typeof mockFarm>[1] = {}) {
  await mockApi(page);
  return mockFarm(page, options);
}
async function enterCoords(page: Page, text = COORDS) {
  const details = page.locator("details", { has: page.locator("#coords") });
  if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open))) await page.locator("summary", { hasText: ru.coordsTitle }).click();
  await page.locator("#coords").fill(text);
  await page.getByRole("button", { name: ru.coordsApply }).click();
}

test.describe("session", () => {
  test("login with a wrong password shows an error, then the right one opens the list", async ({ page }) => {
    await setup(page);
    await page.goto("/login");
    await page.getByLabel(ru.email).fill("farmer@example.com");
    await page.getByLabel(ru.password).fill("wrong");
    await page.getByRole("button", { name: ru.login, exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: ru.errInvalidCredentials })).toBeVisible();
    await page.getByLabel(ru.password).fill("correct-horse");
    await page.getByRole("button", { name: ru.login, exact: true }).click();
    await expect(page).toHaveURL(/\/fields$/);
    await expect(page.getByTestId("field-card")).toHaveCount(2);
  });

  test("a protected page sends a visitor to login and back", async ({ page }) => {
    await setup(page);
    await page.goto("/fields/2?tab=bare");
    await expect(page).toHaveURL(/\/login\?next=%2Ffields%2F2%3Ftab%3Dbare/);
    await page.getByLabel(ru.email).fill("farmer@example.com");
    await page.getByLabel(ru.password).fill("correct-horse");
    await page.getByRole("button", { name: ru.login, exact: true }).click();
    await expect(page).toHaveURL(/\/fields\/2\?tab=bare/);
    await expect(page.getByRole("tab", { name: ru.tabBare })).toHaveAttribute("aria-selected", "true");
  });

  test("an unsafe next address is ignored", async ({ page }) => {
    await setup(page);
    await page.goto("/login?next=https%3A%2F%2Fevil.example");
    await page.getByLabel(ru.email).fill("farmer@example.com");
    await page.getByLabel(ru.password).fill("correct-horse");
    await page.getByRole("button", { name: ru.login, exact: true }).click();
    await expect(page).toHaveURL(/127\.0\.0\.1:3010\/fields$/);
  });

  test("register checks the password locally and then creates the account", async ({ page }) => {
    const mock = await setup(page);
    await page.goto("/register");
    await page.getByLabel(ru.email).fill("new@example.com");
    await page.getByLabel(ru.password, { exact: true }).fill("short");
    await expect(page.getByRole("alert").filter({ hasText: ru.errWeakPassword })).toBeVisible();
    await page.getByLabel(ru.password, { exact: true }).fill("long-enough-1");
    await page.getByLabel(ru.password2).fill("different-1");
    await expect(page.getByText(ru.passwordMismatch)).toBeVisible();
    await page.getByLabel(ru.password2).fill("long-enough-1");
    await page.getByRole("button", { name: ru.createAccount }).click();
    await expect(page).toHaveURL(/\/fields$/);
    const post = mock.requests.find((r) => r.path === "/auth/register");
    expect(JSON.parse(post?.body ?? "{}")).toMatchObject({ email: "new@example.com", lang: "ru" });
  });

  test("the demo needs no registration and no outside request", async ({ page }) => {
    const mock = await setup(page);
    await page.goto("/login");
    await page.getByRole("button", { name: ru.demoStart }).click();
    await expect(page).toHaveURL(/\/fields$/);
    await expect(page.getByTestId("field-card")).toHaveCount(2);
    await expect(page.getByTestId("risk-2")).toContainText("2026");
    expect(mock.external).toEqual([]);
    expect(mock.tiles).toEqual([]);
    const demo = mock.requests.find((r) => r.path.startsWith("/auth/demo"));
    expect(demo?.method).toBe("POST");
  });

  test("log out through the profile menu", async ({ page }) => {
    await setup(page, { loggedIn: true });
    await page.goto("/fields");
    await page.getByRole("button", { name: /Farmer/ }).click();
    await page.getByRole("button", { name: ru.logout }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/fields");
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test("an expired session leads to login and back to the same page", async ({ page }) => {
    const mock = await setup(page, { loggedIn: true });
    await page.goto("/fields");
    await expect(page.getByTestId("field-card")).toHaveCount(2);
    await page.getByRole("link", { name: ru.navSignal }).click();
    // Without this wait the next click can come before the page has changed, and nothing is requested again.
    await expect(page).toHaveURL(/3010\/$/);
    mock.expireNext = true;
    await page.getByRole("link", { name: ru.navFields }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Ffields&expired=1/);
    await expect(page.getByText(ru.sessionExpired)).toBeVisible();
    await page.getByLabel(ru.email).fill("farmer@example.com");
    await page.getByLabel(ru.password).fill("correct-horse");
    await page.getByRole("button", { name: ru.login, exact: true }).click();
    await expect(page).toHaveURL(/\/fields$/);
    await expect(page.getByTestId("field-card")).toHaveCount(2);
  });
});

test.describe("fields", () => {
  test("empty state explains the next step", async ({ page }) => {
    const mock = await setup(page, { loggedIn: true });
    mock.fields = [];
    await page.goto("/fields");
    await expect(page.getByTestId("empty-state")).toContainText(ru.emptyStep1.slice(0, 20));
    await page.getByRole("link", { name: ru.addField }).last().click();
    await expect(page).toHaveURL(/\/fields\/new$/);
  });

  test("create a field by typing coordinates", async ({ page }) => {
    const mock = await setup(page, { loggedIn: true });
    await page.goto("/fields/new");
    await page.getByRole("button", { name: ru.save }).click();
    await expect(page.getByTestId("error-summary")).toBeVisible();
    await expect(page.getByTestId("geometry-error")).toContainText(ru.errGeometryMissing);
    await expect(page.getByText(ru.errNameRequired)).toBeVisible();
    await page.getByLabel(ru.fieldName).fill("Test field");
    await enterCoords(page);
    await expect(page.getByTestId("area")).toContainText(/\d/);
    await page.getByLabel(ru.soilType).selectOption("chestnut_dark_light");
    await page.getByLabel(ru.humus).fill("4,5");
    await page.getByRole("button", { name: ru.historyAdd }).click();
    await page.locator("#hy-0").fill("2024");
    await page.getByRole("button", { name: ru.save }).click();
    await expect(page).toHaveURL(/\/fields\/100$/);
    const post = mock.requests.find((r) => r.method === "POST" && r.path === "/fields");
    const body = JSON.parse(post?.body ?? "{}");
    expect(body).toMatchObject({ name: "Test field", region: "sko", soil: { soil_type: "chestnut_dark_light", humus_pct: 4.5 } });
    expect(body.history).toEqual([{ year: 2024, crop: "wheat" }]);
    expect(body.geometry.coordinates[0]).toHaveLength(5);
    await expect(page.getByRole("heading", { name: "Test field" })).toBeVisible();
  });

  test("a bad coordinate line is reported with its number", async ({ page }) => {
    await setup(page, { loggedIn: true });
    await page.goto("/fields/new");
    await enterCoords(page, "51.69, 70.93\nnonsense\n51.7, 70.95");
    await expect(page.getByRole("alert").filter({ hasText: ru.coordsBadLine.replace("{line}", "2").slice(0, 8) })).toBeVisible();
    await enterCoords(page, "51.69, 70.93\n51.7, 70.95");
    await expect(page.getByText(ru.coordsNeedThree)).toBeVisible();
  });

  test("a GeoJSON file sets the contour", async ({ page }) => {
    await setup(page, { loggedIn: true });
    await page.goto("/fields/new");
    const feature = { type: "Feature", properties: {}, geometry: example<{ geometry: object }>("field").geometry };
    await page.getByTestId("import-file").setInputFiles({ name: "f.geojson", mimeType: "application/geo+json", buffer: Buffer.from(JSON.stringify(feature)) });
    await expect(page.getByTestId("area")).toContainText(/\d/);
    await page.getByTestId("import-file").setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{}") });
    await expect(page.getByText(ru.importError)).toBeVisible();
  });

  test("the editor shows drawing tools and a base map", async ({ page }) => {
    const mock = await setup(page, { loggedIn: true });
    await page.goto("/fields/new");
    await expect(page.locator(".leaflet-container")).toBeVisible();
    await expect(page.locator(".leaflet-pm-toolbar").first()).toBeVisible();
    await expect(page.locator(".leaflet-control-attribution")).toContainText("OpenStreetMap");
    await expect.poll(() => mock.tiles.length).toBeGreaterThan(0);
    expect(mock.tiles.every((u) => u.includes("tile.openstreetmap.org"))).toBe(true);
    expect(mock.external).toEqual([]);
  });

  test("without tiles the map says so and drawing input still works", async ({ page }) => {
    await setup(page, { loggedIn: true, tiles: "fail" });
    await page.goto("/fields/new");
    await expect(page.getByTestId("tiles-offline")).toContainText(ru.mapTilesOffline);
    await page.getByLabel(ru.fieldName).fill("Offline field");
    await enterCoords(page);
    await expect(page.getByTestId("area")).toContainText(/\d/);
    await page.getByRole("button", { name: ru.save }).click();
    await expect(page).toHaveURL(/\/fields\/100$/);
  });

  test("leaving a changed form asks first", async ({ page }) => {
    await setup(page, { loggedIn: true });
    await page.goto("/fields/new");
    await page.getByLabel(ru.fieldName).fill("Draft");
    await page.getByRole("link", { name: ru.navSignal }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(ru.unsavedTitle);
    await dialog.getByRole("button", { name: ru.cancel }).click();
    await expect(page).toHaveURL(/\/fields\/new$/);
    await page.getByRole("link", { name: ru.navSignal }).click();
    await page.getByRole("dialog").getByRole("button", { name: ru.unsavedLeave }).click();
    await expect(page).toHaveURL(/127\.0\.0\.1:3010\/$/);
  });

  test("edit a field and keep the soil choice", async ({ page }) => {
    const mock = await setup(page, { loggedIn: true });
    await page.goto("/fields/1/edit");
    await expect(page.getByLabel(ru.fieldName)).toHaveValue(/Шортанд/);
    await page.getByLabel(ru.fieldName).fill("Renamed");
    await page.getByLabel(ru.soilType).selectOption("sandy_arenosol");
    await page.getByRole("button", { name: ru.save }).click();
    await expect(page).toHaveURL(/\/fields\/1$/);
    await expect(page.getByRole("heading", { name: "Renamed" })).toBeVisible();
    const put = mock.requests.find((r) => r.method === "PUT");
    expect(JSON.parse(put?.body ?? "{}").soil.soil_type).toBe("sandy_arenosol");
  });

  test("delete asks for confirmation and removes the field", async ({ page }) => {
    const mock = await setup(page, { loggedIn: true });
    await page.goto("/fields/2");
    await page.getByRole("button", { name: ru.deleteField }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(ru.deleteText);
    await dialog.getByRole("button", { name: ru.cancel }).click();
    expect(mock.fields).toHaveLength(2);
    await page.getByRole("button", { name: ru.deleteField }).click();
    await page.getByRole("dialog").getByRole("button", { name: ru.deleteConfirm }).click();
    await expect(page).toHaveURL(/\/fields$/);
    await expect(page.getByTestId("field-card")).toHaveCount(1);
  });

  test("a missing field shows an error with a way back", async ({ page }) => {
    await setup(page, { loggedIn: true });
    await page.goto("/fields/999");
    await expect(page.locator("main").getByRole("alert")).toContainText(ru.errFieldNotFound);
    await page.getByRole("link", { name: ru.backToFields }).click();
    await expect(page).toHaveURL(/\/fields$/);
  });
});

test.describe("field page", () => {
  test("overview shows norms with source, period and warnings; the map opens on request", async ({ page }) => {
    const mock = await setup(page, { loggedIn: true });
    await page.goto("/fields/1");
    await expect(page.getByText(ru.normsTitle)).toBeVisible();
    await expect(page.locator(".stat").first()).toContainText("NASA POWER");
    await expect(page.getByTestId("warnings")).toContainText(ru.warnResolutionPower.slice(0, 25));
    expect(mock.tiles).toEqual([]);
    await page.getByRole("button", { name: ru.mapOpen }).click();
    await expect(page.locator(".leaflet-container")).toBeVisible();
    await expect.poll(() => mock.tiles.length).toBeGreaterThan(0);
  });

  test("climate tab: charts with tables, season choice and the SMAP 2025 warning", async ({ page }) => {
    const mock = await setup(page, { loggedIn: true });
    await page.goto("/fields/1?tab=climate");
    await expect(page.locator("svg[role='img']").first()).toBeVisible();
    expect(await page.locator("svg[role='img']").count()).toBeGreaterThanOrEqual(5);
    expect(await page.getByText(ru.chartTable).count()).toBeGreaterThanOrEqual(5);
    await page.locator("#season").selectOption("2023");
    await expect.poll(() => mock.requests.some((r) => r.path.startsWith("/fields/1/monitoring?start=2023-04&end=2023-10"))).toBe(true);
    await expect(page.getByTestId("smap-2025")).toHaveCount(0);
    await page.locator("#season").selectOption("2026");
    await expect(page.getByTestId("smap-2025")).toContainText(ru.warnSmap2025.slice(0, 30));
    await expect(page.locator(".stat").first()).toContainText(ru.unitMm);
  });

  test("bare-soil tab: grid cells open details and warnings stay visible", async ({ page }) => {
    await setup(page, { loggedIn: true });
    await page.goto("/fields/1?tab=bare");
    await expect(page.getByRole("grid")).toBeVisible();
    const cell = page.locator("[role='gridcell']").first();
    await cell.click();
    await expect(page.getByTestId("bare-detail")).toContainText(ru.bareExposure);
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("warnings")).toContainText(ru.warnSmapBefore2015.slice(0, 20));
  });

  test("bare-soil jobs show progress and polling stops when the tab is left", async ({ page }) => {
    const mock = await setup(page, { loggedIn: true, jobPolls: 2 });
    await page.goto("/fields/1?tab=bare");
    await expect(page.getByTestId("jobs")).toContainText(/MODIS/);
    await expect(page.getByRole("progressbar")).toBeVisible();
    await expect(page.getByRole("grid")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("jobs")).toHaveCount(0);
    expect(mock.jobPolls).toBeGreaterThanOrEqual(2);
  });

  test("polling stops when the user leaves", async ({ page }) => {
    const mock = await setup(page, { loggedIn: true, jobPolls: 99 });
    await page.goto("/fields/1?tab=bare");
    await expect(page.getByTestId("jobs")).toBeVisible();
    await expect.poll(() => mock.jobPolls, { timeout: 8000 }).toBeGreaterThan(0);
    await page.getByRole("tab", { name: ru.tabOverview }).click();
    await page.waitForTimeout(500);
    const seen = mock.jobPolls;
    await page.waitForTimeout(7000);
    expect(mock.jobPolls).toBe(seen);
  });

  test("advice tab asks for a soil type, then shows advice for it", async ({ page }) => {
    const mock = await setup(page, { loggedIn: true });
    await page.goto("/fields/1?tab=advice");
    await expect(page.getByTestId("advice-no-soil")).toContainText(ru.adviceNeedSoilTitle);
    await page.getByRole("link", { name: ru.adviceChooseSoil }).click();
    await page.getByLabel(ru.soilType).selectOption("chestnut_dark_light");
    await page.getByRole("button", { name: ru.save }).click();
    await page.getByRole("tab", { name: ru.tabAdvice }).click();
    await expect(page.getByTestId("actions-emergency")).toBeVisible();
    await expect(page.getByTestId("agronomist-note")).toBeVisible();
    expect(mock.fields.find((f) => f.id === 1)?.soil).toMatchObject({ soil_type: "chestnut_dark_light" });
  });

  test("advice warns about a risky soil before the advice", async ({ page }) => {
    await mockApi(page, { advice: () => makeAdvice("risk") });
    await mockFarm(page, { loggedIn: true });
    await page.route("**/api/farm/fields/1", async (route) => {
      const field = example<Record<string, unknown>>("field");
      await route.fulfill({ json: { ...field, soil: { ...(field.soil as object), soil_type: "sandy_arenosol" } } });
    });
    await page.goto("/fields/1?tab=advice");
    await expect(page.getByTestId("soil-risk")).toContainText(ru.fitRiskTitle);
  });
});

for (const lang of ["ru", "kk", "en"] as const) {
  for (const vp of [{ n: "390", w: 390, h: 844 }, { n: "1440", w: 1440, h: 900 }]) {
    test(`screens in ${lang} at ${vp.n} px have no horizontal scroll`, async ({ page }) => {
      const dict = dictionaries[lang];
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await setup(page, { loggedIn: true });
      await page.goto("/fields");
      await page.getByRole("button", { name: { ru: "РУС", kk: "ҚАЗ", en: "EN" }[lang], exact: true }).click();
      await expect(page.getByRole("heading", { name: dict.fieldsTitle })).toBeVisible();
      await expect(page.getByTestId("field-card")).toHaveCount(2);
      await noHorizontalScroll(page);
      for (const [path, ready] of [
        ["/fields/new", dict.boundaryTitle],
        ["/fields/1", dict.normsTitle],
        ["/fields/1?tab=climate", dict.chartRain],
        ["/fields/1?tab=bare", dict.bareGridTitle],
        ["/fields/1?tab=rotation", dict.rotYearsTitle],
        ["/fields/1?tab=advice", dict.adviceNeedSoilTitle],
        ["/login", dict.loginTitle],
      ] as const) {
        await page.goto(path);
        await expect(page.getByText(ready, { exact: true }).first()).toBeVisible();
        await noHorizontalScroll(page);
        const slug = path.replace(/[^a-z]+/gi, "-").replace(/^-|-$/g, "") || "root";
        await page.screenshot({ path: `${shotsDir}/farm-${lang}-${vp.n}-${slug}.png`, fullPage: true });
      }
    });
  }
}
