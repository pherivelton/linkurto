import { expect, test, type Page } from "@playwright/test";
import { API, WEB_SEM_API } from "../playwright.config";
import { api, createLink, fakeApi, signIn } from "./api";

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

const visit = (page: Page, code: string, referer?: string) =>
  page.request.get(`${API}/${code}`, {
    maxRedirects: 0,
    headers: referer ? { Referer: referer } : {},
  });

const period = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Período" }).getByRole("link", { name });

/** O dia de hoje em São Paulo, como aparece na tela. */
const today = () =>
  new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

test("da lista, abre os cliques por dia e as origens do link", async ({
  page,
}) => {
  const { code } = await createLink(page, "https://nestjs.com/docs");
  await visit(page, code, "https://github.com/nestjs?email=ana@x.com");
  await visit(page, code, "https://github.com/outra");
  await visit(page, code);
  await page.goto("/");

  await page
    .getByRole("link", { name: `Estatísticas de ${API}/${code}` })
    .click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Estatísticas" }),
  ).toBeFocused();
  await expect(page).toHaveTitle("Estatísticas · linkurto");
  const main = page.getByRole("main");
  await expect(main).toContainText(`${API}/${code}`);
  await expect(main).toContainText("https://nestjs.com/docs");
  await expect(main.getByRole("status")).toHaveText(
    "3 cliques nos últimos 30 dias",
  );
  await expect(period(page, "30 dias")).toHaveAttribute("aria-current", "true");
  await expect(page.getByTitle(`${today()}: 3 cliques`)).toBeVisible();
  await expect(main).not.toContainText("só no total");

  // Com 3 cliques o eixo vai até 4, e a barra ocupa três quartos da altura.
  const column = page.getByTitle(`${today()}: 3 cliques`);
  const full = (await column.boundingBox())!.height;
  const bar = (await column.locator("div").boundingBox())!.height;
  expect(bar / full).toBeCloseTo(0.75, 1);
  await expect(page.getByRole("figure")).toContainText("420");

  const referrers = page.getByRole("table", { name: "Origens" });
  await expect(referrers.getByRole("row")).toHaveText([
    "OrigemCliques",
    "github.com2",
    "Direto ou desconhecido1",
  ]);

  await page.getByRole("link", { name: "Voltar para seus links" }).click();
  await expect(page).toHaveURL("/");
});

test("os números do gráfico também estão em uma tabela, pelo teclado", async ({
  page,
}) => {
  const { id, code } = await createLink(page, "https://nestjs.com/");
  await visit(page, code);
  await page.goto(`/links/${id}?days=7`);
  const table = page.getByRole("table", { name: "Cliques por dia" });
  await expect(page.getByText("Ver os números em uma tabela")).toBeVisible();
  await expect(table).toBeHidden();

  await page.getByText("Ver os números em uma tabela").focus();
  await page.keyboard.press("Enter");

  await expect(table.getByRole("row")).toHaveCount(8); // com o cabeçalho
  await expect(table.getByRole("rowheader", { name: today() })).toBeVisible();
  await expect(table.getByRole("row").nth(1)).toHaveText(`${today()}1`);
  await expect(table.getByRole("row").nth(2)).toHaveText(/\/\d{4}0$/);
});

test("troca o período sem perder o foco", async ({ page }) => {
  const { id, code } = await createLink(page, "https://nestjs.com/");
  await visit(page, code);
  await page.goto(`/links/${id}`);

  await period(page, "7 dias").press("Enter");

  await expect(page).toHaveURL(`/links/${id}?days=7`);
  await expect(page.getByRole("main").getByRole("status")).toHaveText(
    "1 clique nos últimos 7 dias",
  );
  await expect(period(page, "7 dias")).toHaveAttribute("aria-current", "true");
  await expect(period(page, "30 dias")).not.toHaveAttribute("aria-current");
  await expect(period(page, "7 dias")).toBeFocused();
});

test("um período inventado no endereço vira o de 30 dias", async ({ page }) => {
  const { id } = await createLink(page, "https://nestjs.com/");

  await page.goto(`/links/${id}?days=7%26x=1`);

  await expect(period(page, "30 dias")).toHaveAttribute("aria-current", "true");
});

test("sem cliques no período, mostra uma mensagem e não um gráfico", async ({
  page,
}) => {
  const { id } = await createLink(page, "https://nestjs.com/");

  await page.goto(`/links/${id}`);

  await expect(page.getByText("Nenhum clique neste período.")).toBeVisible();
  await expect(page.getByRole("figure")).toHaveCount(0);
  await expect(page.getByRole("table")).toHaveCount(0);
});

for (const [width, style] of [
  [320, ""],
  [320, "html { font-size: 200% }"],
  [960, "html { font-size: 200% }"],
] as const) {
  test(`30 dias e uma origem longa cabem em ${width} px${style && ", com o texto em 200%"}`, async ({
    page,
  }) => {
    const { id, code } = await createLink(
      page,
      `https://exemplo.com/${"a".repeat(500)}`,
    );
    await visit(page, code, `https://${"sub.".repeat(55)}exemplo.com/`);
    await page.setViewportSize({ width, height: 740 });

    await page.goto(`/links/${id}?days=30`);

    await expect(page.getByRole("figure")).toBeVisible();
    if (style) await page.addStyleTag({ content: style });
    await page.getByText("Ver os números em uma tabela").click();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

for (const [colorScheme, brand] of [
  ["light", "rgb(10, 107, 74)"],
  ["dark", "rgb(116, 211, 169)"],
] as const) {
  test(`o gráfico e os botões usam as cores do sistema visual, no tema ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    const { id, code } = await createLink(page, "https://nestjs.com/");
    await visit(page, code);
    await page.goto(`/links/${id}`);

    const bar = page.getByTitle(`${today()}: 1 clique`).locator("div");
    await expect(bar).toHaveCSS("background-color", brand);
    await expect(period(page, "30 dias")).toHaveCSS("background-color", brand);
    for (const link of [
      period(page, "7 dias"),
      page.getByRole("link", { name: "Ver aparelhos" }),
    ])
      await expect(link).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    for (const link of [
      period(page, "7 dias"),
      period(page, "30 dias"),
      page.getByRole("link", { name: "Ver aparelhos" }),
    ])
      await expect(link).toHaveCSS("height", "36px");
  });
}

test("no alto contraste, o gráfico e o período escolhido continuam visíveis", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active", colorScheme: "light" });
  const { id, code } = await createLink(page, "https://nestjs.com/");
  await visit(page, code);
  await page.goto(`/links/${id}`);

  const bar = page.getByTitle(`${today()}: 1 clique`).locator("div");
  await expect(bar).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(period(page, "30 dias")).toHaveCSS("text-decoration-line", "underline");
  await expect(period(page, "7 dias")).toHaveCSS("text-decoration-line", "none");
  await expect(period(page, "7 dias")).toHaveCSS("border-width", "1px");
});

test("um link excluído em outra aba avisa o leitor de tela", async ({
  page,
}) => {
  const { id } = await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await api(page, `/links/${id}`, { method: "DELETE" });

  await page.getByRole("link", { name: /^Estatísticas/ }).click();

  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Link não encontrado",
  );
});

test("o link de outra pessoa não mostra nada", async ({ page }) => {
  const { id } = await createLink(page, "https://segredo.exemplo.com/");
  await page.context().clearCookies();
  await signIn(page);

  await page.goto(`/links/${id}`);

  const title = page.getByRole("heading", { name: "Link não encontrado" });
  await expect(title).toBeVisible();
  await expect(title).toHaveCSS("font-size", "28px");
  await expect(title).toHaveCSS("hyphens", "auto");
  await expect(page.getByText(/^Ele pode ter sido excluído/)).toHaveCSS(
    "color",
    "rgb(75, 97, 88)",
  );
  expect(await page.content()).not.toContain("segredo.exemplo.com");
});

for (const path of ["abc", "99999999999", "1e1", "..%2Fauth%2Fme", "1%2F..%2F.."]) {
  test(`um endereço inventado mostra que o link não existe: ${path}`, async ({ page }) => {
    await page.goto(`/links/${path}`);

    await expect(
      page.getByRole("heading", { name: "Link não encontrado" }),
    ).toBeVisible();
  });
}

test("sem login, a página de estatísticas nem chega ao navegador", async ({
  page,
  request,
}) => {
  const { id } = await createLink(page, "https://nestjs.com/");

  const response = await request.get(`/links/${id}`, { maxRedirects: 0 });

  expect(response.status()).toBe(307);
  expect(response.headers().location).toMatch(/\/entrar$/);
  expect(await response.text()).not.toContain("Estatísticas");
});

test("com a sessão encerrada, leva para a página de entrar", async ({
  page,
}) => {
  const { id } = await createLink(page, "https://nestjs.com/");
  await api(page, "/auth/sign-out", { method: "POST" });

  await page.goto(`/links/${id}`);

  await expect(page).toHaveURL("/entrar");
});

test("avisa dos cliques sem histórico, e mostra a origem só como texto", { tag: "@sem-api" }, async ({
  page,
}) => {
  const attack = '<img src=x onerror="document.title=1">';
  const calls: string[] = [];
  const fake = await fakeApi(({ url = "" }) => {
    calls.push(url);
    return {
      body: {
        code: "abc",
        url: "https://nestjs.com/",
        total: 1234,
        withoutHistory: 1200,
        days: [
          { date: "2026-12-23", clicks: 34 },
          { date: "2026-12-24", clicks: 0 },
        ],
        referrers: [{ referrer: attack, clicks: 34 }],
      },
    };
  });
  try {
    await page.goto(`${WEB_SEM_API}/links/5?days=7`);

    const main = page.getByRole("main");
    await expect(main).toContainText("1.234 cliques no total");
    await expect(main).toContainText(
      "1.200 cliques contam só no total: a data e a origem ficam guardadas por 30 dias, de até 10.000 cliques a cada 24 horas, ou 50.000 somando todos os seus links.",
    );
    await expect(page.getByRole("rowheader", { name: attack })).toBeVisible();
    await expect(main.locator("img")).toHaveCount(0);
    expect(calls).toEqual(["/links/5/stats?days=7"]);

    // Um id forjado não pode levar a chamada para outra rota da API.
    await page.goto(`${WEB_SEM_API}/links/5%2F..%2F..%2Fauth%2Fme%3F`);
    await expect(
      page.getByRole("heading", { name: "Link não encontrado" }),
    ).toBeVisible();
    expect(calls).toHaveLength(1);
  } finally {
    fake.close();
  }
});

test("com muitos cliques e o texto em 200%, as datas do gráfico não se juntam", { tag: "@sem-api" }, async ({
  page,
}) => {
  const fake = await fakeApi(() => ({
    body: {
      code: "abc",
      url: "https://nestjs.com/",
      total: 9000,
      withoutHistory: 0,
      days: [
        { date: "2026-12-23", clicks: 9000 },
        { date: "2026-12-24", clicks: 0 },
      ],
      referrers: [{ referrer: null, clicks: 9000 }],
    },
  }));
  try {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(`${WEB_SEM_API}/links/5`);
    await expect(page.getByRole("figure")).toContainText("10.000");
    await page.addStyleTag({ content: "html { font-size: 200% }" });

    const first = (await page.getByText("23/12", { exact: true }).boundingBox())!;
    const last = (await page.getByText("24/12", { exact: true }).boundingBox())!;
    const sameLine = last.y < first.y + first.height;
    expect(sameLine && last.x < first.x + first.width + 8).toBe(false);
    expect(last.x + last.width).toBeLessThanOrEqual(300);
  } finally {
    fake.close();
  }
});

test("com a API fora do ar, avisa e permite tentar de novo", { tag: "@sem-api" }, async ({
  page,
}) => {
  await page.goto(`${WEB_SEM_API}/links/5`);
  await expect(
    page.getByRole("heading", {
      name: "Não foi possível carregar as estatísticas",
    }),
  ).toBeVisible();

  const fake = await fakeApi(() => ({
    body: {
      code: "abc",
      url: "https://nestjs.com/",
      total: 0,
      withoutHistory: 0,
      days: [{ date: "2026-12-24", clicks: 0 }],
      referrers: [],
    },
  }));
  try {
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.getByText("Nenhum clique neste período.")).toBeVisible();
    // O botão sumiu; sem isto, o foco voltaria para o começo da página.
    await expect(
      page.getByRole("heading", { level: 1, name: "Estatísticas" }),
    ).toBeFocused();
  } finally {
    fake.close();
  }
});
