import { expect, test } from "@playwright/test";
import { API, WEB_SEM_API } from "../playwright.config";
import { api, createLink, emptyList, fakeApi, onlyPage, signIn } from "./api";

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test("a confirmação diz qual link será excluído, e cancelar não exclui", async ({
  page,
}) => {
  const { code } = await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  const open = page.getByRole("button", { name: `Excluir ${API}/${code}` });

  await open.click();

  const dialog = page.getByRole("alertdialog", { name: "Excluir este link?" });
  await expect(dialog).toContainText(`${API}/${code}`);
  await expect(dialog).toContainText("https://nestjs.com/");
  await expect(dialog).toHaveAccessibleDescription(
    `${API}/${code} Quem abrir o link curto não chegará mais ao endereço. O código não poderá ser usado de novo, nem por você.`,
  );
  // O foco começa na opção que não apaga nada.
  await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  expect((await (await api(page, "/links")).json()).links).toHaveLength(1);
});

test("voltar com a confirmação aberta não trava a página anterior", async ({
  page,
}) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/conta");
  await page.getByRole("link", { name: "Voltar para seus links" }).click();
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: /^Excluir http/ }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL("/conta");
  await page.getByRole("link", { name: "Voltar para seus links" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("alertdialog")).toBeHidden();
});

test("depois de confirmar, o link some da lista", async ({ page }) => {
  const kept = await createLink(page, "https://nestjs.com/");
  const { code } = await createLink(page, "https://nextjs.org/");
  await page.goto("/");

  await page.getByRole("button", { name: `Excluir ${API}/${code}` }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Excluir" })
    .click();

  await expect(page.getByRole("alertdialog")).toBeHidden();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("listitem")).toContainText(kept.code);
  // O botão usado sumiu junto com o link; o foco vai para o aviso.
  const notice = page.getByText(`Link excluído: ${API}/${code}`);
  await expect(notice).toHaveRole("status");
  await expect(notice).toBeFocused();
});

test("durante a exclusão, não dá para cancelar", async ({ page }) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  await page.getByRole("button", { name: /^Excluir http/ }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Excluir" }).click();
  await expect(dialog.getByRole("button", { name: "Excluindo…" })).toBeVisible();

  await expect(
    dialog.getByRole("status").filter({ hasText: "Excluindo o link" }),
  ).toBeAttached();
  // Dois: o navegador só deixa impedir o primeiro.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  // force: o Playwright espera o fim do aria-disabled.
  await dialog.getByRole("button", { name: "Cancelar" }).click({ force: true });
  await expect(dialog).toBeVisible();

  release();
  await expect(dialog).toBeHidden();
  await expect(emptyList(page)).toBeVisible();
});

test("um link já excluído em outra aba só some da lista", async ({
  page,
}) => {
  const { id } = await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  await api(page, `/links/${id}`, { method: "DELETE" });

  await page.getByRole("button", { name: /^Excluir/ }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Excluir" })
    .click();

  await expect(emptyList(page)).toBeVisible();
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
});

test("se a API cair, a confirmação mostra o erro e continua aberta", { tag: "@sem-api" }, async ({
  page,
}) => {
  const link = {
    id: 1,
    code: "aB3xK9",
    url: "https://nestjs.com/",
    clicks: 0,
    createdAt: "2026-12-24T12:00:00.000Z",
  };
  const fake = await fakeApi(({ url }) => ({
    body: url === "/links" ? onlyPage(link) : { id: 1, email: "ana@exemplo.com" },
  }));
  try {
    await page.goto(WEB_SEM_API);
    await page.getByRole("button", { name: /^Excluir/ }).click();
  } finally {
    fake.close();
  }
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Excluir" }).click();

  await expect(dialog.getByRole("alert")).toContainText(
    "Não foi possível excluir o link",
  );
  await expect(page.locator("main li")).toHaveCount(1);
});
