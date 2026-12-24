import { expect, test } from "@playwright/test";

test("a página abre em português, com o título do linkurto", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveTitle("linkurto");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
});
