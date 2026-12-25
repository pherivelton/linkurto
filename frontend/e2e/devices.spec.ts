import { expect, test, type Page } from "@playwright/test";
import { API, WEB_SEM_API } from "../playwright.config";
import { createLink, fakeApi, signIn } from "./api";

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

/** O valor de um dado do aparelho, pelo nome que aparece na tela. */
const detail = (page: Page, name: string) =>
  page
    .getByRole("listitem")
    .getByRole("term")
    .filter({ hasText: name })
    .locator("+ dd");

const DEVICE = {
  id: 1,
  ip: "203.0.113.7",
  deviceType: "mobile",
  deviceModel: "Samsung SM-S918B",
  os: "Android 14",
  browser: "Chrome 138",
  city: "Recife",
  state: "Pernambuco",
  latitude: -8.0539,
  longitude: -34.9,
  clicks: 1234,
  firstSeenAt: "2026-12-01T12:00:00Z",
  lastSeenAt: "2026-12-24T15:30:00Z",
};

const reply = (overrides: object) => () => ({
  body: {
    code: "abc",
    url: "https://nestjs.com/",
    total: 0,
    deviceCount: 0,
    devices: [],
    ...overrides,
  },
});

test("das estatísticas, abre os aparelhos, e o mesmo navegador é um só", async ({
  page,
  baseURL,
}) => {
  const { id, code } = await createLink(page, `${baseURL}/privacidade`);
  await page.goto(`${API}/${code}`);
  await expect(page).toHaveURL("/privacidade");
  await page.goto(`${API}/${code}`);
  await page.goto(`/links/${id}`);

  await page.getByRole("link", { name: "Ver aparelhos" }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Aparelhos" }),
  ).toBeFocused();
  await expect(page).toHaveTitle("Aparelhos · linkurto");
  const main = page.getByRole("main");
  await expect(main).toContainText(`${API}/${code}`);
  await expect(main).toContainText("1 aparelho nos últimos 30 dias");
  await expect(
    main.getByRole("heading", { level: 2, name: /^Computador · Chrome \d+$/ }),
  ).toBeVisible();
  await expect(detail(page, "Cliques")).toHaveText("2");
  await expect(detail(page, "IP")).toHaveText(/^(127\.0\.0\.1|::1)$/);
  await expect(detail(page, "Sistema")).toHaveText("Windows 10 ou 11");
  await expect(detail(page, "Navegador")).toHaveText(/^Chrome \d+$/);
  await expect(detail(page, "Cidade")).toHaveText("Desconhecido");
  await expect(detail(page, "Localização")).toHaveText("Desconhecido");

  await page.getByRole("link", { name: "Voltar para as estatísticas" }).click();
  await expect(page).toHaveURL(`/links/${id}`);
});

test("sem cliques, mostra uma mensagem", async ({ page }) => {
  const { id } = await createLink(page, "https://nestjs.com/");

  await page.goto(`/links/${id}/aparelhos`);

  await expect(
    page.getByText("Nenhum aparelho abriu este link ainda."),
  ).toBeVisible();
});

test("o link de outra pessoa não mostra nada", async ({ page }) => {
  const { id, code } = await createLink(page, "https://segredo.exemplo.com/");
  await page.request.get(`${API}/${code}`, { maxRedirects: 0 });
  await page.context().clearCookies();
  await signIn(page);

  await page.goto(`/links/${id}/aparelhos`);

  await expect(
    page.getByRole("heading", { name: "Link não encontrado" }),
  ).toBeVisible();
  expect(await page.content()).not.toContain("segredo.exemplo.com");
});

test("sem login, a página de aparelhos nem chega ao navegador", async ({
  request,
}) => {
  const response = await request.get("/links/5/aparelhos", { maxRedirects: 0 });

  expect(response.status()).toBe(307);
  expect(response.headers().location).toMatch(/\/entrar$/);
});

test("mostra todos os dados, só como texto, e cabe em 320 px", { tag: "@sem-api" }, async ({
  page,
}) => {
  const attack = '<img src=x onerror="document.title=1">';
  const calls: string[] = [];
  const fake = await fakeApi(({ url = "" }) => {
    calls.push(url);
    return reply({
      total: 1300,
      deviceCount: 1234,
      devices: [
        DEVICE,
        {
          ...DEVICE,
          id: 2,
          ip: "2001:db8:1111:2222:3333:4444:5555:6666",
          deviceType: null,
          deviceModel: null,
          os: attack,
          browser: "W".repeat(50),
          city: "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch",
        },
        { ...DEVICE, id: 3, deviceType: null, deviceModel: null, browser: null },
      ],
    })();
  });
  try {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(`${WEB_SEM_API}/links/5/aparelhos`);

    const main = page.getByRole("main");
    await expect(main).toContainText("1.234 aparelhos nos últimos 30 dias");
    await expect(main).toContainText("Aqui estão os 3 vistos por último.");
    await expect(main).toContainText("estimados pelo IP");
    await expect(
      page.getByRole("link", { name: "IP Geolocation by DB-IP" }),
    ).toHaveAttribute("href", "https://db-ip.com");
    await expect(main.getByRole("heading", { level: 2 })).toHaveText([
      "Celular · Samsung SM-S918B",
      "W".repeat(50),
      "Dispositivo desconhecido",
    ]);
    const [first, second] = await page.getByRole("listitem").all();
    for (const text of [
      "203.0.113.7",
      "Android 14",
      "Chrome 138",
      "Recife",
      "Pernambuco",
      "8,05° S, 34,90° O",
      "1.234",
    ]) {
      await expect(first.getByText(text, { exact: true })).toBeVisible();
    }
    await expect(
      first.locator('time[datetime="2026-12-01T12:00:00Z"]'),
    ).toBeVisible();
    await expect(
      first.locator('time[datetime="2026-12-24T15:30:00Z"]'),
    ).toBeVisible();
    await expect(second).toContainText(attack);
    await expect(main.locator("img")).toHaveCount(0);
    expect(calls).toEqual(["/links/5/devices"]);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  } finally {
    fake.close();
  }
});

test("explica os cliques sem aparelho", { tag: "@sem-api" }, async ({ page }) => {
  const fake = await fakeApi(reply({ total: 3 }));
  try {
    await page.goto(`${WEB_SEM_API}/links/5/aparelhos`);

    await expect(
      page.getByText("Os cliques deste link são de antes deste registro"),
    ).toBeVisible();
  } finally {
    fake.close();
  }
});

test("com a API fora do ar, avisa e permite tentar de novo", { tag: "@sem-api" }, async ({
  page,
}) => {
  await page.goto(`${WEB_SEM_API}/links/5/aparelhos`);
  await expect(
    page.getByRole("heading", {
      name: "Não foi possível carregar os aparelhos",
    }),
  ).toBeVisible();

  const fake = await fakeApi(reply({}));
  try {
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Aparelhos" }),
    ).toBeFocused();
  } finally {
    fake.close();
  }
});
