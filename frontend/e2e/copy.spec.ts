import { expect, test } from "@playwright/test";
import { API } from "../playwright.config";
import { createLink, deleteAllLinks } from "./api";

test.beforeEach(({ request }) => deleteAllLinks(request));

test("copia o link curto completo e confirma", async ({
  page,
  context,
  request,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { code } = await createLink(request, "https://nestjs.com/");
  await page.goto("/");

  await page.getByRole("button", { name: `Copiar ${API}/${code}` }).click();

  await expect(page.getByRole("listitem").getByRole("status")).toHaveText(
    "Copiado",
  );
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `${API}/${code}`,
  );
});

test("avisa quando o navegador não permite copiar", async ({
  page,
  request,
}) => {
  // É o que acontece em um endereço sem HTTPS que não seja o localhost.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await createLink(request, "https://nestjs.com/");
  await page.goto("/");

  await page.getByRole("button", { name: /^Copiar/ }).click();

  await expect(page.getByRole("listitem").getByRole("status")).toHaveText(
    "Não foi possível copiar. Selecione o link e copie à mão.",
  );
});
