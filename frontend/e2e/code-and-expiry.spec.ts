import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { API } from "../playwright.config";
import { api, createExpiredLink, createLink, onlyPage, signIn } from "./api";

// Longe do fuso do servidor, para provar que vale o da pessoa.
test.use({ timezoneId: "Asia/Tokyo" });
test.beforeEach(async ({ page }) => {
  await signIn(page);
  await page.goto("/");
});

/** O banco não é apagado entre os testes, então cada um usa um código novo. */
const newCode = () => `promo-${randomUUID().slice(0, 8)}`;

const fields = (page: Page) => ({
  url: page.getByLabel("URL para encurtar"),
  code: page.getByLabel("Código"),
  expiresAt: page.getByLabel("Validade"),
  submit: page.getByRole("button", { name: "Encurtar" }),
  alert: page.locator("form").getByRole("alert"),
});

test("cria com o código escolhido, em minúsculas, e limpa o formulário", async ({
  page,
}) => {
  const { url, code, expiresAt, submit } = fields(page);
  const chosen = newCode();

  await url.fill("https://nestjs.com/");
  await code.fill(chosen.toUpperCase());
  await submit.click();

  await expect(code).toHaveAccessibleDescription(
    /Maiúsculas viram minúsculas\./,
  );
  await expect(page.locator("form").getByRole("status")).toHaveText(
    `Link criado: ${API}/${chosen}`,
  );
  await expect(url).toHaveValue("");
  await expect(code).toHaveValue("");
  await expect(expiresAt).toHaveValue("");
});

test("avisa que o código está em uso sem apagar o que foi preenchido", async ({
  page,
}) => {
  const { url, code, expiresAt, submit, alert } = fields(page);
  const taken = newCode();
  await api(page, "/links", {
    method: "POST",
    body: JSON.stringify({ url: "https://nestjs.com/", code: taken }),
  });

  await url.fill("https://nextjs.org/");
  await code.fill(taken);
  await expiresAt.fill("2999-12-31T22:00");
  await submit.click();

  await expect(code).toHaveAccessibleDescription(
    /Código: já está em uso ou já foi usado\./,
  );
  await expect(code).toHaveAttribute("aria-invalid", "true");
  await expect(url).not.toHaveAttribute("aria-invalid");
  await expect(expiresAt).not.toHaveAttribute("aria-invalid");
  await expect(url).toHaveValue("https://nextjs.org/");
  await expect(code).toHaveValue(taken);
  await expect(expiresAt).toHaveValue("2999-12-31T22:00");

  // Trocar só o código resolve.
  await code.fill(newCode());
  await submit.click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(alert).toHaveCount(0);
});

test("depois de 20 códigos próprios em um dia, o aviso fica no campo do código", async ({
  page,
}) => {
  const { url, code, submit, alert } = fields(page);
  await Promise.all(
    Array.from({ length: 20 }, () =>
      createLink(page, "https://nestjs.com/", { code: newCode() }),
    ),
  );
  const chosen = newCode();

  await url.fill("https://nextjs.org/");
  await code.fill(chosen);
  await submit.click();

  await expect(code).toHaveAccessibleDescription(
    /Código: você já criou 20 links com código próprio nas últimas 24 horas\. Sem ele, o link recebe um código sorteado\./,
  );
  await expect(code).toHaveAttribute("aria-invalid", "true");
  await expect(url).not.toHaveAttribute("aria-invalid");
  await expect(url).toHaveValue("https://nextjs.org/");
  await expect(code).toHaveValue(chosen);

  // Sem o código, a API sorteia um.
  await code.fill("");
  await submit.click();
  await expect(page.locator("form").getByRole("status")).toContainText(
    "Link criado",
  );
  await expect(alert).toHaveCount(0);
});

test("a validade vale no horário do computador da pessoa", async ({ page }) => {
  const { url, expiresAt, submit } = fields(page);

  await url.fill("https://nestjs.com/");
  await expiresAt.fill("2999-12-31T22:00");
  await submit.click();

  await expect(page.getByRole("listitem")).toHaveCount(1);
  const { links } = await (await api(page, "/links")).json();
  expect(links[0].expiresAt).toBe("2999-12-31T13:00:00.000Z"); // Tóquio é UTC+9
});

test("uma data pela metade não vira um link sem validade", async ({ page }) => {
  const { url, expiresAt, submit } = fields(page);

  await url.fill("https://nestjs.com/");
  await expiresAt.focus();
  await page.keyboard.type("1212"); // só o dia e o mês
  await submit.click();

  // O navegador avisa no próprio campo e não envia.
  await expect(expiresAt).toBeFocused();
  expect(await (await api(page, "/links")).json()).toEqual(onlyPage());
});

test("cada erro aponta para o próprio campo", async ({ page }) => {
  const { url, code, expiresAt, submit, alert } = fields(page);

  await url.fill("https://nestjs.com/");
  await code.fill("-promo-");
  await expiresAt.fill("2020-01-01T00:00");
  await submit.click();

  await expect(alert).toHaveText(
    /^Código: deve ter de 3 a 30 .+\. Validade: deve ser uma data no futuro\.$/,
  );
  await expect(url).not.toHaveAttribute("aria-invalid");
  await expect(code).toHaveAttribute("aria-invalid", "true");
  await expect(expiresAt).toHaveAttribute("aria-invalid", "true");
});

test("a lista mostra a validade no horário da pessoa", async ({ page }) => {
  await createLink(page, "https://nestjs.com/", {
    expiresAt: "2999-12-31T20:00:00-03:00",
  });
  await createLink(page, "https://nextjs.org/");
  // O servidor escreve um horário e o navegador, outro: não pode dar conflito.
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.reload();

  const items = page.getByRole("listitem");
  await expect(items.nth(1)).toContainText("Vale até 01/01/3000, 08:00");
  await expect(items.nth(0)).toContainText("https://nextjs.org/");
  await expect(items.nth(0)).not.toContainText("Vale até");
  await expect(page.getByText("Expirado em")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("o link expirado continua na lista, com o aviso, e abre a página de expirado", async ({
  page,
}) => {
  const { code } = await createExpiredLink(page);

  await page.reload();

  const item = page.getByRole("listitem");
  await expect(item).toContainText(/Expirado em \d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}/);
  await expect(item).not.toContainText("Vale até");
  await expect(item).toContainText("0 cliques");
  const [opened] = await Promise.all([
    page.waitForEvent("popup"),
    item.getByRole("link", { name: `${API}/${code}`, exact: true }).click(),
  ]);
  await expect(
    opened.getByRole("heading", { name: "Este link expirou" }),
  ).toBeVisible();
  await expect(item.getByRole("button", { name: /^Excluir/ })).toBeVisible();
});
