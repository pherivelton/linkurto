import { expect, test } from "@playwright/test";
import { API, WEB_SEM_API } from "../playwright.config";
import { api, createLink, emptyList, fakeApi, signIn } from "./api";

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test("a página abre em português, com o título do linkurto", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveTitle("linkurto");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
});

test("sem links, explica como criar o primeiro", async ({ page }) => {
  await page.goto("/");

  await expect(emptyList(page)).toBeVisible();
});

test("lista os links do mais novo para o mais antigo", async ({
  page,
  request,
}) => {
  const first = await createLink(page, "https://nestjs.com/");
  const second = await createLink(page, "https://nextjs.org/docs");
  await request.get(`${API}/${first.code}`, { maxRedirects: 0 });

  await page.goto("/");

  const items = page.getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText(`${API}/${second.code}`);
  await expect(items.nth(0)).toContainText("https://nextjs.org/docs");
  await expect(items.nth(0)).toContainText("0 cliques");
  await expect(items.nth(1)).toContainText(`${API}/${first.code}`);
  await expect(items.nth(1)).toContainText("1 clique ·");
  await expect(items.nth(1)).toContainText(/criado em \d{2}\/\d{2}\/\d{4}/);
});

test("uma URL longa não quebra o layout em telas de 360 px", async ({
  page,
}) => {
  await createLink(page, `https://exemplo.com/${"a".repeat(1500)}`);
  await page.setViewportSize({ width: 360, height: 740 });

  await page.goto("/");

  await expect(page.getByRole("listitem")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

// Com 1.000 links longos, cada cópia a mais pesa vários MB.
test("a página traz cada URL só no HTML e nos dados do React", async ({
  page,
}) => {
  const urls = ["https://exemplo.com/?um", "https://exemplo.com/?dois"];
  for (const url of urls) await createLink(page, url);

  const html = await (await page.goto("/"))!.text();

  const copies = urls.map((url) => html.split(url).length - 1);
  expect(copies).toEqual([2, 2]);
});

test("cria um link, que aparece no topo da lista", async ({
  page,
}) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");

  await page.getByLabel("URL para encurtar").fill("https://nextjs.org/docs");
  await page.getByRole("button", { name: "Encurtar" }).click();

  const items = page.getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText("https://nextjs.org/docs");
  const created = await items.first().getByRole("link").first().innerText();
  await expect(page.locator("form").getByRole("status")).toHaveText(`Link criado: ${created}`);
  await expect(page.getByLabel("URL para encurtar")).toHaveValue("");
});

test("mostra o erro da API junto do campo e mantém o texto", async ({
  page,
}) => {
  await page.goto("/");
  const field = page.getByLabel("URL para encurtar");

  await field.fill("javascript:alert(1)");
  await field.press("Enter");

  await expect(field).toHaveAccessibleDescription(
    "URL: deve ser uma URL http ou https válida.",
  );
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await expect(field).toHaveValue("javascript:alert(1)");

  // O leitor de tela só repete um erro igual se o elemento for recriado.
  const alert = page.locator("form").getByRole("alert");
  await alert.evaluate((element) => element.setAttribute("data-old", ""));
  await field.press("Enter");
  await expect(page.locator('form [role="alert"]:not([data-old])')).toHaveText(
    "URL: deve ser uma URL http ou https válida.",
  );

  // Corrigir a URL remove o erro.
  await field.fill("https://nestjs.com/");
  await field.press("Enter");
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.locator("form").getByRole("alert")).toHaveCount(0);
});

test("um clique duplo cria um link só", async ({ page }) => {
  await page.goto("/");

  await page.getByLabel("URL para encurtar").fill("https://nestjs.com/");
  await page.getByRole("button", { name: "Encurtar" }).dblclick();

  await expect(page.locator("form").getByRole("status")).toContainText("Link criado");
  const links = await (await api(page, "/links")).json();
  expect(links).toHaveLength(1);
});

test("com a API ainda fora do ar, tentar de novo mantém o aviso", { tag: "@sem-api" }, async ({
  page,
}) => {
  await page.goto(WEB_SEM_API);
  await expect(page.getByRole("main")).toBeVisible();

  await page.getByRole("button", { name: "Tentar de novo" }).click();

  await expect(page.locator("main").getByRole("alert")).toContainText(
    "Não foi possível carregar seus links",
  );
});

test("com a API fora do ar, avisa e permite tentar de novo", { tag: "@sem-api" }, async ({
  page,
}) => {
  await page.goto(WEB_SEM_API);
  await expect(
    page.getByRole("heading", { name: "Não foi possível carregar seus links" }),
  ).toBeVisible();

  // A API "volta ao ar", sem nenhum link.
  const fake = await fakeApi(({ url }) => ({
    body: url === "/links" ? [] : { id: 1, email: "ana@exemplo.com" },
  }));
  try {
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(emptyList(page)).toBeVisible();
    // O botão sumiu; sem isto, o foco voltaria para o começo da página.
    await expect(
      page.getByRole("heading", { name: "Seus links" }),
    ).toBeFocused();
  } finally {
    fake.close();
  }

  // A API cai de novo com a página já aberta.
  const field = page.getByLabel("URL para encurtar");
  await field.fill("https://nestjs.com/");
  await field.press("Enter");
  await expect(field).toHaveAccessibleDescription(
    /Não foi possível criar o link/,
  );
  await expect(field).toHaveValue("https://nestjs.com/");
});
