import { expect, test } from "@playwright/test";
import path from "node:path";
import { dictionaries, makeT } from "../lib/i18n";
import type { Lang } from "../lib/schemas";
import { mockApi, noHorizontalScroll, shotsDir } from "./helpers";

const langs: { lang: Lang; label: string }[] = [
  { lang: "ru", label: "РУС" },
  { lang: "kk", label: "ҚАЗ" },
  { lang: "en", label: "EN" },
];
const viewports = [
  { name: "390", width: 390, height: 844 },
  { name: "1440", width: 1440, height: 900 },
];

for (const { lang, label } of langs) {
  for (const vp of viewports) {
    test(`whole flow in ${lang} at ${vp.name} px`, async ({ page }) => {
      const t = makeT(lang);
      const dict = dictionaries[lang];
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const mock = await mockApi(page);
      await page.goto("/");
      await page.getByRole("button", { name: label, exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", lang);

      // Step 1: choices, past-seasons note, risky-soil warning, passport.
      await expect(page.getByTestId("past-note")).toContainText(dict.pastNote.slice(0, 20));
      await page.selectOption("#region", "kostanay");
      await page.selectOption("#year", "2021");
      await page.selectOption("#crop", "spring_wheat");
      await page.selectOption("#soil", "sandy_arenosol");
      await expect(page.locator("[data-fit='risk']")).toContainText(dict.fitRiskTitle);
      await expect(page.getByTestId("passport")).toContainText("2021");
      await expect(page.getByTestId("passport")).toContainText(lang === "en" ? "Kostanay" : lang === "kk" ? "Қостанай" : "Костанайская");
      await noHorizontalScroll(page);
      await page.screenshot({ path: path.join(shotsDir, `${lang}-${vp.name}-1-field.png`), fullPage: true });

      // Step 2: signal.
      await page.getByRole("button", { name: dict.toSignal }).click();
      await expect(page.getByTestId("verdict")).toContainText(dict.verdictWarning);
      await expect(page.getByTestId("verdict")).toContainText(dict.verdictWarningText.slice(0, 25));
      await expect(page.getByTestId("outcome")).toContainText(dict.outcomeBadge);
      const reliability = page.getByTestId("reliability");
      await expect(reliability).toContainText(t("reliabilityFalse", { n: 65 }));
      await expect(reliability).toContainText(dict.reliabilityNoAdvantage);
      await expect(reliability).toContainText(dict.reliabilityVerdict);
      await expect(page.locator("svg[role='img']").first()).toBeVisible();
      await expect(page.getByText(dict.chartTable)).toBeVisible();
      await noHorizontalScroll(page);
      await page.screenshot({ path: path.join(shotsDir, `${lang}-${vp.name}-2-signal.png`), fullPage: true });

      // Step 3: advice.
      await page.getByRole("button", { name: dict.toAdvice }).click();
      await expect(page.getByTestId("actions-emergency")).toBeVisible();
      await expect(page.getByTestId("agronomist-note")).toContainText(dict.agronomistNote.slice(0, 20));
      await expect(page.getByRole("link", { name: new RegExp(dict.referenceOpen) })).toHaveAttribute(
        "href",
        "https://doi.org/10.0000/example",
      );
      if (lang === "en") await expect(page.getByTestId("en-note")).toBeVisible();
      else await expect(page.getByTestId("en-note")).toHaveCount(0);
      await expect(page.getByRole("button", { name: dict.print })).toBeVisible();
      await noHorizontalScroll(page);
      await page.screenshot({ path: path.join(shotsDir, `${lang}-${vp.name}-3-advice.png`), fullPage: true });

      // The advice request carries the content language: kk for Kazakh, ru otherwise.
      const advice = mock.requests.find((r) => r.url === "/api/advice");
      expect(JSON.parse(advice?.body ?? "{}")).toMatchObject({
        crop_id: "spring_wheat",
        soil_id: "sandy_arenosol",
        lang: lang === "kk" ? "kk" : "ru",
      });

      // Trust dialog.
      await page.getByRole("button", { name: dict.trustButton }).first().click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toContainText("138");
      // The later check that did not repeat the lead stands next to it.
      await expect(dialog).toContainText(makeT(lang)("trustSecondText", { from: 2000, to: 2014, median: "−1", lo: "−1", hi: "14", n: 249, events: 374 }));
      await expect(dialog).toContainText(dict.trustHypothesisNo);
      await expect(dialog.getByRole("link", { name: /SMAP/ })).toBeVisible();
      await page.screenshot({ path: path.join(shotsDir, `${lang}-${vp.name}-4-trust.png`) });
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);

      expect(mock.external).toEqual([]);
    });
  }
}