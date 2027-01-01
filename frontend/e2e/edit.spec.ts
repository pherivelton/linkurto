import { expect, test, type Page } from "@playwright/test";
import { API, WEB_SEM_API } from "../playwright.config";
import { api, createExpiredLink, createLink, emptyList, fakeApi, onlyPage, signIn } from "./api";

// Longe do fuso do servidor, para provar que vale o da pessoa.
test.use({ timezoneId: "Asia/Tokyo" });
test.beforeEach(async ({ page }) => {
  await signIn(page);
});

const editButton = (page: Page) => page.getByRole("button", { name: /^Editar http/ });

async function openDialog(page: Page) {
  await editButton(page).click();
  const dialog = page.getByRole("dialog", { name: "Editar link" });
  await expect(dialog).toBeVisible();
  return {
    dialog,
    url: dialog.getByLabel("URL de destino"),
    expiresAt: dialog.getByLabel("Validade"),
    save: dialog.getByRole("button", { name: "Salvar" }),
    cancel: dialog.getByRole("button", { name: "Cancelar" }),
  };
}

async function savedLink(page: Page) {
  const { links } = await (await api(page, "/links")).json();
  return links[0];
}

test("muda a URL sem mexer na validade, e a lista mostra a troca", async ({
  page,
}) => {
  // Os segundos não aparecem no campo e não podem se perder.
  const { code } = await createLink(page, "https://nestjs.com/", {
    expiresAt: "2999-12-31T13:00:30.000Z",
  });
  await page.goto("/");
  await expect(page.getByText("URL trocada")).toHaveCount(0);

  const { dialog, url, expiresAt, save } = await openDialog(page);
  await expect(dialog).toHaveAccessibleDescription(
    new RegExp(`^${API}/${code} O link curto e os cliques continuam`),
  );
  await expect(url).toBeFocused();
  await expect(url).toHaveValue("https://nestjs.com/");
  await expect(expiresAt).toHaveValue("2999-12-31T22:00"); // Tóquio é UTC+9
  await url.fill("https://nextjs.org/");
  await save.click();

  await expect(dialog).toBeHidden();
  const item = page.getByRole("listitem");
  await expect(item).toContainText("https://nextjs.org/");
  await expect(item).toContainText(/URL trocada em \d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}/);
  await expect(page.getByText(`Link atualizado: ${API}/${code}`)).toHaveRole("status");
  await expect(editButton(page)).toBeFocused();
  expect((await savedLink(page)).expiresAt).toBe("2999-12-31T13:00:30.000Z");
});

test("muda a validade no horário da pessoa, e depois a remove", async ({
  page,
}) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");

  const first = await openDialog(page);
  await expect(first.expiresAt).toHaveValue("");
  await first.expiresAt.fill("2999-12-31T22:00");
  await first.save.click();

  const item = page.getByRole("listitem");
  await expect(item).toContainText("Vale até 31/12/2999, 22:00");
  await expect(item).not.toContainText("URL trocada");
  expect((await savedLink(page)).expiresAt).toBe("2999-12-31T13:00:00.000Z");

  const second = await openDialog(page);
  await second.dialog.getByRole("button", { name: "Remover validade" }).click();
  await expect(second.expiresAt).toHaveValue("");
  await expect(second.expiresAt).toBeFocused();
  await second.save.click();

  await expect(item).not.toContainText("Vale até");
  expect((await savedLink(page)).expiresAt).toBeNull();
});

test.describe("em um lugar com horário de verão", () => {
  test.use({ timezoneId: "America/New_York" });

  test("a validade aparece certa no dia em que o relógio muda", async ({
    page,
  }) => {
    // Uma hora depois de os relógios voltarem de 2h para 1h.
    await createLink(page, "https://nestjs.com/", {
      expiresAt: "2427-11-07T08:00:00.000Z",
    });
    await page.goto("/");
    await expect(page.getByRole("listitem")).toContainText("07/11/2427, 03:00");

    const { expiresAt } = await openDialog(page);

    await expect(expiresAt).toHaveValue("2427-11-07T03:00");
  });
});

test("corrige a URL de um link expirado sem exigir outra validade", async ({
  page,
}) => {
  await createExpiredLink(page);
  await page.goto("/");

  const { dialog, url, save } = await openDialog(page);
  await url.fill("https://nextjs.org/");
  await save.click();

  await expect(dialog).toBeHidden();
  const item = page.getByRole("listitem");
  await expect(item).toContainText("https://nextjs.org/");
  await expect(item).toContainText("Expirado em");
});

test("o erro aponta para o campo, e o que foi digitado continua lá", async ({
  page,
}) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  const { dialog, url, expiresAt, save } = await openDialog(page);

  await url.fill("https://nextjs.org/");
  await expiresAt.fill("2020-01-01T00:00");
  await save.click();

  await expect(dialog.getByRole("alert")).toHaveText(
    "Validade: deve ser uma data no futuro.",
  );
  await expect(expiresAt).toHaveAccessibleDescription(/deve ser uma data no futuro/);
  await expect(expiresAt).toHaveAttribute("aria-invalid", "true");
  await expect(expiresAt).toBeFocused();
  await expect(url).not.toHaveAttribute("aria-invalid");
  await expect(url).toHaveValue("https://nextjs.org/");
  await expect(expiresAt).toHaveValue("2020-01-01T00:00");

  await url.fill("nestjs");
  await expiresAt.fill("");
  await save.click();
  await expect(url).toHaveAccessibleDescription(
    "URL: deve ser uma URL http ou https válida.",
  );
  await expect(url).toBeFocused();
  // Logo abaixo do campo, e não no fim do formulário.
  await expect(url.locator("xpath=following-sibling::*")).toHaveRole("alert");
  await expect(expiresAt).not.toHaveAttribute("aria-invalid");
  expect((await savedLink(page)).url).toBe("https://nestjs.com/");
});

test("cancelar não muda nada, e abrir de novo mostra os dados atuais", async ({
  page,
}) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");

  const first = await openDialog(page);
  await first.url.fill("nada");
  await first.save.click();
  await expect(first.dialog.getByRole("alert")).toBeVisible();
  await first.cancel.click();
  await expect(first.dialog).toBeHidden();
  await expect(editButton(page)).toBeFocused();

  const second = await openDialog(page);
  await expect(second.url).toHaveValue("https://nestjs.com/");
  await expect(second.dialog.getByRole("alert")).toHaveCount(0);
  await second.url.fill("https://nextjs.org/");
  await page.keyboard.press("Escape");
  await expect(second.dialog).toBeHidden();
  await expect(editButton(page)).toBeFocused();
  expect((await savedLink(page)).url).toBe("https://nestjs.com/");
});

test("salvar sem mudar nada só fecha, sem dizer que atualizou", async ({
  page,
}) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");

  const { dialog, save } = await openDialog(page);
  await save.click();

  await expect(dialog).toBeHidden();
  await expect(editButton(page)).toBeFocused();
  await expect(page.getByText(/^Link atualizado/)).toHaveCount(0);
});

test("um link excluído em outra aba avisa e some da lista", async ({ page }) => {
  const { id, code } = await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  await api(page, `/links/${id}`, { method: "DELETE" });

  const { dialog, url, save } = await openDialog(page);
  await url.fill("https://nextjs.org/");
  await save.click();

  await expect(dialog).toBeHidden();
  await expect(emptyList(page)).toBeVisible();
  // O botão usado sumiu junto com o link; o foco vai para o aviso.
  const notice = page.getByText(`Este link não existe mais: ${API}/${code}`);
  await expect(notice).toHaveRole("status");
  await expect(notice).toBeFocused();
});

test("enquanto salva, não dá para cancelar", async ({ page }) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("/", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  const { dialog, url, cancel } = await openDialog(page);
  await url.fill("https://nextjs.org/");
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("button", { name: "Salvando…" })).toBeVisible();

  // Dois: o navegador só deixa impedir o primeiro.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  // force: o Playwright espera o fim do aria-disabled.
  await cancel.click({ force: true });
  await expect(dialog).toBeVisible();

  release();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("listitem")).toContainText("https://nextjs.org/");
});

test("voltar com a edição aberta não trava a página anterior", async ({
  page,
}) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/conta");
  await page.getByRole("link", { name: "Voltar para seus links" }).click();
  await expect(page).toHaveURL("/");
  const { dialog } = await openDialog(page);

  await page.goBack();
  await expect(page).toHaveURL("/conta");
  await page.getByRole("link", { name: "Voltar para seus links" }).click();

  await expect(page).toHaveURL("/");
  await expect(editButton(page)).toBeVisible();
  await expect(dialog).toBeHidden();
});

test("se a API cair, o erro aparece e o que foi digitado continua lá", { tag: "@sem-api" }, async ({
  page,
}) => {
  const link = {
    id: 1,
    code: "aB3xK9",
    url: "https://nestjs.com/",
    clicks: 0,
    createdAt: "2026-12-24T12:00:00.000Z",
    expiresAt: null,
    urlChangedAt: null,
  };
  const fake = await fakeApi(({ url }) => ({
    body: url === "/links" ? onlyPage(link) : { id: 1, email: "ana@exemplo.com" },
  }));
  try {
    await page.goto(WEB_SEM_API);
    await expect(editButton(page)).toBeVisible();
  } finally {
    fake.close();
  }
  const { dialog, url, save } = await openDialog(page);
  await url.fill("https://nextjs.org/");
  await save.click();

  await expect(dialog.getByRole("alert")).toContainText(
    "Não foi possível salvar o link",
  );
  await expect(url).toHaveValue("https://nextjs.org/");
});
