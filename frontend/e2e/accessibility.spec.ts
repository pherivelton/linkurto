import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { API, WEB_SEM_API } from "../playwright.config";
import {
  api,
  askForLink,
  createAccount,
  createExpiredLink,
  createLink,
  emptyList,
  fillList,
  linkSentTo,
  moderate,
  newAddress,
  newEmail,
  openFromDevices,
  PASSWORD,
  register,
  signIn,
} from "./api";

/** Regras do WCAG 2.2 A e AA. Só falhas graves reprovam (CONSTRAINTS.md). */
async function expectAccessible(page: Page) {
  // O título some por um instante quando o Next.js atualiza a página.
  await expect(page).toHaveTitle(/linkurto/);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = violations
    .filter(({ impact }) => impact === "critical" || impact === "serious")
    .map(({ id, help, nodes }) => ({
      id,
      help,
      elements: nodes.map(({ html }) => html),
    }));
  expect(serious).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`tema ${colorScheme}`, () => {
    test.use({ colorScheme });

    test("lista vazia", async ({ page }) => {
      await page.goto("/");
      await expect(emptyList(page)).toBeVisible();
      await expectAccessible(page);
    });

    test("lista com links, sucesso e erro ao criar", async ({
      page,
    }) => {
      await createLink(page, "https://nestjs.com/");
      await page.goto("/");
      const field = page.getByLabel("URL para encurtar");

      await field.fill("https://nextjs.org/");
      await field.press("Enter");
      await expect(page.locator("form").getByRole("status")).toContainText("Link criado");
      await expectAccessible(page);

      await field.fill("nestjs");
      await field.press("Enter");
      await expect(page.locator("form").getByRole("alert")).toBeVisible();
      await expectAccessible(page);
    });

    test("validade na lista e erro nos campos opcionais", async ({ page }) => {
      await createExpiredLink(page);
      await createLink(page, "https://nestjs.com/", {
        expiresAt: "2999-12-31T23:59:00Z",
      });
      await page.goto("/");
      await expect(page.getByText("Expirado em")).toBeVisible();
      await expect(page.getByText("Vale até")).toBeVisible();

      await page.getByLabel("URL para encurtar").fill("https://nestjs.com/");
      await page.getByLabel("Código").fill("-");
      await page.getByLabel("Validade").fill("2020-01-01T00:00");
      await page.getByRole("button", { name: "Encurtar" }).click();
      await expect(page.locator("form").getByRole("alert")).toBeVisible();
      await expectAccessible(page);
    });

    test("confirmação e aviso de exclusão", async ({ page }) => {
      await createLink(page, "https://nestjs.com/");
      await page.goto("/");

      await page.getByRole("button", { name: /^Excluir/ }).click();
      const dialog = page.getByRole("alertdialog");
      await expect(dialog).toBeVisible();
      await expectAccessible(page);

      await dialog.getByRole("button", { name: "Excluir" }).click();
      await expect(page.getByText(/^Link excluído/)).toBeVisible();
      await expectAccessible(page);
    });

    test("edição, vazia, com erro e com os avisos", async ({ page }) => {
      const { id } = await createLink(page, "https://nestjs.com/");
      await page.goto("/");
      const open = page.getByRole("button", { name: /^Editar/ });
      const dialog = page.getByRole("dialog", { name: "Editar link" });
      const save = dialog.getByRole("button", { name: "Salvar" });

      await open.click();
      await expect(dialog).toBeVisible();
      await expectAccessible(page);

      await dialog.getByLabel("URL de destino").fill("nestjs");
      await save.click();
      await expect(dialog.getByRole("alert")).toBeVisible();
      await expectAccessible(page);

      await dialog.getByLabel("URL de destino").fill("https://nextjs.org/");
      await save.click();
      await expect(page.getByText(/^Link atualizado/)).toBeVisible();
      await expect(page.getByText(/^URL trocada/)).toBeVisible();
      await expectAccessible(page);

      await api(page, `/links/${id}`, { method: "DELETE" });
      await open.click();
      await dialog.getByLabel("URL de destino").fill("https://nestjs.com/");
      await save.click();
      await expect(page.getByText(/^Este link não existe mais/)).toBeVisible();
      await expectAccessible(page);
    });

    test("no celular, a página inicial e as janelas", async ({ page }) => {
      await createExpiredLink(page);
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto("/");
      await expect(page.getByText("Expirado em")).toBeVisible();
      await expectAccessible(page);

      await page.getByLabel("URL para encurtar").fill("nestjs");
      await page.getByRole("button", { name: "Encurtar" }).click();
      await expect(page.locator("form").getByRole("alert")).toBeVisible();
      await expectAccessible(page);

      for (const action of ["Editar", "Excluir"]) {
        await page.getByRole("button", { name: `${action} http` }).click();
        await expect(
          page.getByRole("button", { name: "Cancelar" }),
        ).toBeVisible();
        await expectAccessible(page);
        await page.getByRole("button", { name: "Cancelar" }).click();
      }
    });

    for (const [device, width] of [
      ["computador", 1280],
      ["celular", 360],
    ] as const) {
      test(`/entrar no ${device}, vazia e com erro`, async ({ page }) => {
        await page.setViewportSize({ width, height: 740 });
        // Com login, esta página leva para os links.
        await page.context().clearCookies();
        await page.goto("/entrar");
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expectAccessible(page);

        await page.getByRole("button", { name: "Entrar" }).click();
        await expect(page.locator("form").getByRole("alert")).toBeVisible();
        await expectAccessible(page);
      });
    }

    test("no celular, as outras telas de conta, vazias e com erro", async ({
      page,
    }) => {
      await page.setExtraHTTPHeaders(newAddress());
      await page.setViewportSize({ width: 360, height: 740 });
      await page.context().clearCookies();
      for (const path of [
        "/criar-conta",
        "/confirmar-email#codigo",
        "/esqueci-a-senha",
        "/nova-senha#codigo",
      ]) {
        await page.goto(path);
        const button = page.locator("main form button");
        await expect(button).not.toHaveAttribute("disabled");
        await expectAccessible(page);

        await button.press("Enter");
        await expect(
          page.locator("main form [aria-invalid=true]").first(),
        ).toBeVisible();
        await expectAccessible(page);
      }
    });

    test("/esqueci-a-senha, vazia, com erro e com o aviso", async ({
      page,
    }) => {
      await page.setExtraHTTPHeaders(newAddress());
      await page.goto("/esqueci-a-senha");
      const email = page.getByRole("textbox", { name: "E-mail" });
      const button = page.getByRole("button", { name: "Enviar link" });
      await expect(button).toBeVisible();
      await expectAccessible(page);

      await button.click();
      await expect(page.locator("form").getByRole("alert")).toBeVisible();
      await expectAccessible(page);

      await email.fill("ninguem@exemplo.com");
      await button.click();
      await expect(page.getByText(/^Se ninguem@exemplo.com/)).toBeVisible();
      await expectAccessible(page);
    });

    test("/nova-senha, vazia, pela metade, recusada, pronta e com um link que não serve", async ({
      page,
      request,
    }) => {
      await page.goto(await askForLink(await createAccount(request)));
      const save = async (password: string, repeated = password) => {
        await page
          .getByRole("textbox", { name: "Senha", exact: true })
          .fill(password);
        const repeat = page.getByRole("textbox", { name: "Repetir senha" });
        await repeat.fill(repeated);
        await repeat.press("Enter");
      };
      await expect(
        page.getByRole("button", { name: "Salvar senha" }),
      ).toBeVisible();
      await expectAccessible(page);

      await save("curta", "outra");
      await expect(page.getByText(/^Digite uma senha/)).toBeVisible();
      await expectAccessible(page);

      // Recusada com qualquer e-mail sorteado: todos começam com "pessoa".
      await save("Pessoa-verde-corre-8");
      await expect(page.locator("form").getByRole("alert")).toContainText(
        "partes do seu e-mail",
      );
      await expectAccessible(page);

      await save("Violino-verde-corre-8");
      await expect(page.getByText(/^Senha trocada/)).toBeVisible();
      await expectAccessible(page);

      await page.goto("/nova-senha");
      await expect(page.getByText(/^Este link não serve mais/)).toBeVisible();
      await expectAccessible(page);
    });

    test("/confirmar-email, vazia, com erro e com um link incompleto", async ({
      page,
      request,
    }) => {
      const email = await register(request);
      await page.goto(await linkSentTo(email));
      const button = page.getByRole("button", { name: "Confirmar e entrar" });
      await expect(button).toBeVisible();
      await expectAccessible(page);

      await page.getByRole("textbox", { name: "E-mail" }).fill(email);
      await page.getByRole("textbox", { name: "Senha" }).fill("errada");
      await button.click();
      await expect(page.locator("form").getByRole("alert")).toBeVisible();
      await expectAccessible(page);

      await page.goto("/confirmar-email");
      await expect(page.getByText(/^Este link está incompleto/)).toBeVisible();
      await expectAccessible(page);
    });

    test("/criar-conta, vazia, pela metade, pronta e enviada", async ({ page }) => {
      await page.setExtraHTTPHeaders(newAddress());
      await page.context().clearCookies();
      await page.goto("/criar-conta");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectAccessible(page);

      await page.getByRole("textbox", { name: "E-mail" }).fill("pessoa");
      await page.getByRole("textbox", { name: "Senha", exact: true }).fill("curta");
      await page.getByRole("textbox", { name: "Repetir senha" }).fill("outra");
      await page.getByRole("checkbox", { name: "Mostrar senha" }).check();
      await expect(page.getByText("As senhas não são iguais")).toBeVisible();
      await expect(page.getByText("E-mail inválido")).toBeVisible();
      await expectAccessible(page);

      await page.getByRole("textbox", { name: "E-mail" }).fill(newEmail());
      await page.getByRole("textbox", { name: "Senha", exact: true }).fill(PASSWORD);
      await page.getByRole("textbox", { name: "Repetir senha" }).fill(PASSWORD);
      const button = page.getByRole("button", { name: "Criar conta" });
      await expect(button).toBeEnabled();
      await expectAccessible(page);

      await button.click();
      await expect(page.getByText(/^Enviamos uma mensagem/)).toBeVisible();
      await expectAccessible(page);
    });

    test("/criar-conta, com senha fácil de adivinhar", async ({ page }) => {
      await page.context().clearCookies();
      await page.goto("/criar-conta");
      // E-mail fixo: um sorteado poderia ter números iguais aos da senha.
      await page
        .getByRole("textbox", { name: "E-mail" })
        .fill("pessoa@exemplo.com");
      await page.getByRole("textbox", { name: "Senha", exact: true }).fill("Senha@123456");
      await page
        .getByRole("textbox", { name: "Repetir senha" })
        .fill("Senha@123456");
      await page.getByRole("button", { name: "Criar conta" }).click();
      await expect(page.locator("form").getByRole("alert")).toContainText(
        "fácil de adivinhar",
      );
      await expectAccessible(page);
    });

    test("/conta, vazia, pela metade, com erro e com a senha trocada", async ({
      page,
    }) => {
      await page.goto("/conta");
      const field = (name: string) =>
        page.getByRole("textbox", { name, exact: true });
      const button = page.getByRole("button", { name: "Trocar senha" });
      await expect(button).toBeVisible();
      await expectAccessible(page);

      await field("Senha nova").fill("curta");
      await field("Senha nova").press("Enter");
      await expect(page.getByText("Digite a senha atual")).toBeVisible();
      await expectAccessible(page);

      const change = async (current: string) => {
        await field("Senha atual").fill(current);
        await field("Senha nova").fill("Violino-verde-corre-8");
        await field("Repetir senha nova").fill("Violino-verde-corre-8");
        await button.click();
      };
      await change("errada");
      await expect(page.getByText("Senha atual: está incorreta")).toBeVisible();
      await expectAccessible(page);

      await change(PASSWORD);
      await expect(page.getByText("Senha trocada")).toBeVisible();
      await expectAccessible(page);
    });

    test("/conta, ao excluir, vazia e com erro", async ({ page }) => {
      await page.goto("/conta");
      await page.getByRole("button", { name: "Excluir minha conta" }).click();
      const dialog = page.getByRole("alertdialog");
      await expect(dialog).toBeVisible();
      await expectAccessible(page);

      await dialog.getByRole("textbox", { name: "Senha" }).fill("errada");
      await page.keyboard.press("Enter");
      await expect(dialog.getByRole("alert")).toContainText("está incorreta");
      await expectAccessible(page);
    });

    test("no celular, /conta com erro e com a senha trocada, e a janela de excluir", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto("/conta");
      const change = async (current: string) => {
        for (const [name, value] of [
          ["Senha atual", current],
          ["Senha nova", "Violino-verde-corre-8"],
          ["Repetir senha nova", "Violino-verde-corre-8"],
        ])
          await page.getByRole("textbox", { name, exact: true }).fill(value);
        await page.getByRole("button", { name: "Trocar senha" }).click();
      };
      await change("errada");
      await expect(page.getByText("Senha atual: está incorreta")).toBeVisible();
      await expectAccessible(page);

      await change(PASSWORD);
      await expect(page.getByText("Senha trocada")).toBeVisible();
      await expectAccessible(page);

      await page.getByRole("button", { name: "Excluir minha conta" }).click();
      const dialog = page.getByRole("alertdialog");
      await dialog.getByRole("button", { name: "Excluir conta" }).click();
      await expect(dialog.getByRole("alert")).toBeVisible();
      await expectAccessible(page);
    });

    test("estatísticas com cliques, sem cliques e de um link inexistente", async ({
      page,
    }) => {
      const { id, code } = await createLink(page, "https://nestjs.com/");
      await page.goto(`/links/${id}`);
      await expect(page.getByText("Nenhum clique neste período.")).toBeVisible();
      await expectAccessible(page);

      await page.request.get(`${API}/${code}`, { maxRedirects: 0 });
      await page.reload();
      await page.getByText("Ver os números em uma tabela").click();
      await expect(page.getByRole("table")).toHaveCount(2);
      await expectAccessible(page);

      await page.goto("/links/abc");
      await expect(
        page.getByRole("heading", { name: "Link não encontrado" }),
      ).toBeVisible();
      await expectAccessible(page);
    });

    test("aparelhos, sem nenhum e com um", async ({ page }) => {
      const { id, code } = await createLink(page, "https://nestjs.com/");
      await page.goto(`/links/${id}/aparelhos`);
      await expect(page.getByText(/^Nenhum aparelho/)).toBeVisible();
      await expectAccessible(page);

      await page.request.get(`${API}/${code}`, { maxRedirects: 0 });
      await page.reload();
      await expect(page.getByRole("listitem")).toHaveCount(1);
      await expectAccessible(page);
    });

    test("aparelhos em páginas", async ({ page }) => {
      const { id, code } = await createLink(page, "https://nestjs.com/");
      await openFromDevices(code, 101);
      await page.goto(`/links/${id}/aparelhos`);
      const next = page.getByRole("link", { name: "Próximos aparelhos" });
      await expect(next).toBeVisible();
      await expectAccessible(page);

      await next.click();
      await expect(page.getByRole("listitem")).toHaveCount(1);
      await expectAccessible(page);

      await page.goto(`/links/${id}/aparelhos?after=1_1`);
      await expect(page.getByText("Não há mais aparelhos")).toBeVisible();
      await expectAccessible(page);
    });

    test("/privacidade", async ({ page }) => {
      await page.goto("/privacidade");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectAccessible(page);
    });

    test("página não encontrada", async ({ page }) => {
      await page.goto("/nao-existe");
      await expect(
        page.getByRole("heading", { name: "Página não encontrada" }),
      ).toBeVisible();
      await expectAccessible(page);
    });

    test("no celular, os textos e as telas de não encontrado", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      for (const [path, title] of [
        ["/privacidade", "Privacidade"],
        ["/denunciar", "Denunciar um link"],
        ["/nao-existe", "Página não encontrada"],
        ["/links/abc", "Link não encontrado"],
      ]) {
        await page.goto(path);
        await expect(
          page.getByRole("heading", { level: 1, name: title }),
        ).toBeVisible();
        await expectAccessible(page);
      }
    });

    test("link inexistente", async ({ page }) => {
      const response = await page.goto(`${API}/naoexiste`);
      expect(response?.status()).toBe(404);
      await expect(
        page.getByRole("heading", { name: "Este link não existe" }),
      ).toBeVisible();
      await expectAccessible(page);
    });

    test("muitos links inexistentes", async ({ page }) => {
      const headers = newAddress();
      await page.setExtraHTTPHeaders(headers);
      for (let i = 0; i <= 30; i++) {
        await fetch(`${API}/nada-${i}`, { headers });
      }
      const response = await page.goto(`${API}/naoexiste`);
      expect(response?.status()).toBe(429);
      await expect(
        page.getByRole("heading", { name: "Não dá para abrir links agora" }),
      ).toBeVisible();
      await expectAccessible(page);
    });

    test("link expirado", async ({ page }) => {
      const { code } = await createExpiredLink(page);
      const response = await page.goto(`${API}/${code}`);
      expect(response?.status()).toBe(410);
      await expect(
        page.getByRole("heading", { name: "Este link expirou" }),
      ).toBeVisible();
      await expectAccessible(page);
    });

    test("link desativado, na lista e ao abrir", async ({ page }) => {
      const { code } = await createLink(page, "https://nestjs.com/");
      await moderate("disable-link", code);
      await page.goto("/");
      await expect(page.getByText(/^Desativado em/)).toBeVisible();
      await expectAccessible(page);

      await page.goto(`${API}/${code}`);
      await expect(
        page.getByRole("heading", { name: "Este link foi desativado" }),
      ).toBeVisible();
      await expectAccessible(page);
    });

    test("/entrar, com a conta bloqueada", async ({ page, request }) => {
      const email = await createAccount(request);
      await moderate("disable-account", email);
      await page.context().clearCookies();
      await page.goto("/entrar");
      await page.getByRole("textbox", { name: "E-mail" }).fill(email);
      await page.getByRole("textbox", { name: "Senha" }).fill(PASSWORD);
      await page.getByRole("button", { name: "Entrar" }).click();
      await expect(page.getByText(/^Esta conta foi bloqueada/)).toBeVisible();
      await expectAccessible(page);
    });

    test("/denunciar", async ({ page }) => {
      await page.goto("/denunciar");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectAccessible(page);
    });

    test("estatísticas, com o aviso de esperar", async ({ page }) => {
      const { id } = await createLink(page, "https://nestjs.com/");
      await Promise.all(
        Array.from({ length: 60 }, () => api(page, `/links/${id}/stats`)),
      );
      await page.goto(`/links/${id}`);
      await expect(page.getByText(/^Muitas consultas/)).toBeVisible();
      await expectAccessible(page);
    });

    test("aparelhos, com o aviso de esperar", async ({ page }) => {
      const { id } = await createLink(page, "https://nestjs.com/");
      await Promise.all(
        Array.from({ length: 60 }, () => api(page, `/links/${id}/devices`)),
      );
      await page.goto(`/links/${id}/aparelhos`);
      await expect(page.getByText(/^Muitas consultas/)).toBeVisible();
      await expectAccessible(page);
    });

    test("no celular, as estatísticas e os aparelhos", async ({ page }) => {
      const { id, code } = await createLink(page, "https://nestjs.com/");
      await page.request.get(`${API}/${code}`, { maxRedirects: 0 });
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto(`/links/${id}`);
      await page.getByText("Ver os números em uma tabela").click();
      await expect(page.getByRole("table")).toHaveCount(2);
      await expectAccessible(page);

      await page.goto(`/links/${id}/aparelhos`);
      await expect(page.getByRole("listitem")).toHaveCount(1);
      await expectAccessible(page);
    });

    test("lista, com o aviso de esperar", async ({ page }) => {
      await Promise.all(Array.from({ length: 60 }, () => api(page, "/links")));
      await page.goto("/");
      await expect(page.getByText(/Muitas consultas/)).toBeVisible();
      await expectAccessible(page);

      await page.goto("/?after=1");
      await expect(
        page.getByRole("link", { name: "Ver os mais novos" }),
      ).toBeVisible();
      await expectAccessible(page);
    });

    test("lista em páginas, com uma vazia e uma que não existe", async ({
      page,
    }) => {
      const { email } = await signIn(page);
      await fillList(email, 101);
      await page.goto("/");
      const next = page.getByRole("link", { name: "Próximos links" });
      await expect(next).toBeVisible();
      await expectAccessible(page);

      await next.click();
      await expect(page.getByRole("listitem")).toHaveCount(1);
      await expectAccessible(page);

      await page.goto("/?after=1");
      await expect(page.getByText("Não há mais links")).toBeVisible();
      await expectAccessible(page);

      await page.goto("/?after=abc");
      await expect(page.getByText(/página não existe/)).toBeVisible();
      await expectAccessible(page);
    });

    test("API fora do ar", { tag: "@sem-api" }, async ({ page }) => {
      await page.goto(WEB_SEM_API);
      await expect(
        page.getByRole("button", { name: "Tentar de novo" }),
      ).toBeVisible();
      await expectAccessible(page);

      await page.setViewportSize({ width: 360, height: 740 });
      await expectAccessible(page);
    });
  });
}

for (const [action, role, confirm] of [
  ["Excluir", "alertdialog", "Excluir"],
  ["Editar", "dialog", "Salvar"],
] as const) {
  test(`com o texto em 200%, a janela de ${action} cabe no celular`, async ({
    page,
  }) => {
    await createLink(page, "https://nestjs.com/");
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/");
    await page.addStyleTag({ content: "html { font-size: 200% }" });

    await page.getByRole("button", { name: `${action} http` }).click();

    const dialog = page.getByRole(role);
    const box = await dialog.boundingBox();
    const cancel = await page
      .getByRole("button", { name: "Cancelar" })
      .boundingBox();
    expect(cancel!.x).toBeGreaterThan(box!.x);
    // Nada sai pela lateral da janela.
    expect(
      await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBe(0);

    // Com o texto de espera, o botão cresce. Sem espaço, ele sairia pela esquerda,
    // para onde não dá para rolar.
    await page.setViewportSize({ width: 320, height: 740 });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/", async (route) => {
      if (route.request().method() === "POST") await held;
      await route.continue();
    });
    if (action === "Editar")
      await dialog.getByLabel("URL de destino").fill("https://nextjs.org/");
    await dialog.getByRole("button", { name: confirm }).click();
    const waiting = dialog.getByRole("button", { name: /…$/ });
    await expect(waiting).toBeVisible();
    expect((await waiting.boundingBox())!.x).toBeGreaterThan(
      (await dialog.boundingBox())!.x,
    );
    release();
    await expect(dialog).toBeHidden();
  });
}
