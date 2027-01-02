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

for (const path of ["/privacidade", "/denunciar"]) {
  for (const [colorScheme, text, brand] of [
    ["light", "rgb(20, 38, 30)", "rgb(10, 107, 74)"],
    ["dark", "rgb(230, 241, 236)", "rgb(116, 211, 169)"],
  ] as const) {
    test(`${path} usa o sistema visual, no tema ${colorScheme}`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);

      const title = page.getByRole("heading", { level: 1 });
      await expect(title).toHaveCSS("font-size", "28px");
      await expect(title).toHaveCSS("font-weight", "700");
      await expect(title).toHaveCSS("color", text);
      for (const section of await page.getByRole("heading", { level: 2 }).all()) {
        await expect(section).toHaveCSS("font-size", "20px");
        await expect(section).toHaveCSS("font-weight", "700");
      }
      for (const link of await page.getByRole("main").getByRole("link").all())
        await expect(link).toHaveCSS("color", brand);
    });
  }
}

for (const [width, style] of [
  [320, ""],
  [320, "html { font-size: 200% }"],
  [960, "html { font-size: 200% }"],
] as const) {
  test(`os textos cabem em ${width} px${style && ", com a letra em 200%"}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    for (const path of ["/privacidade", "/denunciar", "/nao-existe"]) {
      await page.goto(path);
      if (style) await page.addStyleTag({ content: style });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path,
      ).toBeLessThanOrEqual(width);
    }
  });
}
