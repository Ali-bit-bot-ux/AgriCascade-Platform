import { expect, test } from "@playwright/test";
import { dictionaries } from "../lib/i18n";
import { makeAdvice, makeSignal, signalForYear } from "../tests/fixtures";
import { mockApi } from "./helpers";

const ru = dictionaries.ru;

test("a failed signal request shows an error and Retry recovers", async ({ page }) => {
  await mockApi(page, { signal: (region, year, count) => (count === 1 ? 503 : signalForYear(region, year)) });
  await page.goto("/");
  await page.getByRole("button", { name: ru.toSignal }).click();
  const alert = page.getByRole("alert").filter({ hasText: ru.errorTitle });
  await expect(alert).toBeVisible();
  await expect(alert).not.toContainText("503");
  await alert.getByRole("button", { name: ru.retry }).click();
  await expect(page.getByTestId("verdict")).toContainText(ru.verdictWarning);
  await expect(page.getByRole("alert").filter({ hasText: ru.errorTitle })).toHaveCount(0);
});

test("a failed catalog request shows an error and Retry recovers", async ({ page }) => {
  await mockApi(page, { catalog: async (count) => (count === 1 ? 502 : (await import("../tests/fixtures")).catalog) });
  await page.goto("/");
  const alert = page.getByRole("alert").filter({ hasText: ru.errorTitle });
  await expect(alert).toBeVisible();
  await alert.getByRole("button", { name: ru.retry }).click();
  await expect(page.locator("#region")).toBeVisible();
});

test("a response that breaks the contract is treated as an error", async ({ page }) => {
  await mockApi(page, { signal: () => ({ ...makeSignal("calm"), verdict: "panic" }) });
  await page.goto("/");
  await page.getByRole("button", { name: ru.toSignal }).click();
  await expect(page.getByRole("alert").filter({ hasText: ru.errorTitle })).toBeVisible();
  await expect(page.getByTestId("verdict")).toHaveCount(0);
});

test("a slow answer for an earlier selection is ignored", async ({ page }) => {
  await mockApi(page, {
    signal: async (region, year) => {
      if (year === 2021) await new Promise((r) => setTimeout(r, 1500));
      return signalForYear(region, year);
    },
  });
  await page.goto("/");
  await page.getByRole("button", { name: ru.toSignal }).click(); // 2021, slow
  await page.getByRole("navigation", { name: ru.stepsLabel }).getByRole("button", { name: ru.step1 }).click();
  await page.selectOption("#year", "2018"); // watch, fast
  await page.getByRole("button", { name: ru.toSignal }).click();
  await expect(page.getByTestId("verdict")).toContainText(ru.verdictWatch);
  await page.waitForTimeout(2000);
  await expect(page.getByTestId("verdict")).toContainText(ru.verdictWatch);
  await expect(page.getByTestId("verdict")).not.toContainText(ru.verdictWarning);
});

test("missing numbers show no-data text and never 0", async ({ page }) => {
  await mockApi(page, {
    signal: (region, year) => {
      const s = makeSignal("watch", region, year);
      return {
        ...s,
        precip: { may_june_mm: null, percentile_vs_other_years: null, below_p20: null },
        alarm: { smai_share: null, smai_date: null, ndvi_share: null, ndvi_date: null },
        outcome: { event_share: null, event: null },
      };
    },
  });
  await page.goto("/");
  await page.getByRole("button", { name: ru.toSignal }).click();
  await expect(page.getByTestId("outcome")).toContainText(ru.noData);
  const rain = page.getByRole("region", { name: ru.rainTitle });
  await expect(rain).toContainText(ru.noData);
  await expect(rain).not.toContainText(/\b0\s*мм/);
  await expect(page.locator("[data-verdict] .conditions")).toContainText(ru.condUnknown);
});

test("works from the keyboard", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: ru.skipLink })).toBeFocused();
  // Language switch by keyboard.
  await page.getByRole("button", { name: "EN", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  // Next step by keyboard, focus moves to the new heading.
  await page.getByRole("button", { name: dictionaries.en.toSignal }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: dictionaries.en.signalTitle, level: 2 })).toBeFocused();
  // Dialog opens and closes with the keyboard, and focus returns.
  const trust = page.getByRole("button", { name: dictionaries.en.trustButton }).first();
  await trust.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trust).toBeFocused();
});

test("the verdict is announced politely and reliability stays visible", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await page.getByRole("button", { name: ru.toSignal }).click();
  await expect(page.getByTestId("verdict")).toHaveAttribute("aria-live", "polite");
  await expect(page.getByTestId("reliability")).toBeVisible();
});

test("a stage choice is sent to the advice endpoint", async ({ page }) => {
  const mock = await mockApi(page);
  await page.goto("/");
  await page.selectOption("#stage", "1");
  await page.getByRole("button", { name: ru.toSignal }).click();
  await page.getByRole("button", { name: ru.toAdvice }).click();
  await expect(page.getByTestId("actions-season")).toBeVisible();
  const advice = mock.requests.find((r) => r.url === "/api/advice");
  expect(JSON.parse(advice?.body ?? "{}")).toMatchObject({ stage_index: 1 });
});

test("an advice error offers Retry and recovers", async ({ page }) => {
  let calls = 0;
  await mockApi(page, { advice: (body) => (++calls === 1 ? 503 : makeAdvice("optimal", body.lang === "kk" ? "kk" : "ru")) });
  await page.goto("/");
  await page.getByRole("button", { name: ru.toSignal }).click();
  await page.getByRole("button", { name: ru.toAdvice }).click();
  const alert = page.getByRole("alert").filter({ hasText: ru.errorTitle });
  await expect(alert).toBeVisible();
  await alert.getByRole("button", { name: ru.retry }).click();
  await expect(page.getByTestId("actions-emergency")).toBeVisible();
});
test("the user can reduce motion without breaking layout", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockApi(page);
  await page.goto("/");
  await expect(page.locator("#region")).toBeVisible();
});