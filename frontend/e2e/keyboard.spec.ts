import { randomUUID } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { API } from "../playwright.config";
import { createLink, emptyList, signIn } from "./api";

test.use({ viewport: { width: 360, height: 740 } });
test.beforeEach(async ({ page }) => {
  await signIn(page);
});

async function expectOutline(page: Page) {
  // No botão do calendário, o foco fica dentro do campo.
  const focused = page.locator(":focus, input:focus-within");
  await expect(focused).toHaveCSS("outline", "3px solid rgb(10, 107, 74)");
  await expect(focused).toHaveCSS("outline-offset", "2px");
}

/** Passa por tudo até chegar ao último, e confere o contorno de cada um. */
async function tabTo(page: Page, last: Locator) {
  for (let presses = 0; presses < 20; presses++) {
    await page.keyboard.press("Tab");
    await expectOutline(page);
    if (await last.evaluate((element) => element === document.activeElement))
      return;
  }
  throw new Error("O Tab não chegou ao último elemento.");
}

test("cria, copia, edita e exclui só com o teclado, em 360 px", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Sair" })).toBeVisible();
  await page.keyboard.press("Tab"); // Minha conta
  await page.keyboard.press("Tab"); // Sair
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("URL para encurtar")).toBeFocused();
  await page.keyboard.type("https://nestjs.com/");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Código")).toBeFocused();
  const code = `teclado-${randomUUID().slice(0, 8)}`;
  await page.keyboard.type(code);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Validade")).toBeFocused();
  // Cada parte preenchida já passa para a próxima. O navegador decide a ordem de
  // dia e mês e se há AM/PM, então o texto serve para qualquer formato.
  await page.keyboard.type("121229991030a");
  await expect(page.getByLabel("Validade")).toHaveValue("2999-12-12T10:30");
  await page.keyboard.press("Tab"); // o botão que abre o calendário
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Encurtar" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listitem")).toContainText(`/${code}`);

  await page.keyboard.press("Tab"); // o link curto
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /^Copiar/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Copiado", { exact: true })).toBeVisible();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /^Estatísticas/ })).toBeFocused();
  await page.keyboard.press("Tab");
  const edit = page.getByRole("button", { name: /^Editar/ });
  await expect(edit).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("URL de destino")).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.type("docs");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listitem")).toContainText(
    "https://nestjs.com/docs",
  );
  await expect(edit).toBeFocused();

  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: /^Excluir/ })).toBeFocused();

  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Link excluído/)).toBeFocused();
  await expect(emptyList(page)).toBeVisible();
});

const SCREENS = {
  "/entrar": [
    ["textbox", "E-mail"],
    ["textbox", "Senha"],
    ["button", "Entrar"],
    ["link", "Esqueci a senha"],
    ["link", "Criar conta"],
  ],
  "/criar-conta": [
    ["textbox", "E-mail"],
    ["textbox", "Senha"],
    ["checkbox", "Mostrar senha"],
    ["textbox", "Repetir senha"],
    ["button", "Criar conta"],
    ["link", "Entrar"],
  ],
  "/confirmar-email#codigo": [
    ["textbox", "E-mail"],
    ["textbox", "Senha"],
    ["button", "Confirmar e entrar"],
    ["link", "crie a conta de novo"],
    ["link", "crie outra senha"],
    ["link", "entrar"],
  ],
  "/esqueci-a-senha": [
    ["link", "Voltar para entrar"],
    ["textbox", "E-mail"],
    ["button", "Enviar link"],
  ],
  "/nova-senha#codigo": [
    ["textbox", "Senha"],
    ["checkbox", "Mostrar senha"],
    ["textbox", "Repetir senha"],
    ["button", "Salvar senha"],
  ],
} as const;

for (const [path, elements] of Object.entries(SCREENS)) {
  for (const width of [360, 1280]) {
    test(`em ${path}, o Tab segue o formulário e mostra o contorno, em ${width} px`, async ({
      page,
    }) => {
      await page.context().clearCookies();
      await page.setViewportSize({ width, height: 740 });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // No cadastro, o botão só recebe o foco depois que a página carrega.
      await expect(page.locator("main form button")).not.toHaveAttribute(
        "disabled",
      );

      for (const [role, name] of [
        ...elements,
        ["link", "Denunciar um link"],
        ["link", "Privacidade"],
      ] as const) {
        await page.keyboard.press("Tab");
        const element = page.getByRole(role, { name, exact: true });
        await expect(element).toBeFocused();
        await expect(element).toHaveCSS("outline", "3px solid rgb(10, 107, 74)");
        await expect(element).toHaveCSS("outline-offset", "2px");
      }
    });
  }
}

test("o título de /entrar recebe o foco sem contorno", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/criar-conta");
  await page.getByRole("link", { name: "Entrar" }).press("Enter");

  const heading = page.getByRole("heading", { name: "Entrar no linkurto" });
  await expect(heading).toBeFocused();
  await expect(heading).toHaveCSS("outline-style", "none");
});

test("na página inicial e nas janelas, o Tab mostra o contorno", async ({
  page,
}) => {
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  await expect(page.getByRole("button", { name: /^Excluir/ })).toBeVisible();

  await tabTo(page, page.getByRole("button", { name: /^Editar/ }));
  await page.keyboard.press("Enter");
  await expectOutline(page);
  await tabTo(page, page.getByRole("button", { name: "Salvar" }));
  await page.keyboard.press("Escape");

  await tabTo(page, page.getByRole("button", { name: /^Excluir/ }));
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await expectOutline(page);
  await tabTo(page, dialog.getByRole("button", { name: "Excluir" }));
  await page.keyboard.press("Enter");
  // O aviso também recebe o foco.
  await expect(page.getByText(/^Link excluído/)).toBeFocused();
  await expectOutline(page);
});

test("nas estatísticas e nos aparelhos, o Tab mostra o contorno", async ({
  page,
}) => {
  const { id, code } = await createLink(page, "https://nestjs.com/");
  await page.request.get(`${API}/${code}`, { maxRedirects: 0 });
  const last = page.getByRole("link", { name: "Privacidade" });

  await page.goto(`/links/${id}`);
  await expect(page.getByRole("figure")).toBeVisible();
  await tabTo(page, page.getByText("Ver os números em uma tabela"));
  await tabTo(page, last);

  await page.goto(`/links/${id}/aparelhos`);
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await tabTo(page, page.getByRole("link", { name: /DB-IP/ }));
  await tabTo(page, last);
});

test("em /conta e na janela de excluir, o Tab segue a tela e mostra o contorno", async ({
  page,
}) => {
  await page.goto("/conta");
  // O botão só recebe o foco depois que a página carrega.
  await expect(
    page.getByRole("button", { name: "Trocar senha" }),
  ).not.toHaveAttribute("disabled");
  const expectOrder = async (
    elements: (readonly ["link" | "textbox" | "checkbox" | "button", string])[],
  ) => {
    for (const [role, name] of elements) {
      await page.keyboard.press("Tab");
      await expect(page.getByRole(role, { name, exact: true })).toBeFocused();
      await expectOutline(page);
    }
  };

  await expectOrder([
    ["link", "Voltar para seus links"],
    ["textbox", "Senha atual"],
    ["textbox", "Senha nova"],
    ["checkbox", "Mostrar senha nova"],
    ["textbox", "Repetir senha nova"],
    ["button", "Trocar senha"],
    ["button", "Excluir minha conta"],
  ]);
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Senha", exact: true }),
  ).toBeFocused();
  await expectOutline(page);
  await expectOrder([
    ["button", "Cancelar"],
    ["button", "Excluir conta"],
  ]);
  await page.keyboard.press("Escape");
  await expectOrder([
    ["link", "Denunciar um link"],
    ["link", "Privacidade"],
  ]);
});

test("nas telas de texto e na de página não encontrada, o Tab mostra o contorno", async ({
  page,
}) => {
  for (const path of ["/privacidade", "/denunciar", "/nao-existe"]) {
    await page.goto(path);
    await tabTo(
      page,
      page.getByRole("contentinfo").getByRole("link", { name: "Privacidade" }),
    );
  }
});

test("o título da lista recebe o foco sem contorno", async ({ page }) => {
  await page.goto("/?after=1");
  await page.getByRole("link", { name: "Ver os mais novos" }).press("Enter");

  const heading = page.getByRole("heading", { name: "Seus links" });
  await expect(heading).toBeFocused();
  await expect(heading).toHaveCSS("outline-style", "none");
});
