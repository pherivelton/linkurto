import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { WEB_SEM_API } from "../playwright.config";
import { createLink, deleteAllLinks } from "./api";

/** Regras do WCAG 2.2 A e AA. Só falhas graves reprovam (CONSTRAINTS.md). */
async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = violations
    .filter(({ impact }) => impact === "critical" || impact === "serious")
    .map(({ id, help, nodes }) => ({
      id,
      help,
      elements: nodes.map(({ html }) => html),
    }));
  expect(serious).toEqual([]);
}

test.beforeEach(({ request }) => deleteAllLinks(request));

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`tema ${colorScheme}`, () => {
    test.use({ colorScheme });

    test("lista vazia", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByText("Você ainda não tem links.")).toBeVisible();
      await expectAccessible(page);
    });

    test("lista com links, sucesso e erro ao criar", async ({
      page,
      request,
    }) => {
      await createLink(request, "https://nestjs.com/");
      await page.goto("/");
      const field = page.getByLabel("URL para encurtar");

      await field.fill("https://nextjs.org/");
      await field.press("Enter");
      await expect(page.locator("form").getByRole("status")).toContainText("Link criado");
      await expectAccessible(page);

      await field.fill("nestjs");
      await field.press("Enter");
      await expect(page.locator("form").getByRole("alert")).toBeVisible();
      await expectAccessible(page);
    });

    test("API fora do ar", async ({ page }) => {
      await page.goto(WEB_SEM_API);
      await expect(
        page.getByRole("button", { name: "Tentar de novo" }),
      ).toBeVisible();
      await expectAccessible(page);
    });
  });
}
