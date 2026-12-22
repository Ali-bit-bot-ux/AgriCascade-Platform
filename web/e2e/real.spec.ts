import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { dictionaries } from "../lib/i18n";

// One pass against the real backend (uvicorn on 8012, OFFLINE=1, temporary DB).
// Run with REAL_E2E=1 and AGRICASCADE_API_URL=http://127.0.0.1:8012; skipped otherwise.
test.skip(!process.env.REAL_E2E, "needs the real backend");
const ru = dictionaries.ru;

test("demo, tabs, create, edit and delete against the real API", async ({ page }) => {
  test.setTimeout(180_000);
  const external: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://127.0.0.1:3010") && !/^(data|blob):/.test(r.url())) external.push(r.url());
  });
  await page.goto("/login");
  await page.getByRole("button", { name: ru.demoStart }).click();
  // The backend analyses both demo fields before it answers, so the first visit takes several seconds.
  await expect(page).toHaveURL(/\/fields$/, { timeout: 30_000 });
  await expect(page.getByTestId("field-card")).toHaveCount(2, { timeout: 30_000 });
  await expect(page.getByTestId("risk-1")).toContainText(/2\d{3}/, { timeout: 90_000 });

  await page.getByTestId("field-card").first().getByRole("link").click();
  await expect(page.getByText(ru.normsTitle)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("warnings")).toBeVisible({ timeout: 60_000 });

  // Codes from the backend never reach the screen untranslated.
  await expect(page.getByRole("rowheader", { name: ru.texture })).toBeVisible();
  await expect(page.getByText("clay_loam")).toHaveCount(0);

  await page.getByRole("tab", { name: ru.tabClimate }).click();
  await expect(page.locator("svg[role='img']").first()).toBeVisible({ timeout: 90_000 });
  await page.locator("#season").selectOption("2023");
  await expect(page.getByText(ru.seasonStats.replace("{year}", "2023"))).toBeVisible({ timeout: 60_000 });

  await page.getByRole("tab", { name: ru.tabBare }).click();
  await expect(page.getByRole("grid")).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("rowheader", { name: ru.thrNdviBare })).toBeVisible();
  await expect(page.getByText(/ndvi_bare|lamb_2022/)).toHaveCount(0);

  await page.getByRole("tab", { name: ru.tabRotation }).click();
  await expect(page.getByTestId("rotation-caveats")).toBeVisible();
  await expect(page.locator(".rot-card")).toHaveCount(4, { timeout: 60_000 });
  await page.getByRole("button", { name: ru.rotOwnAdd }).click();
  await expect(page.locator(".rot-card")).toHaveCount(5, { timeout: 60_000 });
  await page.getByLabel(ru.rotOwnYear.replace("{n}", "2")).selectOption("fallow");
  await page.getByLabel(ru.rotHorizon).selectOption("5");
  await expect(page.getByTestId("variant-own").locator(".rot-crops li")).toHaveCount(5, { timeout: 60_000 });
  await page.getByLabel(ru.rotStressYear).selectOption({ index: 1 });
  await expect(page.locator(".rot-card")).toHaveCount(5, { timeout: 60_000 });
  const before = await page.getByTestId("saved-run").count();
  await page.getByLabel(ru.rotSaveName).fill("План E2E");
  await page.getByRole("button", { name: ru.rotSave }).click();
  await expect(page.getByText(ru.rotSaved)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("saved-run")).toHaveCount(before + 1);
  await page.getByRole("button", { name: ru.rotOpenNamed.replace("{name}", "План E2E") }).click();
  await expect(page.getByTestId("saved-open")).toContainText("План E2E", { timeout: 30_000 });
  await expect(page.locator(".rot-card")).toHaveCount(5);
  for (const [name, magic] of [[ru.repPdf, "%PDF"], [ru.repXlsx, "PK"]] as const) {
    const [file] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), page.getByRole("button", { name }).click()]);
    expect(readFileSync(await file.path()).subarray(0, magic.length).toString()).toBe(magic);
  }
  await page.getByRole("button", { name: ru.rotDeleteNamed.replace("{name}", "План E2E") }).click();
  await page.getByRole("dialog").getByRole("button", { name: ru.rotDelete }).click();
  await expect(page.getByTestId("saved-run")).toHaveCount(before);
  await expect(page.getByTestId("saved-open")).toHaveCount(0);

  await page.getByRole("tab", { name: ru.tabAdvice }).click();
  await expect(page.getByTestId("advice-no-soil")).toBeVisible();
  // Looking at the example must work without internet.
  expect(external).toEqual([]);
  await page.getByRole("link", { name: ru.adviceChooseSoil }).click();
  await page.getByLabel(ru.soilType).selectOption("chestnut_dark_light");
  await page.getByRole("button", { name: ru.save }).click();
  await page.getByRole("tab", { name: ru.tabAdvice }).click();
  await expect(page.getByTestId("actions-emergency")).toBeVisible({ timeout: 30_000 });

  await page.goto("/fields/new");
  await page.getByLabel(ru.fieldName).fill("E2E field");
  await page.locator("summary", { hasText: ru.coordsTitle }).click();
  await page.locator("#coords").fill("51.690000, 70.930000\n51.690000, 70.950000\n51.700000, 70.950000\n51.700000, 70.930000");
  await page.getByRole("button", { name: ru.coordsApply }).click();
  await page.getByRole("button", { name: ru.save }).click();
  await expect(page.getByRole("heading", { name: "E2E field" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: ru.deleteField }).click();
  await page.getByRole("dialog").getByRole("button", { name: ru.deleteConfirm }).click();
  await expect(page).toHaveURL(/\/fields$/);
  await expect(page.getByTestId("field-card")).toHaveCount(2);

  await page.getByRole("button", { name: /Демо|Пример|Demo/ }).click();
  await page.getByRole("button", { name: ru.logout }).click();
  await expect(page).toHaveURL(/\/login$/);
  // The field editor shows a map; its tiles are the only thing loaded from outside.
  expect(external.filter((url) => !url.startsWith("https://tile.openstreetmap.org/"))).toEqual([]);
});
