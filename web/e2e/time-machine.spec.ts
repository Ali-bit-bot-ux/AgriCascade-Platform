import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { dictionaries, makeT } from "../lib/i18n";
import type { Lang } from "../lib/schemas";
import { mockApi, noHorizontalScroll, shotsDir } from "./helpers";

// The page is checked against a real response saved by scripts/make_examples.py.
const body = readFileSync(path.join(__dirname, "../../backend/examples/time_machine.json"), "utf8");
const ru = dictionaries.ru;

async function open(page: Page, status = 200) {
  const mock = await mockApi(page);
  let calls = 0;
  await page.route("**/api/time-machine", (route) =>
    ++calls === 1 && status !== 200
      ? route.fulfill({ status, json: { detail: { code: "x", message: "x" } } })
      : route.fulfill({ contentType: "application/json", body }),
  );
  await page.goto("/time-machine");
  return mock;
}
const slider = (page: Page, lang: Lang = "ru") => page.getByRole("slider", { name: dictionaries[lang].tmSlider });
const cells = (page: Page, region: string) => page.locator(`[data-testid="tm-regions"] tr[data-region="${region}"] td`);

for (const [lang, label] of [["ru", "РУС"], ["kk", "ҚАЗ"], ["en", "EN"]] as const)
  for (const width of [390, 1440])
    test(`time machine in ${lang} at ${width} px`, async ({ page }) => {
      const t = makeT(lang);
      await page.setViewportSize({ width, height: 900 });
      const mock = await open(page);
      await page.getByRole("button", { name: label, exact: true }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("tmTitle"));
      await expect(page.getByRole("link", { name: t("navTime") })).toHaveAttribute("aria-current", "page");
      await noHorizontalScroll(page);

      await slider(page, lang).fill("30"); // 31 May
      await expect(cells(page, "sko").nth(0)).toHaveText(/93/);
      await expect(cells(page, "sko").nth(1)).toHaveText(/^0/);
      await expect(page.getByTestId("map-smai").locator(".tm-dot.lit")).toHaveCount(62);
      await expect(page.getByTestId("map-ndvi").locator(".tm-dot.lit")).toHaveCount(0);
      await page.screenshot({ path: path.join(shotsDir, `time-${lang}-${width}-may31.png`), fullPage: true });

      // The best region never stands without the overall median, and the mistakes stay open.
      await expect(page.getByTestId("tm-lead")).toContainText(t("tmLeadBig", { n: 15 }));
      await expect(page.getByTestId("tm-lead")).toContainText("133");
      await expect(page.getByTestId("tm-wrong")).toBeVisible();
      await expect(page.getByTestId("tm-wrong")).toContainText("38");
      await expect(page.getByTestId("reliability")).toContainText(t("reliabilityNoAdvantage"));
      await expect(page.locator("main")).not.toContainText(/\{\w+\}/);
      await page.getByRole("radio", { name: /2024/ }).check();
      await slider(page, lang).fill("91");
      await expect(page.getByTestId("count-smai")).toContainText("7");
      await expect(page.getByTestId("tm-wrong")).toContainText("38");
      await noHorizontalScroll(page);
      await page.screenshot({ path: path.join(shotsDir, `time-${lang}-${width}-2024.png`), fullPage: true });
      expect(mock.external).toEqual([]);
    });

test("playback runs to the end, pauses and restarts", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: ru.tmPlay }).click();
  await expect(page.getByRole("button", { name: ru.tmPause })).toBeVisible();
  await expect(slider(page)).not.toHaveValue("0");
  await page.getByRole("button", { name: ru.tmPause }).click();
  const stopped = await slider(page).inputValue();
  await page.waitForTimeout(500);
  await expect(slider(page)).toHaveValue(stopped);
  await slider(page).fill("89");
  await page.getByRole("button", { name: ru.tmPlay }).click();
  await expect(slider(page)).toHaveValue("91");
  await expect(page.getByRole("button", { name: ru.tmPlay })).toBeVisible();
  await page.getByRole("button", { name: ru.tmPlay }).click();
  await expect.poll(async () => Number(await slider(page).inputValue())).toBeLessThan(60);
});

test("reduced motion plays in steps between changes", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.getByRole("button", { name: ru.tmPlay }).click();
  await page.waitForTimeout(500);
  await expect(slider(page)).toHaveValue("0");
  await expect(slider(page)).toHaveValue("30", { timeout: 4000 });
});

test("works from the keyboard", async ({ page }) => {
  await open(page);
  await slider(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider(page)).toHaveAttribute("aria-valuetext", "2 мая");
  await page.keyboard.press("End");
  await expect(slider(page)).toHaveAttribute("aria-valuetext", "31 июля");
  await page.getByRole("radio", { name: /2021/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: /2022/ })).toBeChecked();
  await expect(slider(page)).toHaveValue("91"); // the date stays when the season changes
});

test("a failed request offers Retry and recovers", async ({ page }) => {
  await open(page, 503);
  const alert = page.getByRole("alert").filter({ hasText: ru.errorTitle });
  await alert.getByRole("button", { name: ru.retry }).click();
  await expect(page.getByTestId("map-smai")).toBeVisible();
});

test("opens from the menu and leads to advice and rotation", async ({ page }) => {
  await open(page);
  await page.goto("/");
  await page.getByRole("link", { name: ru.navTime }).click();
  await expect(page).toHaveURL(/\/time-machine$/);
  await expect(page.getByRole("link", { name: ru.tmNextRotation })).toHaveAttribute("href", "/fields");
  await page.getByRole("link", { name: ru.tmNextAdvice }).click();
  await expect(page.getByTestId("actions-emergency")).toBeVisible();
  await page.getByRole("link", { name: ru.navSignal }).click();
  await expect(page.locator("#region")).toBeVisible();
});
