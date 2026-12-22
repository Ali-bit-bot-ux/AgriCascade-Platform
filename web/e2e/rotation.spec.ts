import { expect, test, type Page } from "@playwright/test";
import { dictionaries } from "../lib/i18n";
import { mockFarm } from "./farm-helpers";
import { mockApi } from "./helpers";

const ru = dictionaries.ru;
const compares = (requests: { path: string; body: string | null }[]) =>
  requests.filter((r) => r.path === "/rotations/compare").map((r) => JSON.parse(r.body ?? "{}") as Record<string, unknown>);

async function open(page: Page) {
  await mockApi(page);
  const mock = await mockFarm(page, { loggedIn: true });
  await page.goto("/fields/1?tab=rotation");
  // The first page load can be slow on a busy machine.
  await expect(page.locator(".rot-card")).toHaveCount(4, { timeout: 20_000 });
  return mock;
}

test("limits come before the options and every income has its price range", async ({ page }) => {
  await open(page);
  const caveats = await page.getByTestId("rotation-caveats").boundingBox();
  const first = await page.locator(".rot-card").first().boundingBox();
  expect(caveats!.y).toBeLessThan(first!.y);
  await expect(page.getByTestId("rotation-caveats")).toContainText(ru.rotHistoryScenario);
  await expect(page.locator(".rot-card").getByText(/при ценах\s−20…\+20\s%/)).toHaveCount(4);
  await expect(page.locator(".rot-card[data-best=true]")).toHaveCount(1);
});

test("opening and changing settings calculates but saves nothing", async ({ page }) => {
  const mock = await open(page);
  await page.getByLabel(ru.rotPriority).selectOption("restore_soil");
  await page.getByLabel(ru.rotHorizon).selectOption("5");
  await page.getByLabel(ru.rotStressYear).selectOption({ index: 1 });
  await expect.poll(() => compares(mock.requests).at(-1)).toMatchObject({ priority: "restore_soil", horizon_years: 5, stress_year: expect.any(Number) });
  expect(mock.requests.filter((r) => r.path.endsWith("/analyses") && r.method !== "GET")).toEqual([]);
});

test("the own rotation is compared next to the ready ones", async ({ page }) => {
  const mock = await open(page);
  await page.getByRole("button", { name: ru.rotOwnAdd }).click();
  await page.getByLabel(ru.rotOwnYear.replace("{n}", "2")).selectOption("pea");
  await expect(page.locator(".rot-card")).toHaveCount(5);
  await expect.poll(() => (compares(mock.requests).at(-1)?.variants as { crops: string[] }[])?.at(-1)?.crops[1]).toBe("pea");
  await page.getByRole("button", { name: ru.rotOwnRemove }).click();
  await expect(page.locator(".rot-card")).toHaveCount(4);
});

test("details follow the chosen option and show sources without raw codes", async ({ page }) => {
  await open(page);
  await page.getByTestId("variant-wheat_mono").getByRole("button").click();
  const details = page.getByTestId("variant-details");
  await expect(details.getByRole("heading", { level: 3 })).toContainText("Как сейчас: пшеница");
  await details.locator("summary").click();
  await expect(details.getByRole("rowheader", { name: `Пшеница яровая: ${ru.parPrice}` })).toBeVisible();
  await expect(details).not.toContainText(/kzt_|_t_ha|_mm\b/);
});

test("save, open and delete a calculation", async ({ page }) => {
  const mock = await open(page);
  const before = mock.saved.length;
  await page.getByLabel(ru.rotSaveName).fill("Весна");
  await page.getByRole("button", { name: ru.rotSave }).click();
  await expect(page.getByText(ru.rotSaved)).toBeVisible();
  await page.getByRole("button", { name: ru.rotOpenNamed.replace("{name}", "Весна") }).click();
  await expect(page.getByTestId("saved-open")).toContainText("Весна");
  await expect(page.getByLabel(ru.rotPriority)).toHaveCount(0);
  await page.getByRole("button", { name: ru.rotDeleteNamed.replace("{name}", "Весна") }).click();
  await page.getByRole("dialog").getByRole("button", { name: ru.rotDelete }).click();
  await expect(page.getByTestId("saved-open")).toHaveCount(0);
  await expect(page.getByTestId("saved-run")).toHaveCount(before);
});

test("a failed calculation offers Retry and recovers", async ({ page }) => {
  await mockApi(page);
  await mockFarm(page, { loggedIn: true });
  let fail = true;
  await page.route("**/api/farm/rotations/compare", (route) =>
    fail ? route.fulfill({ status: 503, json: { detail: "source down" } }) : route.fallback(),
  );
  await page.goto("/fields/1?tab=rotation");
  await expect(page.getByText(ru.errSourceUnavailable)).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: ru.retry }).click();
  await expect(page.locator(".rot-card")).toHaveCount(4);
});

test("own weights are used and cannot all be zero", async ({ page }) => {
  const mock = await open(page);
  await page.getByLabel(ru.rotPriority).selectOption("custom");
  await page.getByLabel(ru.rotWeightSoil, { exact: true }).selectOption("4");
  await expect.poll(() => compares(mock.requests).at(-1)?.weights).toEqual({ income: 5, risk: 2, soil: 4, water: 2 });
  for (const label of [ru.rotWeightIncome, ru.rotWeightRisk, ru.rotWeightSoil, ru.rotWeightWater])
    await page.getByLabel(label, { exact: true }).selectOption("0");
  await expect(page.getByText(ru.rotWeightsZero)).toBeVisible();
  await expect(page.getByRole("button", { name: ru.rotSave })).toBeDisabled();
  await expect(page.locator(".rot-card")).toHaveCount(0);
});

test("reports download for current settings and for a saved run", async ({ page }) => {
  const mock = await open(page);
  const reports = () => mock.requests.filter((r) => r.path.includes("/report."));
  const [pdf] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: ru.repPdf }).click()]);
  expect(pdf.suggestedFilename()).toMatch(/^AgriCascade - .+\.pdf$/);
  expect(reports().at(-1)).toMatchObject({ method: "POST" });
  await page.getByTestId("saved-run").first().getByRole("button", { name: /Открыть/ }).click();
  await expect(page.getByTestId("saved-open")).toBeVisible();
  const [xlsx] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: ru.repXlsx }).click()]);
  expect(xlsx.suggestedFilename()).toMatch(/\.xlsx$/);
  expect(reports().at(-1)).toMatchObject({ method: "GET" });
  expect(reports().at(-1)?.path).toContain(`analysis_id=${mock.saved[0].id}`);
});

test("a failed report says so and leaves the page working", async ({ page }) => {
  await open(page);
  await page.route("**/report.pdf*", (route) => route.fulfill({ status: 503, json: { detail: "source down" } }));
  await page.getByRole("button", { name: ru.repPdf }).click();
  await expect(page.getByText(ru.errSourceUnavailable)).toBeVisible();
  await expect(page.getByRole("button", { name: ru.repPdf })).toBeEnabled();
});
