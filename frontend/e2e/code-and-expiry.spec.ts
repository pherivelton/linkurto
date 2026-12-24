import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { API } from "../playwright.config";
import { api, signIn } from "./api";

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

  await expect(code).toHaveAccessibleDescription(/Código: já está em uso\./);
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

test("a validade vale no horário do computador da pessoa", async ({ page }) => {
  const { url, expiresAt, submit } = fields(page);

  await url.fill("https://nestjs.com/");
  await expiresAt.fill("2999-12-31T22:00");
  await submit.click();

  await expect(page.getByRole("listitem")).toHaveCount(1);
  const [link] = await (await api(page, "/links")).json();
  expect(link.expiresAt).toBe("2999-12-31T13:00:00.000Z"); // Tóquio é UTC+9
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
