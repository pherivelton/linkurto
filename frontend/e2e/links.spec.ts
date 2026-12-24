import { createServer } from "node:http";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { API, API_FORA_DO_AR, WEB_SEM_API } from "../playwright.config";

async function createLink(request: APIRequestContext, url: string) {
  const response = await request.post(`${API}/links`, { data: { url } });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: number; code: string };
}

test.beforeEach(async ({ request }) => {
  const links = await (await request.get(`${API}/links`)).json();
  for (const { id } of links) await request.delete(`${API}/links/${id}`);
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

  await expect(page.getByText("Você ainda não tem links.")).toBeVisible();
});

test("lista os links do mais novo para o mais antigo", async ({
  page,
  request,
}) => {
  const first = await createLink(request, "https://nestjs.com/");
  const second = await createLink(request, "https://nextjs.org/docs");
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
  request,
}) => {
  await createLink(request, `https://exemplo.com/${"a".repeat(1500)}`);
  await page.setViewportSize({ width: 360, height: 740 });

  await page.goto("/");

  await expect(page.getByRole("listitem")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("com a API fora do ar, avisa e permite tentar de novo", async ({
  page,
}) => {
  await page.goto(WEB_SEM_API);
  await expect(
    page.getByRole("heading", { name: "Não foi possível carregar seus links" }),
  ).toBeVisible();

  // A API "volta ao ar", sem nenhum link.
  const api = createServer((_, response) => {
    response.setHeader("Content-Type", "application/json").end("[]");
  });
  await new Promise<void>((resolve) =>
    api.listen(Number(new URL(API_FORA_DO_AR).port), "127.0.0.1", resolve),
  );
  try {
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.getByText("Você ainda não tem links.")).toBeVisible();
  } finally {
    api.closeAllConnections();
    api.close();
  }
});
