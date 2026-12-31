import { expect, test } from "@playwright/test";
import { signIn } from "./api";

test("abre sem login, a partir da página de entrar", async ({ page }) => {
  await page.goto("/entrar");

  await page.getByRole("link", { name: "Privacidade" }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Privacidade" }),
  ).toBeFocused();
  await expect(page).toHaveTitle("Privacidade · linkurto");
  const main = page.getByRole("main");
  await expect(main).toContainText("endereço IP");
  await expect(main).toContainText("em até 31 dias");
  await expect(main).toContainText("Se ninguém confirmar o e-mail");
  await expect(main).toContainText(
    "Um link desativado por abuso continua guardado, sem ligação com a conta",
  );
  await expect(main).toContainText(
    "De cada link excluído fica guardada uma marca do código",
  );
  await expect(main).toContainText(
    "A marca do código de um link excluído não tem prazo",
  );
  await expect(main).toContainText(
    "também continua por até 24 horas depois de excluir a conta",
  );
  await expect(main).toContainText(
    "cria uma conta ou pede para recuperar a senha, o seu IP também fica em uma contagem por até 24 horas, mesmo se o link ou a conta deixar de existir antes",
  );
  await expect(main).toContainText(
    "Quando uma senha ou a confirmação do e-mail é recusada, ele guarda também o endereço IP de quem tentou",
  );
  await expect(main).toContainText(
    "O registro do que cada conta faz dura até 30 dias, mesmo se a conta for excluída antes",
  );
  await expect(main.getByRole("link", { name: "Minha conta" })).toHaveAttribute(
    "href",
    "/conta",
  );
  // O e-mail vem de PRIVACY_EMAIL e muda de um ambiente para outro.
  const email = main.getByRole("link", { name: /^\S+@\S+$/ });
  await expect(email).toHaveAttribute(
    "href",
    `mailto:${await email.textContent()}`,
  );
});

test("com login, continua aberta e com o link em todas as páginas", async ({
  page,
}) => {
  await signIn(page);

  for (const path of ["/", "/links/abc", "/links/abc/aparelhos", "/privacidade"]) {
    await page.goto(path);
    for (const name of ["Privacidade", "Denunciar um link"]) {
      await expect(
        page.getByRole("contentinfo").getByRole("link", { name }),
      ).toBeVisible();
    }
  }
  await expect(page).toHaveURL("/privacidade");
});
