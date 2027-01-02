import { expect, test, type Locator, type Page } from "@playwright/test";
import { API, WEB_SEM_API } from "../playwright.config";
import {
  api,
  createLink,
  emptyList,
  fakeApi,
  newAddress,
  PASSWORD,
  signIn,
} from "./api";

const NEW_PASSWORD = "Violino-verde-corre-8";

const field = (page: Page, name: string) =>
  page.getByRole("textbox", { name, exact: true });
const alert = (page: Page) => page.getByRole("main").getByRole("alert");

async function changePassword(page: Page, current: string, next: string) {
  await field(page, "Senha atual").fill(current);
  await field(page, "Senha nova").fill(next);
  await field(page, "Repetir senha nova").fill(next);
  await page.getByRole("button", { name: "Trocar senha" }).click();
}

const enter = (email: string, password: string) =>
  fetch(`${API}/auth/sign-in`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...newAddress() },
    body: JSON.stringify({ email, password }),
  });
const statusOf = async (cookie: string) =>
  (await fetch(`${API}/auth/me`, { headers: { Cookie: cookie } })).status;

test("sem login, a página da conta nem chega ao navegador", async ({
  request,
}) => {
  const response = await request.get("/conta", { maxRedirects: 0 });

  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe("/entrar");
});

test("troca a senha a partir do e-mail no topo, só com o teclado, em 360 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const { email, cookie } = await signIn(page);
  const other = (await enter(email, PASSWORD)).headers.getSetCookie()[0];
  await page.goto("/");

  await page.getByRole("link", { name: email }).press("Enter");

  await expect(page.getByRole("heading", { name: "Minha conta" })).toBeFocused();
  await expect(page).toHaveURL("/conta");
  await expect(page).toHaveTitle("Minha conta · linkurto");
  await expect(field(page, "Senha atual")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(field(page, "Senha atual")).toBeFocused();
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press("Tab");
  await expect(field(page, "Senha nova")).toBeFocused();
  await page.keyboard.type(NEW_PASSWORD);
  await page.keyboard.press("Tab"); // Mostrar senha nova
  await page.keyboard.press("Tab");
  await expect(field(page, "Repetir senha nova")).toBeFocused();
  await page.keyboard.type(NEW_PASSWORD);
  await page.keyboard.press("Enter");

  await expect(page.getByRole("main").getByText(/^Senha trocada/)).toHaveText(
    "Senha trocada. Os outros aparelhos saíram da conta.",
  );
  for (const name of ["Senha atual", "Senha nova", "Repetir senha nova"]) {
    await expect(field(page, name)).toHaveValue("");
  }
  await expect(page.getByText(/regras da senha cumpridas/)).toHaveCount(0);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
  expect(await statusOf(cookie)).toBe(401);
  expect(await statusOf(other)).toBe(401);
  expect((await enter(email, PASSWORD)).status).toBe(401);
  expect((await enter(email, NEW_PASSWORD)).status).toBe(200);
  // Quem trocou continua na conta.
  await page.goto("/");
  await expect(emptyList(page)).toBeVisible();
});

test("os três campos de senha têm a mesma aparência", async ({ page }) => {
  await signIn(page);
  await page.goto("/conta");

  for (const name of ["Senha atual", "Senha nova", "Repetir senha nova"]) {
    const field = page.getByRole("textbox", { name, exact: true });
    await expect(field).toHaveCSS("height", "48px");
    await expect(field).toHaveCSS("border-color", "rgb(115, 135, 126)");
  }
});

for (const [colorScheme, brand, danger, success, refused] of [
  ["light", "rgb(10, 107, 74)", "rgb(179, 38, 30)", "rgb(223, 243, 232)", "rgb(253, 238, 236)"],
  ["dark", "rgb(116, 211, 169)", "rgb(255, 180, 170)", "rgb(23, 59, 43)", "rgb(58, 26, 23)"],
] as const) {
  test(`os botões, os avisos e a janela usam o sistema visual, no tema ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await signIn(page);
    await page.goto("/conta");
    const expectButton = async (button: Locator, background: string) => {
      await expect(button).toHaveCSS("height", "48px");
      await expect(button).toHaveCSS("background-color", background);
    };
    const none = "rgba(0, 0, 0, 0)";
    const open = page.getByRole("button", { name: "Excluir minha conta" });

    await expectButton(page.getByRole("button", { name: "Trocar senha" }), brand);
    await expectButton(open, none);
    await expect(open).toHaveCSS("color", danger);

    await changePassword(page, PASSWORD, NEW_PASSWORD);
    const changed = page.getByText(/^Senha trocada/);
    await expect(changed).toHaveCSS("background-color", success);
    await expect(changed).toHaveCSS("color", brand);

    const dialog = await openDialog(page);
    await expect(dialog).toHaveCSS("border-radius", "16px");
    await expectButton(dialog.getByRole("button", { name: "Cancelar" }), none);
    const confirm = dialog.getByRole("button", { name: "Excluir conta" });
    await expectButton(confirm, danger);
    await confirm.click();
    await expect(dialog.getByRole("alert")).toHaveCSS("background-color", refused);
    const password = dialog.getByRole("textbox", { name: "Senha" });
    await expect(password).toHaveCSS("height", "48px");
    await expect(password).toHaveCSS("border-color", danger);
  });
}

for (const [width, style] of [
  [320, ""],
  [320, "html { font-size: 200% }"],
  [960, "html { font-size: 200% }"],
] as const) {
  test(`a conta e a janela de excluir cabem em ${width} px${style && ", com o texto em 200%"}`, async ({
    page,
  }) => {
    await signIn(page);
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/conta");
    if (style) await page.addStyleTag({ content: style });
    const overflow = (locator: Locator) =>
      locator.evaluate((element) => element.scrollWidth - element.clientWidth);

    await changePassword(page, "Senha-errada-1", NEW_PASSWORD);
    await expect(alert(page)).toBeVisible();
    expect(await overflow(page.locator("html"))).toBeLessThanOrEqual(0);
    await changePassword(page, PASSWORD, NEW_PASSWORD);
    await expect(page.getByText(/^Senha trocada/)).toBeVisible();
    expect(await overflow(page.locator("html"))).toBeLessThanOrEqual(0);

    const dialog = await openDialog(page);
    await dialog.getByRole("button", { name: "Excluir conta" }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    expect(await overflow(dialog)).toBe(0);

    // Com o texto de espera, o botão cresce. Sem espaço, ele sairia pela esquerda,
    // para onde não dá para rolar.
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/conta", async (route) => {
      if (route.request().method() === "POST") await held;
      await route.continue();
    });
    await dialog.getByRole("textbox", { name: "Senha" }).fill(NEW_PASSWORD);
    await page.keyboard.press("Enter");
    const waiting = dialog.getByRole("button", { name: "Excluindo…" });
    await expect(waiting).toBeVisible();
    const left = (await dialog.boundingBox())!.x;
    for (const button of [waiting, dialog.getByRole("button", { name: "Cancelar" })])
      expect((await button.boundingBox())!.x).toBeGreaterThan(left);
    expect(await overflow(dialog)).toBe(0);
    release();
    await expect(page).toHaveURL("/entrar");
  });
}

test("a senha atual errada aparece no campo dela, e nada muda", async ({
  page,
}) => {
  const { email } = await signIn(page);
  await page.goto("/conta");

  await changePassword(page, "Senha-errada-1", NEW_PASSWORD);

  await expect(alert(page)).toHaveText("Senha atual: está incorreta.");
  await expect(field(page, "Senha atual")).toBeFocused();
  await expect(field(page, "Senha atual")).toHaveAccessibleDescription(
    "Senha atual: está incorreta.",
  );
  await expect(field(page, "Senha nova")).not.toHaveAttribute("aria-invalid");
  expect((await enter(email, PASSWORD)).status).toBe(200);
});

test("a senha nova recusada pela API aparece no campo dela, até mudar", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/conta");

  await changePassword(page, PASSWORD, PASSWORD);

  await expect(alert(page)).toHaveText("Senha nova: deve ser diferente da atual.");
  await expect(field(page, "Senha nova")).toHaveAttribute("aria-invalid", "true");
  await expect(field(page, "Senha nova")).toHaveAccessibleDescription(
    /^Senha nova: deve ser diferente da atual\./,
  );
  await expect(field(page, "Senha nova")).toBeFocused();
  await expect(field(page, "Senha atual")).not.toHaveAttribute("aria-invalid");

  await field(page, "Senha nova").fill(NEW_PASSWORD);
  await expect(alert(page)).toHaveCount(0);
});

test("a senha nova segue as regras do cadastro, e o envio mostra o que falta", async ({
  page,
}) => {
  const { email } = await signIn(page);
  await page.goto("/conta");
  const submit = () =>
    // force: o Playwright espera o fim do aria-disabled, que aqui não impede o clique.
    page.getByRole("button", { name: "Trocar senha" }).click({ force: true });

  await expect(page.getByRole("button", { name: "Trocar senha" })).not.toHaveAttribute("disabled");
  await submit();
  await expect(field(page, "Senha atual")).toBeFocused();
  await expect(field(page, "Senha atual")).toHaveAccessibleDescription(
    "Digite a senha atual",
  );

  await field(page, "Senha atual").fill(PASSWORD);
  await expect(field(page, "Senha atual")).toHaveAccessibleDescription("");
  await field(page, "Senha nova").fill(`X7!-${email.split("@")[0]}`);
  await expect(
    page.getByRole("listitem").filter({ hasText: "Não ter partes" }),
  ).toContainText(": falta");
  await submit();
  await expect(field(page, "Senha nova")).toBeFocused();
  // status: com Enter dentro do campo, o foco não muda para o aviso ser lido.
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Digite uma senha que cumpra todas as regras abaixo" }),
  ).toBeVisible();
  await expect(field(page, "Senha nova")).toHaveAccessibleDescription(
    /^Digite uma senha que cumpra/,
  );

  await field(page, "Senha nova").fill(NEW_PASSWORD);
  await expect(page.getByText(": falta")).toHaveCount(0);
  await submit();
  await expect(field(page, "Repetir senha nova")).toBeFocused();
  await expect(page.getByText("Digite a senha de novo")).toBeVisible();
});

test("sair da página apaga as senhas digitadas", async ({ page }) => {
  await signIn(page);
  await page.goto("/conta");
  const names = ["Senha atual", "Senha nova", "Repetir senha nova"];
  for (const name of names) await field(page, name).fill(NEW_PASSWORD);
  await page.getByRole("checkbox", { name: "Mostrar senha nova" }).check();

  await page.getByRole("link", { name: "Voltar para seus links" }).click();
  await expect(page).toHaveURL("/");
  await page.goBack();

  await expect(page).toHaveURL("/conta");
  for (const name of names) await expect(field(page, name)).toHaveValue("");
  await expect(field(page, "Senha nova")).toHaveAttribute("type", "password");
});

test("o resultado da troca some ao tentar de novo e ao sair da página", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/conta");
  const changed = page.getByText(/^Senha trocada/);
  const leaveAndReturn = async () => {
    await page.getByRole("link", { name: "Voltar para seus links" }).click();
    await expect(page).toHaveURL("/");
    await page.goBack();
    await expect(field(page, "Senha atual")).toBeVisible();
  };

  await changePassword(page, PASSWORD, NEW_PASSWORD);
  await expect(changed).toBeVisible();
  await field(page, "Senha atual").press("Enter");
  await expect(page.getByText("Digite a senha atual")).toBeVisible();
  await expect(changed).toHaveCount(0);

  await leaveAndReturn();
  await expect(page.getByText("Digite a senha atual")).toHaveCount(0);

  await changePassword(page, "Senha-errada-1", PASSWORD);
  await expect(alert(page)).toHaveText("Senha atual: está incorreta.");
  await leaveAndReturn();
  await expect(alert(page)).toHaveCount(0);
  await expect(field(page, "Senha atual")).not.toBeFocused();
});

test("o gerenciador de senhas sabe de qual conta é a senha nova", async ({
  page,
}) => {
  const { email } = await signIn(page);
  await page.goto("/conta");

  await expect(page.locator('form input[autocomplete="username"]')).toHaveValue(
    email,
  );
});

test("depois de muitas tentativas, avisa quanto tempo esperar", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/conta");
  for (let attempt = 1; attempt <= 10; attempt++) {
    const response = await api(page, "/auth/change-password", {
      method: "POST",
      body: JSON.stringify({
        currentPassword: "errada",
        newPassword: NEW_PASSWORD,
      }),
    });
    expect(response.status).toBe(400);
  }

  await changePassword(page, PASSWORD, NEW_PASSWORD);

  await expect(alert(page)).toHaveText(
    "Muitas tentativas. Espere 15 minutos e tente de novo.",
  );
});

test("com a sessão encerrada, trocar a senha leva para a página de entrar", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/conta");
  await api(page, "/auth/sign-out", { method: "POST" });

  await changePassword(page, PASSWORD, NEW_PASSWORD);

  await expect(page).toHaveURL("/entrar");
});

const openDialog = async (page: Page) => {
  await page.getByRole("button", { name: "Excluir minha conta" }).click();
  return page.getByRole("alertdialog", { name: "Excluir a conta?" });
};

test("exclui a conta, e o botão voltar não mostra os dados dela", async ({
  page,
}) => {
  const { email, cookie } = await signIn(page);
  const { code } = await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  await expect(page.getByRole("listitem")).toContainText(`/${code}`);
  await page.getByRole("link", { name: email }).click();

  const dialog = await openDialog(page);
  // O que será apagado vem antes do pedido da senha.
  await expect(dialog).toHaveAccessibleDescription(
    /links.*param de funcionar.*códigos.*não poderão ser usados de novo.*não dá para desfazer/i,
  );
  await field(page, "Senha").fill(PASSWORD);
  await dialog.getByRole("button", { name: "Excluir conta" }).click();

  await expect(page).toHaveURL("/entrar");
  expect(await page.content()).not.toContain(email);
  expect(await page.context().cookies()).toEqual([]);
  expect(await statusOf(cookie)).toBe(401);
  expect((await fetch(`${API}/${code}`, { method: "HEAD" })).status).toBe(404);
  await page.goBack();
  await expect(page).toHaveURL("/entrar");
  await expect(page.getByText(email)).toHaveCount(0);
  await expect(page.getByText(code)).toHaveCount(0);
});

test("a senha errada não exclui, e cancelar apaga o que foi digitado", async ({
  page,
}) => {
  const { cookie } = await signIn(page);
  await page.goto("/conta");
  const dialog = await openDialog(page);
  const password = dialog.getByRole("textbox", { name: "Senha" });
  await expect(password).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("alert")).toHaveText("Digite a sua senha.");
  await expect(password).toBeFocused();

  await password.fill("Senha-errada-1");
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("alert")).toHaveText("Senha: está incorreta.");
  await expect(password).toHaveAccessibleDescription("Senha: está incorreta.");
  await expect(password).toHaveValue("");
  await expect(password).toBeFocused();
  expect(await statusOf(cookie)).toBe(200);

  await password.fill(PASSWORD);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Excluir minha conta" }),
  ).toBeFocused();
  await openDialog(page);
  await expect(password).toHaveValue("");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
});

test("voltar com a confirmação aberta não trava a página anterior", async ({
  page,
}) => {
  const { email } = await signIn(page);
  await page.goto("/");
  await page.getByRole("link", { name: email }).click();
  const dialog = await openDialog(page);

  await page.goBack();
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: email }).click();

  await expect(page).toHaveURL("/conta");
  await expect(field(page, "Senha atual")).toBeVisible();
  await expect(dialog).toBeHidden();
});

test("durante a exclusão, não dá para cancelar", async ({ page }) => {
  await signIn(page);
  await page.goto("/conta");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/conta", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  const dialog = await openDialog(page);
  await dialog.getByRole("textbox", { name: "Senha" }).fill(PASSWORD);
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("button", { name: "Excluindo…" })).toBeVisible();

  await expect(
    dialog.getByRole("status").filter({ hasText: "Excluindo a conta" }),
  ).toBeAttached();
  // Dois: o navegador só deixa impedir o primeiro.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  // force: o Playwright espera o fim do aria-disabled.
  await dialog.getByRole("button", { name: "Cancelar" }).click({ force: true });
  await expect(dialog).toBeVisible();

  release();
  await expect(page).toHaveURL("/entrar");
});

test("com a sessão encerrada, excluir a conta leva para a página de entrar", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/conta");
  await api(page, "/auth/sign-out", { method: "POST" });

  const dialog = await openDialog(page);
  await dialog.getByRole("textbox", { name: "Senha" }).fill(PASSWORD);
  await dialog.getByRole("button", { name: "Excluir conta" }).click();

  await expect(page).toHaveURL("/entrar");
});

test("com a API fora do ar, avisa que a conta não foi excluída", { tag: "@sem-api" }, async ({
  page,
}) => {
  const fake = await fakeApi(({ url }) =>
    url === "/auth/me"
      ? { body: { id: 1, email: "ana@exemplo.com" } }
      : { status: 503, body: {} },
  );
  try {
    await page.context().addCookies([
      { name: "__Host-sid", value: "valida", domain: "localhost", path: "/", secure: true, httpOnly: true },
    ]);
    await page.goto(`${WEB_SEM_API}/conta`);
    const dialog = await openDialog(page);
    await dialog.getByRole("textbox", { name: "Senha" }).fill(PASSWORD);
    await dialog.getByRole("button", { name: "Excluir conta" }).click();
    await expect(dialog.getByRole("alert")).toContainText(
      "Não foi possível excluir a conta.",
    );
  } finally {
    fake.close();
  }
});
