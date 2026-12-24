import { expect, test } from "@playwright/test";
import { deleteAllLinks } from "./api";

test.use({ viewport: { width: 360, height: 740 } });
test.beforeEach(({ request }) => deleteAllLinks(request));

test("cria, copia e exclui só com o teclado, em 360 px", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  await expect(page.getByRole("link", { name: "Entrar" })).toBeVisible();
  await page.keyboard.press("Tab"); // Entrar
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("URL para encurtar")).toBeFocused();
  await page.keyboard.type("https://nestjs.com/");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listitem")).toHaveCount(1);

  await page.keyboard.press("Tab"); // Encurtar
  await page.keyboard.press("Tab"); // o link curto
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /^Copiar/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Copiado", { exact: true })).toBeVisible();

  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: /^Excluir/ })).toBeFocused();

  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Link excluído/)).toBeFocused();
  await expect(page.getByText("Você ainda não tem links.")).toBeVisible();
});
