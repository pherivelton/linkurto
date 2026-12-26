import { expect, test, type Page } from "@playwright/test";
import { API, WEB_SEM_API } from "../playwright.config";
import {
  api,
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

test("a senha atual errada aparece no campo dela, e nada muda", async ({
  page,
}) => {
  const { email } = await signIn(page);
  await page.goto("/conta");

  await changePassword(page, "Senha-errada-1", NEW_PASSWORD);

  await expect(alert(page)).toHaveText("Senha atual: está incorreta.");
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
    /Senha nova: deve ser diferente da atual\.$/,
  );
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

test("se a sessão acabar no meio da troca, leva para a página de entrar", { tag: "@sem-api" }, async ({
  page,
}) => {
  let changed = false;
  const fake = await fakeApi(({ url }) => {
    if (url === "/auth/change-password") {
      changed = true;
      return { status: 204 }; // sem o cookie novo
    }
    if (changed) return { status: 401, body: { message: "Unauthorized" } };
    return { body: { id: 1, email: "ana@exemplo.com" } };
  });
  try {
    await page.context().addCookies([
      { name: "__Host-sid", value: "antigo", domain: "localhost", path: "/", secure: true, httpOnly: true },
    ]);
    await page.goto(`${WEB_SEM_API}/conta`);
    await changePassword(page, PASSWORD, NEW_PASSWORD);
    await expect(page).toHaveURL(`${WEB_SEM_API}/entrar`);
  } finally {
    fake.close();
  }
});
