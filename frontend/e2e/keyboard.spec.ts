import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { emptyList, signIn } from "./api";

test.use({ viewport: { width: 360, height: 740 } });
test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test("cria, copia, edita e exclui só com o teclado, em 360 px", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Sair" })).toBeVisible();
  await page.keyboard.press("Tab"); // Minha conta
  await page.keyboard.press("Tab"); // Sair
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("URL para encurtar")).toBeFocused();
  await page.keyboard.type("https://nestjs.com/");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Código")).toBeFocused();
  const code = `teclado-${randomUUID().slice(0, 8)}`;
  await page.keyboard.type(code);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Validade")).toBeFocused();
  // Cada parte preenchida já passa para a próxima. O navegador decide a ordem de
  // dia e mês e se há AM/PM, então o texto serve para qualquer formato.
  await page.keyboard.type("121229991030a");
  await expect(page.getByLabel("Validade")).toHaveValue("2999-12-12T10:30");
  await page.keyboard.press("Tab"); // o botão que abre o calendário
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Encurtar" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listitem")).toContainText(`/${code}`);

  await page.keyboard.press("Tab"); // o link curto
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /^Copiar/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Copiado", { exact: true })).toBeVisible();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /^Estatísticas/ })).toBeFocused();
  await page.keyboard.press("Tab");
  const edit = page.getByRole("button", { name: /^Editar/ });
  await expect(edit).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("URL de destino")).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.type("docs");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listitem")).toContainText(
    "https://nestjs.com/docs",
  );
  await expect(edit).toBeFocused();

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
  await expect(emptyList(page)).toBeVisible();
});
