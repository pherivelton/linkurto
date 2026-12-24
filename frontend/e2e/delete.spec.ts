import { createServer } from "node:http";
import { expect, test } from "@playwright/test";
import { API, API_FORA_DO_AR, WEB_SEM_API } from "../playwright.config";
import { createLink, deleteAllLinks } from "./api";

test.beforeEach(({ request }) => deleteAllLinks(request));

test("a confirmação diz qual link será excluído, e cancelar não exclui", async ({
  page,
  request,
}) => {
  const { code } = await createLink(request, "https://nestjs.com/");
  await page.goto("/");
  const open = page.getByRole("button", { name: `Excluir ${API}/${code}` });

  await open.click();

  const dialog = page.getByRole("alertdialog", { name: "Excluir este link?" });
  await expect(dialog).toContainText(`${API}/${code}`);
  await expect(dialog).toContainText("https://nestjs.com/");
  // O foco começa na opção que não apaga nada.
  await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  expect(await (await request.get(`${API}/links`)).json()).toHaveLength(1);
});

test("depois de confirmar, o link some da lista", async ({ page, request }) => {
  const kept = await createLink(request, "https://nestjs.com/");
  const { code } = await createLink(request, "https://nextjs.org/");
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

test("um link já excluído em outra aba só some da lista", async ({
  page,
  request,
}) => {
  const { id } = await createLink(request, "https://nestjs.com/");
  await page.goto("/");
  await request.delete(`${API}/links/${id}`);

  await page.getByRole("button", { name: /^Excluir/ }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Excluir" })
    .click();

  await expect(page.getByText("Você ainda não tem links.")).toBeVisible();
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
});

test("se a API cair, a confirmação mostra o erro e continua aberta", async ({
  page,
}) => {
  const link = {
    id: 1,
    code: "aB3xK9",
    url: "https://nestjs.com/",
    clicks: 0,
    createdAt: "2026-12-24T12:00:00.000Z",
  };
  const api = createServer((_, response) => {
    response
      .setHeader("Content-Type", "application/json")
      .end(JSON.stringify([link]));
  });
  await new Promise<void>((resolve) =>
    api.listen(Number(new URL(API_FORA_DO_AR).port), "127.0.0.1", resolve),
  );
  try {
    await page.goto(WEB_SEM_API);
    await page.getByRole("button", { name: /^Excluir/ }).click();
  } finally {
    api.closeAllConnections();
    api.close();
  }
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Excluir" }).click();

  await expect(dialog.getByRole("alert")).toContainText(
    "Não foi possível excluir o link",
  );
  await expect(page.locator("main li")).toHaveCount(1);
});
