import { randomUUID } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { API, WEB_SEM_API } from "../playwright.config";
import {
  api,
  createLink,
  emptyList,
  fakeApi,
  fillList,
  onlyPage,
  signIn,
} from "./api";

let email: string;

test.beforeEach(async ({ page }) => {
  ({ email } = await signIn(page));
});

/** As partes da lista que mudam com as páginas. */
function listOf(page: Page) {
  const region = page.getByRole("region", { name: "Seus links" });
  const pages = region.getByRole("navigation", { name: "Páginas" });
  return {
    region,
    title: page.getByRole("heading", { name: "Seus links" }),
    items: region.getByRole("listitem"),
    status: region.getByRole("status").filter({ hasText: /lista|página|novos/ }),
    pages,
    next: pages.getByRole("link", { name: "Próximos links" }),
    latest: pages.getByRole("link", { name: "Ver os mais novos" }),
  };
}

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

test("o símbolo aparece no topo e na aba, e o leitor de tela lê só o nome", async ({
  page,
}) => {
  await page.goto("/");

  const name = page.getByRole("heading", { level: 1 });
  await expect(name).toMatchAriaSnapshot('- heading "linkurto" [level=1]');
  await expect(name.locator("svg")).toBeVisible();

  for (const type of ["image/svg+xml", "image/x-icon"]) {
    const icon = page.locator(`link[rel=icon][type="${type}"]`);
    const size = await icon.evaluate(async (link: HTMLLinkElement) => {
      const image = new Image();
      image.src = link.href;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    });
    expect(size[0], type).toBeGreaterThan(0);
    expect(size[0], type).toBe(size[1]);
  }
});

test("no computador, de 6 a 8 links cabem na tela, com os botões ao lado", async ({
  page,
}) => {
  await fillList(email, 20);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  const { items } = listOf(page);
  await expect(items).toHaveCount(20);

  await items.first().evaluate((item) => item.scrollIntoView());

  const visible = await items.evaluateAll(
    (all) =>
      all.filter((item) => {
        const { top, bottom } = item.getBoundingClientRect();
        return top >= 0 && bottom <= innerHeight;
      }).length,
  );
  expect(visible).toBeGreaterThanOrEqual(6);
  expect(visible).toBeLessThanOrEqual(8);
  const text = (await items.first().getByText(/criado em/).boundingBox())!;
  const copy = items.first().getByRole("button", { name: /^Copiar/ });
  expect((await copy.boundingBox())!.x).toBeGreaterThan(text.x + text.width);
});

test("os botões e os campos têm o tamanho e a cor do sistema visual", async ({
  page,
}) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  const button = (name: string | RegExp) => page.getByRole("button", { name });
  const expectLook = async (locator: Locator, height: string, color: string) => {
    await expect(locator).toHaveCSS("height", height);
    await expect(locator).toHaveCSS("background-color", color);
  };
  const [none, brand, danger] = [
    "rgba(0, 0, 0, 0)",
    "rgb(10, 107, 74)",
    "rgb(179, 38, 30)",
  ];

  await expectLook(button("Encurtar"), "48px", brand);
  for (const field of ["URL para encurtar", "Código", "Validade"])
    await expect(page.getByLabel(field)).toHaveCSS("height", "48px");
  for (const name of ["Sair", /^Copiar/, /^Editar/, /^Excluir/])
    await expectLook(button(name), "36px", none);
  await expectLook(
    page.getByRole("link", { name: /^Estatísticas/ }),
    "36px",
    none,
  );
  await expect(button(/^Excluir/)).toHaveCSS("color", danger);

  await button(/^Editar/).click();
  await expectLook(button("Cancelar"), "48px", none);
  await expectLook(button("Salvar"), "48px", brand);
  await expect(page.getByRole("dialog")).toHaveCSS("border-radius", "16px");
  await button("Cancelar").click();

  await button(/^Excluir/).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toHaveCSS("border-radius", "16px");
  await expectLook(
    dialog.getByRole("button", { name: "Excluir" }),
    "48px",
    danger,
  );
});

for (const [width, style] of [
  [320, ""],
  [320, "html { font-size: 200% }"],
  [960, "html { font-size: 200% }"],
] as const) {
  test(`a lista, o formulário e os avisos cabem em ${width} px${style && ", com o texto em 200%"}`, async ({
    page,
  }) => {
    await createLink(page, `https://exemplo.com/${"a".repeat(200)}`, {
      code: `comprido-${randomUUID().slice(0, 20)}`,
      expiresAt: "2999-12-31T23:59:00Z",
    });
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/");
    if (style) await page.addStyleTag({ content: style });
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
    const field = page.getByLabel("URL para encurtar");

    await field.fill("nestjs");
    await field.press("Enter");
    await expect(page.locator("form").getByRole("alert")).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);

    await field.fill("https://nestjs.com/");
    await field.press("Enter");
    await expect(page.getByText(/^Link criado/)).toBeVisible();
    await page.getByRole("button", { name: /^Copiar/ }).first().click();
    await expect(
      page.getByRole("listitem").first().getByRole("status"),
    ).not.toBeEmpty();
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
}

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

test("com 100 links, a lista não tem páginas", async ({ page }) => {
  await fillList(email, 100);
  await page.goto("/");
  const { items, pages } = listOf(page);

  await expect(items).toHaveCount(100);
  await expect(pages).toHaveCount(0);
});

test("com mais de 100 links, o teclado chega a todos em 360 px", async ({
  page,
}) => {
  await fillList(email, 101);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  const { title, items, status, next, latest } = listOf(page);
  await expect(items).toHaveCount(100);
  await expect(items.first()).toContainText("https://exemplo.com/101");
  await expect(status).toHaveText("Aqui estão os 100 mais novos.");
  await expect(latest).toHaveCount(0);

  // O leitor de tela só anuncia a troca se o elemento continuar o mesmo.
  const announced = await status.elementHandle();
  await next.press("Enter");

  await expect(items).toHaveCount(1);
  await expect(items).toContainText("https://exemplo.com/1");
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  await expect(items).toBeInViewport();
  await expect(status).toHaveText(
    "Continuação da lista, com os links mais antigos.",
  );
  expect(await announced?.evaluate((element) => element.isConnected)).toBe(true);
  await expect(next).toHaveCount(0);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await page.goBack();
  await expect(items).toHaveCount(100);
  await expect(title).toBeFocused();
  await page.goForward();
  await expect(items).toHaveCount(1);

  await latest.press("Enter");
  await expect(items).toHaveCount(100);
  await expect(title).toBeFocused();
  // A tela para no começo da lista, e não no formulário.
  await expect
    .poll(async () => (await title.boundingBox())?.y)
    .toBeLessThan(100);
});

test("da segunda página para a terceira, o aviso é lido de novo", async ({
  page,
}) => {
  await fillList(email, 201);
  await page.goto("/");
  const { items, status, next } = listOf(page);
  await next.click();
  await expect(items.first()).toContainText("https://exemplo.com/101");

  // O texto é o mesmo: o leitor de tela só o repete se ele for recriado, e dentro
  // de um elemento que já estava na página.
  await status.evaluate((element) => {
    element.setAttribute("data-old", "");
    element.firstElementChild?.setAttribute("data-old", "");
  });
  await next.click();

  await expect(items).toHaveCount(1);
  await expect(page.locator("[role=status][data-old] > :not([data-old])")).toHaveText(
    "Continuação da lista, com os links mais antigos.",
  );
});

test("editar e excluir na segunda página não saem dela", async ({ page }) => {
  await fillList(email, 102);
  await page.goto("/");
  const { region, items, status, next, latest } = listOf(page);
  await next.click();
  await expect(items).toHaveCount(2);

  await items.first().getByRole("button", { name: /^Editar/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("URL de destino").fill("https://nextjs.org/");
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(items.first()).toContainText("https://nextjs.org/");
  await expect(items).toHaveCount(2);

  for (const left of [1, 0]) {
    await items.first().getByRole("button", { name: /^Excluir/ }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Excluir" })
      .click();
    await expect(items).toHaveCount(left);
  }

  await expect(status).toHaveText("Não há mais links nesta página.");
  await expect(emptyList(page)).toHaveCount(0);
  await expect(region.getByText(/^Link excluído/)).toBeFocused();
  await latest.click();
  await expect(items).toHaveCount(100);
});

test("criar um link na segunda página volta para a primeira", async ({
  page,
}) => {
  await fillList(email, 101);
  // Uma tela baixa, como com zoom: do primeiro campo, não se vê o título da lista.
  await page.setViewportSize({ width: 360, height: 400 });
  await page.goto("/");
  const { title, items, next } = listOf(page);
  await next.click();
  await expect(items).toHaveCount(1);

  const field = page.getByLabel("URL para encurtar");
  await field.fill("https://nextjs.org/docs");
  await field.press("Enter");

  await expect(items).toHaveCount(100);
  await expect(items.first()).toContainText("https://nextjs.org/docs");
  await expect(page).toHaveURL("/");
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  const created = page.locator("form").getByRole("status");
  await expect(created).toContainText("Link criado");
  await expect(created).toBeInViewport();
});

test("uma página que não existe avisa, e o resto funciona", async ({ page }) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/?after=abc");
  const { region, items, latest } = listOf(page);

  await expect(region.getByRole("alert")).toHaveText(
    "Esta página não existe.",
  );
  await expect(page.getByRole("main")).toContainText(email);
  await latest.click();
  await expect(items).toHaveCount(1);
  await expect(region.getByRole("alert")).toHaveCount(0);
});

test("na segunda página, o aviso de esperar deixa voltar aos mais novos", async ({
  page,
}) => {
  const { id } = await createLink(page, "https://nestjs.com/");
  await Promise.all(Array.from({ length: 60 }, () => api(page, "/links")));

  await page.goto(`/?after=${id}`);

  const { region, latest } = listOf(page);
  await expect(region.getByRole("alert")).toContainText("Espere 1 minuto");
  await expect(latest).toBeVisible();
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
  const { links } = await (await api(page, "/links")).json();
  expect(links).toHaveLength(1);
});

for (const [colorScheme, brand, muted] of [
  ["light", "rgb(10, 107, 74)", "rgb(75, 97, 88)"],
  ["dark", "rgb(116, 211, 169)", "rgb(165, 187, 177)"],
] as const) {
  test(`as telas de erro usam o sistema visual, no tema ${colorScheme}`, { tag: "@sem-api" }, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    for (const path of ["/", "/conta", "/links/5", "/links/5/aparelhos"]) {
      await page.setViewportSize({ width: 1600, height: 900 });
      await page.goto(`${WEB_SEM_API}${path}`);
      const button = page.getByRole("button", { name: "Tentar de novo" });
      await expect(button).toHaveCSS("height", "48px");
      await expect(button).toHaveCSS("background-color", brand);
      await expect(page.getByText(/^A API não respondeu/)).toHaveCSS("color", muted);
      const title = page.getByRole("heading", { level: 1 });
      await expect(title).toHaveCSS("font-size", "28px");
      await expect(title).toHaveCSS("hyphens", "auto");
      // A mesma largura da tela que falhou.
      for (const role of ["main", "contentinfo"] as const)
        expect((await page.getByRole(role).boundingBox())!.width).toBe(896);

      await page.setViewportSize({ width: 320, height: 740 });
      await page.addStyleTag({ content: "html { font-size: 200% }" });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path,
      ).toBeLessThanOrEqual(320);
    }
  });
}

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
    body: url === "/links" ? onlyPage() : { id: 1, email: "ana@exemplo.com" },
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
