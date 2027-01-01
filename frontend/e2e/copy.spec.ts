import { expect, test } from "@playwright/test";
import { API } from "../playwright.config";
import { createLink, signIn } from "./api";

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test("copia o link curto completo e confirma", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { code } = await createLink(page, "https://nestjs.com/");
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
}) => {
  // É o que acontece em um endereço sem HTTPS que não seja o localhost.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");

  await page.getByRole("button", { name: /^Copiar/ }).click();

  await expect(page.getByRole("listitem").getByRole("status")).toHaveText(
    "Não foi possível copiar. Selecione o link e copie à mão.",
  );
});

for (const width of [360, 1280]) {
  test(`o aviso de cópia não tira o botão de excluir do lugar em ${width} px`, async ({
    page,
  }) => {
    await createLink(page, "https://nestjs.com/");
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/");
    const deleteButton = page.getByRole("button", { name: /^Excluir/ });
    // Clicar em um botão fora da tela rola a página, o que mudaria a posição.
    await deleteButton.scrollIntoViewIfNeeded();
    const before = await deleteButton.boundingBox();

    await page.getByRole("button", { name: /^Copiar/ }).click();

    await expect(
      page.getByRole("listitem").getByRole("status"),
    ).not.toBeEmpty();
    expect(await deleteButton.boundingBox()).toEqual(before);
  });
}

test("copiar de novo repete o aviso para o leitor de tela", async ({
  page,
}) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  const status = page.getByRole("listitem").getByRole("status");
  const copyButton = page.getByRole("button", { name: /^Copiar/ });

  await copyButton.click();
  await expect(status).not.toBeEmpty();
  // Um texto igual só é anunciado se o elemento dele for recriado.
  await status.evaluate((element) =>
    element.firstElementChild?.setAttribute("data-old", ""),
  );
  await copyButton.click();

  await expect(status.locator("span:not([data-old])")).toBeVisible();
});
