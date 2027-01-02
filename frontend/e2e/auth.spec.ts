import { expect, test, type Page } from "@playwright/test";
import { API, WEB_SEM_API } from "../playwright.config";
import {
  api,
  createAccount,
  createLink,
  emptyList,
  fakeApi,
  linkSentTo,
  newAddress,
  newEmail,
  onlyPage,
  PASSWORD,
  signIn,
  signInPageReloaded,
} from "./api";

// A mesma para senha errada, conta que não existe ou não confirmada.
const REFUSED =
  "Não foi possível entrar. Confira o e-mail e a senha. Se você acabou de criar a conta, abra antes o link que enviamos para o seu e-mail.";

// Cada teste vem de um endereço, para não bater no limite da API.
test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders(newAddress());
});

async function submit(page: Page, email: string, password: string, button: string) {
  await page.getByRole("textbox", { name: "E-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Senha", exact: true }).fill(password);
  if (button === "Criar conta") {
    await page.getByRole("textbox", { name: "Repetir senha" }).fill(password);
  }
  await page.getByRole("button", { name: button }).click();
}

const sessionCookie = async (page: Page) =>
  (await page.context().cookies()).find(({ name }) => name === "__Host-sid");

test("cria a conta e entra com uma senha que tem espaços", async ({ page }) => {
  const email = newEmail();
  await page.goto("/criar-conta");
  await submit(page, email, "Praia verde mesa 7!", "Criar conta");
  await page.goto(await linkSentTo(email));
  await submit(page, email, "Praia verde mesa 7!", "Confirmar e entrar");
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/entrar");

  await submit(page, email, "Praia verde mesa 7!", "Entrar");

  await expect(page).toHaveURL("/");
});

test("cria a conta pela tela, confirma o e-mail e entra", async ({ page }) => {
  const email = newEmail();
  await page.goto("/entrar");
  await page.getByRole("link", { name: "Criar conta" }).click();
  await expect(page).toHaveTitle("Criar conta · linkurto");

  await submit(page, email, PASSWORD, "Criar conta");
  await expect(page.getByText(/^Enviamos uma mensagem/)).toBeVisible();
  expect(await sessionCookie(page)).toBeUndefined();
  await page.goto(await linkSentTo(email));
  await submit(page, email, PASSWORD, "Confirmar e entrar");

  await expect(page).toHaveURL("/");
  await expect(page.getByText(email)).toBeVisible();
  await page.reload();
  await expect(page.getByText(email)).toBeVisible();
  // O JavaScript da página não pode ler a sessão.
  expect(await page.evaluate(() => document.cookie)).toBe("");
});

test("ao trocar de página, o foco vai para o título da nova", async ({
  page,
  request,
}) => {
  await page.goto("/entrar");
  await page.getByRole("link", { name: "Criar conta" }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "Criar conta no linkurto" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("textbox", { name: "E-mail" })).toBeFocused();

  const email = await createAccount(request);
  await page.getByRole("link", { name: "Entrar" }).click();
  await expect(page).toHaveURL("/entrar");
  await submit(page, email, PASSWORD, "Entrar");

  await expect(page.getByRole("heading", { name: "linkurto" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Sair" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: email })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Sair" })).toBeFocused();
});

test("entra, e sair encerra a sessão na API e apaga o cookie", async ({
  page,
  request,
}) => {
  const email = await createAccount(request);
  await page.goto("/entrar");
  await expect(page).toHaveTitle("Entrar · linkurto");
  await submit(page, email.toUpperCase(), PASSWORD, "Entrar");
  await expect(page.getByText(email)).toBeVisible();
  const { name, value } = (await sessionCookie(page))!;

  await page.getByRole("button", { name: "Sair" }).click();

  await expect(page).toHaveURL("/entrar");
  expect(await sessionCookie(page)).toBeUndefined();
  const me = await fetch(`${API}/auth/me`, {
    headers: { Cookie: `${name}=${value}` },
  });
  expect(me.status).toBe(401);
  // O Next.js guarda páginas visitadas; as de quem saiu não podem voltar.
  expect(await page.content()).not.toContain(email);
  await page.goBack();
  await expect(page.getByText(email)).toHaveCount(0);
});

test("a senha digitada não fica guardada depois de entrar", async ({
  page,
  request,
}) => {
  const email = await createAccount(request);
  await page.goto("/entrar");
  await submit(page, email, PASSWORD, "Entrar");
  await expect(page.getByText(email)).toBeVisible();

  await page.goBack();

  await expect(page).toHaveURL("/");
  await expect(page.getByText(email)).toBeVisible();
  // O Next.js mantém o formulário na página, escondido.
  await expect(page.locator("input[name=password]")).toHaveValue("");
});

test("com a senha errada, mostra o erro e mantém o e-mail", async ({
  page,
  request,
}) => {
  const email = await createAccount(request);
  await page.goto("/entrar");

  await submit(page, email, "senha-errada", "Entrar");

  await expect(page.locator("form").getByRole("alert")).toHaveText(REFUSED);
  await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveValue(email);
  await expect(page.getByRole("textbox", { name: "Senha", exact: true })).toHaveValue("");
  await expect(
    page.getByRole("textbox", { name: "Senha", exact: true }),
  ).toHaveAccessibleDescription(REFUSED);
  expect(await sessionCookie(page)).toBeUndefined();
});

const TAGLINE = "Encurte links longos e veja quantas vezes foram abertos.";

/** As telas com a frase e a corrente. O link de e-mail só precisa de um código para mostrar o formulário. */
const SCREENS = [
  ["/entrar", "Entrar no linkurto"],
  ["/criar-conta", "Criar conta no linkurto"],
  ["/confirmar-email#codigo", "Confirmar e-mail"],
  ["/esqueci-a-senha", "Esqueci a senha"],
  ["/nova-senha#codigo", "Criar outra senha"],
] as const;

/** As animações da página, paradas ou não. */
const animations = (page: Page) =>
  page.evaluate(() =>
    document.getAnimations().map((animation) => ({
      end: Number(animation.effect!.getComputedTiming().endTime),
      at: animation.currentTime,
      state: animation.playState,
    })),
  );

for (const [path, title] of SCREENS) {
  test(`${path} mostra o nome, e o leitor de tela ignora o símbolo e a corrente`, async ({
    page,
  }) => {
    await page.goto(path);

    await expect(page.getByRole("banner")).toMatchAriaSnapshot("- banner: linkurto");
    await expect(page.getByText(TAGLINE)).toBeVisible();
    await expect(page.getByRole("heading")).toHaveText([title]);
    await expect(page.locator(".chain")).toHaveAttribute("aria-hidden", "true");
  });

  test(`em ${path}, a frase e a corrente ficam ao lado do formulário a partir de 960 px`, async ({
    page,
  }) => {
    const box = async (selector: string) =>
      (await page.locator(selector).boundingBox())!;
    const tagline = async () => (await page.getByText(TAGLINE).boundingBox())!;
    await page.setViewportSize({ width: 960, height: 740 });
    await page.goto(path);

    let form = await box("main form");
    expect((await tagline()).x + (await tagline()).width).toBeLessThan(form.x);
    expect((await box(".chain")).x + (await box(".chain")).width).toBeLessThan(
      form.x,
    );

    await page.setViewportSize({ width: 959, height: 740 });
    form = await box("main form");
    expect((await tagline()).y).toBeGreaterThan(form.y + form.height);
    expect((await box(".chain")).y).toBeGreaterThan((await tagline()).y);

    // O topo, as colunas e o rodapé começam e terminam no mesmo lugar.
    await page.setViewportSize({ width: 1600, height: 900 });
    for (const selector of ["header", "main", "footer"]) {
      expect(await box(selector), selector).toMatchObject({ x: 224, width: 1152 });
    }
  });
}

test("o rodapé acompanha a largura de cada tela", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const width = async () =>
    (await page.getByRole("contentinfo").boundingBox())!.width;
  await page.goto("/entrar");
  expect(await width()).toBe(1152);

  await page.getByRole("link", { name: "Privacidade" }).click();
  await expect(page).toHaveURL("/privacidade");
  await expect.poll(width).toBe(672);
  expect((await page.getByRole("main").boundingBox())!.width).toBe(672);

  await page.goBack();
  await expect(page).toHaveURL("/entrar");
  await expect.poll(width).toBe(1152);

  await signIn(page);
  await page.goto("/");
  await expect.poll(width).toBe(896);
  expect((await page.getByRole("main").boundingBox())!.width).toBe(896);

  const { id } = await createLink(page, "https://nestjs.com/");
  for (const path of [`/links/${id}`, `/links/${id}/aparelhos`]) {
    await page.goto(path);
    await expect(page.getByText(/^Nenhum/)).toBeVisible();
    await expect.poll(width).toBe(896);
    expect((await page.getByRole("main").boundingBox())!.width).toBe(896);
  }

  await page.goto("/conta");
  await expect.poll(width).toBe(896);
  expect((await page.getByRole("main").boundingBox())!.width).toBe(896);
});

for (const [name, width, style] of [
  ["em 320 px", 320, ""],
  ["em 320 px, com o texto em 200%", 320, "html { font-size: 200% }"],
  ["em 1280 px, com o texto em 200%", 1280, "html { font-size: 200% }"],
] as const) {
  for (const [path] of SCREENS) {
    test(`${path} não rola para o lado nem corta nada ${name}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 740 });
      await page.goto(path);
      if (style) await page.addStyleTag({ content: style });
      const button = page.locator("main form button");
      // No cadastro, o botão só envia depois que a página carrega.
      await expect(button).not.toHaveAttribute("disabled");
      await button.press("Enter");
      await expect(
        page.locator("main form [aria-invalid=true]").first(),
      ).toBeVisible();

      const outside = await page.evaluate(() => {
        // O texto pode passar da caixa dele, e por isso também é medido.
        const text = (element: Element) =>
          [...element.childNodes]
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => {
              const range = document.createRange();
              range.selectNode(node);
              return range;
            });
        // Por dentro, a corrente tem textos que só a animação mostra. E o que só
        // o leitor de tela lê não aparece.
        return [...document.querySelectorAll("body :not(svg *, script, .sr-only)")]
          .filter((element) =>
            [element, ...text(element)].some((item) => {
              const { left, right } = item.getBoundingClientRect();
              return left < 0 || right > document.documentElement.clientWidth;
            }),
          )
          .map(({ outerHTML }) => outerHTML);
      });
      expect(outside).toEqual([]);
      // Sem espaço para as duas colunas, o formulário vem antes da frase.
      expect((await page.locator("main form").boundingBox())!.y).toBeLessThan(
        (await page.getByText(TAGLINE).boundingBox())!.y,
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    });
  }
}

test("com a entrada recusada, os dois campos ganham a borda de erro, do mesmo tamanho", async ({
  page,
}) => {
  await page.goto("/entrar");
  const fields = [
    page.getByRole("textbox", { name: "E-mail" }),
    page.getByRole("textbox", { name: "Senha", exact: true }),
  ];
  const sizes = () =>
    Promise.all(
      fields.map(async (field) => {
        const { width, height } = (await field.boundingBox())!;
        return { width, height };
      }),
    );
  const before = await sizes();

  await submit(page, newEmail(), "senha-errada", "Entrar");

  for (const field of fields) {
    await expect(field).toHaveCSS("border-width", "2px");
    await expect(field).toHaveCSS("border-color", "rgb(179, 38, 30)");
  }
  expect(await sizes()).toEqual(before);
});

test("no alto contraste, os botões, os campos e os avisos têm borda", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", colorScheme: "light" });
  await page.goto("/entrar");

  await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveCSS(
    "border-width",
    "1px",
  );
  await submit(page, newEmail(), "senha-errada", "Entrar");

  for (const [element, width] of [
    // Com o erro, a borda do campo fica mais grossa.
    [page.getByRole("textbox", { name: "E-mail" }), "2px"],
    [page.getByRole("button", { name: "Entrar" }), "1px"],
    [page.locator("form").getByRole("alert"), "1px"],
  ] as const) {
    await expect(element).toHaveCSS("border-width", width);
    await expect(element).toHaveCSS("border-style", "solid");
    await expect(element).not.toHaveCSS("border-color", /^rgba|transparent/);
  }
});

test("o botão que ainda não pode enviar continua legível e não reage ao mouse", async ({
  page,
}) => {
  await page.goto("/criar-conta");
  const button = page.getByRole("button", { name: "Criar conta" });
  await expect(button).toHaveAttribute("aria-disabled", "true");

  await button.hover({ force: true });

  await expect(button).toHaveCSS("background-color", "rgb(10, 107, 74)");
  // O axe ignora botões assim. Com menos que isto, o texto fica abaixo de 4,5:1.
  await expect(button).toHaveCSS("opacity", "0.85");
});

test("a URL vira a corrente em 3,6 segundos, e o fim é igual à corrente parada", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/entrar");
  await page.evaluate(() => document.fonts.ready);
  expect(await animations(page)).toEqual([]);
  const still = await page.locator(".chain").screenshot();

  await page.emulateMedia({ reducedMotion: "no-preference" });

  const ends = (await animations(page)).map(({ end }) => end);
  expect(Math.max(...ends)).toBe(3600);
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      animation.pause();
      animation.currentTime = 500;
    }
  });
  expect((await page.locator(".chain").screenshot()).equals(still)).toBe(false);
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) animation.finish();
  });
  expect((await page.locator(".chain").screenshot()).equals(still)).toBe(true);
});

test("abaixo de 960 px, a corrente aparece pronta", async ({ page }) => {
  await page.setViewportSize({ width: 959, height: 740 });
  await page.goto("/entrar");

  await expect(page.locator(".chain")).toBeVisible();
  expect(await animations(page)).toEqual([]);
});

test("só /entrar anima a corrente", async ({ page }) => {
  for (const [path] of SCREENS.slice(1)) {
    await page.goto(path);
    await expect(page.locator(".chain")).toBeVisible();
    expect(await animations(page), path).toEqual([]);
  }
});

test("dá para digitar e entrar durante a animação, e um erro não a repete", async ({
  page,
  request,
}) => {
  const email = await createAccount(request);
  await page.goto("/entrar");
  // Parada no meio: se a tela a criasse de novo, ela voltaria a andar.
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      animation.pause();
      animation.currentTime = 1000;
    }
  });
  const before = await animations(page);
  expect(before.length).toBeGreaterThan(0);

  await submit(page, email, "senha-errada", "Entrar");
  await expect(page.locator("form").getByRole("alert")).toHaveText(REFUSED);
  expect(await animations(page)).toEqual(before);

  await submit(page, email, PASSWORD, "Entrar");
  await expect(page).toHaveURL("/");
});

test("depois de muitas senhas erradas, avisa quanto tempo esperar", async ({
  page,
  request,
}) => {
  const email = await createAccount(request);
  for (let attempt = 1; attempt <= 10; attempt++) {
    const response = await request.post(`${API}/auth/sign-in`, {
      data: { email, password: "senha-errada" },
    });
    expect(response.status()).toBe(401);
  }
  await page.goto("/entrar");

  await submit(page, email, PASSWORD, "Entrar");

  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "Muitas tentativas. Espere 15 minutos e tente de novo.",
  );
  await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveValue(email);
});

for (const path of ["/", "/entrar", "/nao-existe"]) {
  test(`${path} leva os cabeçalhos de segurança`, async ({ request }) => {
    const headers = (await request.get(path)).headers();

    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-powered-by"]).toBeUndefined();
  });
}

// Um cache ou CDN na frente não pode guardar nenhuma das respostas abaixo.
const NOT_STORED = /^(?=.*\bprivate\b)(?=.*\bno-store\b)/;

test("as páginas com dados da conta não ficam em cache", async ({
  page,
  baseURL,
}) => {
  const { email, cookie } = await signIn(page);
  const url = "https://example.com/so-desta-conta";
  const { id } = await createLink(page, url);

  for (const [path, data] of [
    ["/", url],
    ["/conta", email],
    [`/links/${id}`, url],
    [`/links/${id}/aparelhos`, url],
  ]) {
    // Com RSC, a resposta é a da navegação entre páginas.
    for (const [type, rsc] of [
      ["text/html", {}],
      ["text/x-component", { RSC: "1" }],
    ] as const) {
      const response = await fetch(`${baseURL}${path}`, {
        headers: { Cookie: cookie, ...rsc },
      });
      const label = `${path} ${type}`;

      expect(response.headers.get("content-type"), label).toContain(type);
      expect(await response.text(), label).toContain(data);
      expect(response.headers.get("cache-control"), label).toMatch(NOT_STORED);
    }
  }
});

test("os redirecionamentos do login não ficam em cache", async ({
  page,
  baseURL,
}) => {
  const { cookie } = await signIn(page);

  for (const [path, location, headers] of [
    ["/", "/entrar", {}],
    ["/conta", "/entrar", {}],
    ["/links/1", "/entrar", {}],
    ["/links/1/aparelhos", "/entrar", {}],
    ["/conta", "/entrar", { RSC: "1" }],
    ["/entrar", "/", { Cookie: cookie }],
    ["/criar-conta", "/", { Cookie: cookie }],
  ] as [string, string, Record<string, string>][]) {
    const response = await fetch(`${baseURL}${path}`, {
      headers,
      redirect: "manual",
    });

    const label = `${path} ${"RSC" in headers ? "RSC" : "HTML"}`;

    expect(response.status, label).toBe(307);
    expect(response.headers.get("location"), label).toBe(location);
    expect(response.headers.get("cache-control"), label).toMatch(NOT_STORED);
  }
});

test("com a sessão encerrada, a ida para /entrar também não fica em cache", async ({
  baseURL,
}) => {
  // O proxy deixa passar, porque o cookie existe: quem redireciona é a página.
  const Cookie = "__Host-sid=sessao-encerrada";

  for (const rsc of [false, true]) {
    const response = await fetch(`${baseURL}/conta`, {
      headers: rsc ? { Cookie, RSC: "1" } : { Cookie },
    });
    const label = rsc ? "RSC" : "HTML";

    expect(await response.text(), label).toContain("NEXT_REDIRECT;replace;/entrar");
    expect(response.headers.get("cache-control"), label).toMatch(NOT_STORED);
  }
});

test("ao criar conta, mostra o que a API recusou", async ({
  page,
  request,
}) => {
  const alert = page.locator("form").getByRole("alert");
  await page.goto("/criar-conta");

  // As regras da tela não falam do máximo de 128 caracteres.
  await submit(page, "pessoa@exemplo.com", PASSWORD.padEnd(129, "x"), "Criar conta");
  await expect(alert).toContainText("Senha: deve ter de 12 a 128 caracteres.");
  await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveValue(
    "pessoa@exemplo.com",
  );

  // Com um e-mail que já tem conta, a tela mostra o mesmo aviso de um novo.
  const email = await createAccount(request);
  await submit(page, email, PASSWORD, "Criar conta");
  await expect(
    page.getByText(`Enviamos uma mensagem para ${email}.`),
  ).toBeVisible();
  await expect(alert).toHaveCount(0);
});

test("ao entrar, mostra todos os erros que a API devolveu", async ({ page }) => {
  await page.goto("/entrar");

  await submit(page, "ana", "", "Entrar");

  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "E-mail: deve ser um e-mail válido. Senha: é obrigatória.",
  );
  await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveValue("ana");
});

test("uma senha muito comum é recusada pela API, com o motivo", async ({
  page,
}) => {
  const password = page.getByRole("textbox", { name: "Senha", exact: true });
  await page.goto("/criar-conta");
  await expect(password).toHaveAccessibleDescription(
    /Pode ter espaços.* 12 caracteres.*letra maiúscula.*letra minúscula.*número.*caractere especial.*partes do seu e-mail$/,
  );

  // E-mail fixo: um sorteado poderia ter números iguais aos da senha.
  await submit(page, "pessoa@exemplo.com", "Senha@123456", "Criar conta");

  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "Senha: é fácil de adivinhar, escolha uma menos comum.",
  );
  await expect(password).toHaveAttribute("aria-invalid", "true");
  // A senha volta vazia, então as regras e o botão voltam ao começo.
  await expect(password).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Criar conta" }),
  ).toBeDisabled();
});

test("o erro fica ligado só ao campo que precisa de correção", async ({
  page,
}) => {
  const email = page.getByRole("textbox", { name: "E-mail" });
  const password = page.getByRole("textbox", { name: "Senha", exact: true });
  await page.goto("/criar-conta");

  await submit(page, "pessoa@exemplo.com", "Senha@123456", "Criar conta");
  await expect(password).toHaveAttribute("aria-invalid", "true");
  await expect(password).toHaveAccessibleDescription(/fácil de adivinhar/);
  await password.fill(PASSWORD);
  await expect(password).not.toHaveAttribute("aria-invalid");
  await expect(page.locator("form").getByRole("alert")).toHaveCount(0);
  await expect(email).not.toHaveAttribute("aria-invalid");
  await expect(email).toHaveAccessibleDescription("");

  await page.goto("/entrar");
  await submit(page, newEmail(), "", "Entrar");
  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "Senha: é obrigatória.",
  );
});

test("um e-mail que só a API recusa mostra o erro no campo, até ele mudar", { tag: "@sem-api" }, async ({
  page,
}) => {
  const email = page.getByRole("textbox", { name: "E-mail" });
  const password = page.getByRole("textbox", { name: "Senha", exact: true });
  const fake = await fakeApi(() => ({
    status: 400,
    body: { message: ["email: deve ser um e-mail válido"] },
  }));
  try {
    await page.goto(`${WEB_SEM_API}/criar-conta`);
    await submit(page, "pessoa@exemplo.com", PASSWORD, "Criar conta");
    await expect(email).toHaveAttribute("aria-invalid", "true");
  } finally {
    fake.close();
  }
  await expect(email).toHaveAccessibleDescription(/^E-mail: deve ser/);
  await expect(password).not.toHaveAttribute("aria-invalid");
  await expect(page.getByText("E-mail válido", { exact: true })).toHaveCount(0);
  // Senão, o leitor de tela leria as regras junto com o erro.
  await expect(page.getByText(/regras da senha cumpridas/)).toHaveCount(0);
  await email.fill(newEmail());
  await expect(email).not.toHaveAttribute("aria-invalid");
  await expect(page.getByText("E-mail válido")).toBeVisible();
  await expect(page.locator("form").getByRole("alert")).toHaveCount(0);
});

test("com a API fora do ar, avisa e mantém o e-mail", { tag: "@sem-api" }, async ({ page }) => {
  await page.goto(`${WEB_SEM_API}/entrar`);

  await submit(page, "ana@exemplo.com", PASSWORD, "Entrar");

  await expect(page.locator("form").getByRole("alert")).toContainText(
    "Não foi possível entrar",
  );
  await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveValue(
    "ana@exemplo.com",
  );
  await expect(
    page.getByRole("textbox", { name: "E-mail" }),
  ).not.toHaveAttribute("aria-invalid");

  await page.goto(`${WEB_SEM_API}/criar-conta`);
  await submit(page, "ana@exemplo.com", PASSWORD, "Criar conta");
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "Não foi possível criar a conta",
  );
});

test("ao criar conta, mostra o aviso de muitas tentativas", { tag: "@sem-api" }, async ({
  page,
}) => {
  const message = "Muitas tentativas. Espere 15 minutos e tente de novo";
  const fake = await fakeApi(() => ({ status: 429, body: { message } }));
  try {
    await page.goto(`${WEB_SEM_API}/criar-conta`);
    await submit(page, "pessoa@exemplo.com", PASSWORD, "Criar conta");
    await expect(page.locator("form").getByRole("alert")).toHaveText(`${message}.`);
  } finally {
    fake.close();
  }
});

test("ao entrar, a API recebe o endereço de quem acessa", { tag: "@sem-api" }, async ({
  page,
}) => {
  const received: unknown[] = [];
  const fake = await fakeApi(({ headers }) => {
    received.push(headers["x-forwarded-for"]);
    return { status: 401, body: { message: "E-mail ou senha incorretos" } };
  });
  try {
    // Em produção, quem informa o endereço é o servidor na frente do Next.js.
    await page.setExtraHTTPHeaders({ "X-Forwarded-For": "203.0.113.7" });
    await page.goto(`${WEB_SEM_API}/entrar`);
    await submit(page, "ana@exemplo.com", PASSWORD, "Entrar");
    await expect(page.locator("form").getByRole("alert")).toBeVisible();
  } finally {
    fake.close();
  }

  expect(received).toEqual(["203.0.113.7"]);
});

test("só o cookie de sessão passa entre o navegador e a API", { tag: "@sem-api" }, async ({
  page,
}) => {
  const received: (string | undefined)[] = [];
  const fake = await fakeApi(({ url, headers }) => {
    received.push(headers.cookie);
    if (url === "/links") return { body: onlyPage() };
    return {
      headers: {
        "Set-Cookie": [
          "__Host-sid=da-api; Max-Age=60; Path=/; HttpOnly; Secure; SameSite=Lax",
          "rastreio=1; Path=/",
        ],
      },
      body: { id: 1, email: "ana@exemplo.com" },
    };
  });
  try {
    await page.context().addCookies([
      { name: "outro", value: "segredo", url: WEB_SEM_API },
    ]);
    await page.goto(`${WEB_SEM_API}/entrar`);
    await submit(page, "ana@exemplo.com", PASSWORD, "Entrar");
    await expect(page.getByText("ana@exemplo.com")).toBeVisible();
  } finally {
    fake.close();
  }

  expect(new Set(received)).toEqual(new Set([undefined, "__Host-sid=da-api"]));
  const names = (await page.context().cookies()).map(({ name }) => name);
  expect(names.sort()).toEqual(["__Host-sid", "outro"]);
});

test("sem login, a lista leva para a página de entrar", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL("/entrar");
  await expect(
    page.getByRole("heading", { name: "Entrar no linkurto" }),
  ).toBeVisible();
});

test("sem login, a página de links nem chega ao navegador", async ({
  request,
}) => {
  const response = await request.get("/", { maxRedirects: 0 });

  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe("/entrar");
});

for (const path of ["/entrar", "/criar-conta"]) {
  test(`com login, ${path} leva para os links`, async ({ page }) => {
    const { email } = await signIn(page);

    await page.goto(path);

    await expect(page).toHaveURL("/");
    await expect(page.getByText(email)).toBeVisible();
  });
}

test("se o cookie vencer com a lista aberta, criar um link leva para a página de entrar", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/");
  await expect(emptyList(page)).toBeVisible();
  await page.context().clearCookies();

  await page.getByLabel("URL para encurtar").fill("https://nextjs.org/");
  await page.getByRole("button", { name: "Encurtar" }).click();

  await expect(page).toHaveURL("/entrar");
  await expect(
    page.getByRole("heading", { name: "Entrar no linkurto" }),
  ).toBeVisible();
});

test("cada pessoa vê só os próprios links", async ({ page, request }) => {
  await signIn(page);
  await createLink(page, "https://nestjs.com/");
  await page.goto("/");
  await expect(page.getByRole("listitem")).toContainText("https://nestjs.com/");
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/entrar");

  await submit(page, await createAccount(request), PASSWORD, "Entrar");

  await expect(emptyList(page)).toBeVisible();
  expect(await page.content()).not.toContain("https://nestjs.com/");
});

for (const [action, act] of [
  ["abrir a lista", (page: Page) => page.reload()],
  [
    "criar um link",
    async (page: Page) => {
      await page.getByLabel("URL para encurtar").fill("https://nextjs.org/");
      await page.getByRole("button", { name: "Encurtar" }).click();
    },
  ],
  [
    "excluir um link",
    async (page: Page) => {
      await page.getByRole("button", { name: /^Excluir/ }).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Excluir" })
        .click();
    },
  ],
] as const) {
  test(`com a sessão encerrada, ${action} leva para a página de entrar`, async ({
    page,
  }) => {
    await signIn(page);
    await createLink(page, "https://nestjs.com/");
    await page.goto("/");
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await api(page, "/auth/sign-out", { method: "POST" });

    await act(page);

    await expect(page).toHaveURL("/entrar");
    await expect(
      page.getByRole("heading", { name: "Entrar no linkurto" }),
    ).toBeVisible();
  });
}

const openAccount = (page: Page, email: string) =>
  page.getByRole("link", { name: email }).click();

for (const [how, leave] of [
  [
    "a sessão foi encerrada e a pessoa troca de página",
    async (page: Page, email: string) => {
      await api(page, "/auth/sign-out", { method: "POST" });
      await openAccount(page, email);
    },
  ],
  [
    "o cookie venceu e a pessoa troca de página",
    async (page: Page, email: string) => {
      await page.context().clearCookies();
      await openAccount(page, email);
    },
  ],
  [
    "a sessão foi encerrada e a pessoa exclui um link",
    async (page: Page) => {
      await api(page, "/auth/sign-out", { method: "POST" });
      await page.getByRole("button", { name: /^Excluir/ }).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Excluir" })
        .click();
    },
  ],
] as const) {
  test(`o botão voltar não mostra os dados quando ${how}`, async ({ page }) => {
    const { email } = await signIn(page);
    const { id, code } = await createLink(page, "https://nestjs.com/");
    await page.goto(`/links/${id}`);
    await page.getByRole("link", { name: /Voltar/ }).click();
    await expect(page.getByRole("listitem")).toContainText(`/${code}`);

    await leave(page, email);

    await signInPageReloaded(page);
    await expect(
      page.getByRole("heading", { name: "Entrar no linkurto" }),
    ).toBeVisible();
    // O Next.js guarda escondidas as páginas visitadas.
    expect(await page.content()).not.toContain(email);
    await page.goBack();
    await signInPageReloaded(page);
    await expect(
      page.getByRole("heading", { name: "Entrar no linkurto" }),
    ).toBeVisible();
    expect(await page.content()).not.toContain(email);
    expect(await page.content()).not.toContain(code);
  });
}

/**
 * O React espera até 300 ms para revelar cada <Suspense> da página, com a função
 * $RV. Aqui, a espera do layout de /links/:id não acaba até revealLayout.
 */
const holdLayout = (page: Page) =>
  page.addInitScript(() => {
    if (!location.pathname.startsWith("/links/")) return;
    type Reveal = (boundaries: Element[]) => void;
    const target = window as unknown as { $RV: Reveal; reveal?: () => void };
    let original: Reveal;
    Object.defineProperty(target, "$RV", {
      set: (reveal: Reveal) => (original = reveal),
      get: () => (boundaries: Element[]) => {
        target.reveal = () => original(boundaries);
      },
    });
  });

/** Falha se nada estava esperando: o teste não provaria nada. */
const layoutHeld = (page: Page) =>
  page.waitForFunction(() => "reveal" in window);

test("sair da primeira página antes de o layout começar também não deixa os dados no botão voltar", async ({
  page,
}) => {
  await holdLayout(page);
  const { email } = await signIn(page);
  const { id, code } = await createLink(page, "https://nestjs.com/");
  await page.goto(`/links/${id}`);
  await layoutHeld(page);
  await page.getByRole("link", { name: /Voltar/ }).click();
  await expect(page.getByRole("listitem")).toContainText(`/${code}`);
  await api(page, "/auth/sign-out", { method: "POST" });

  await openAccount(page, email);

  await signInPageReloaded(page);
  await page.goBack();
  await signInPageReloaded(page);
  await expect(
    page.getByRole("heading", { name: "Entrar no linkurto" }),
  ).toBeVisible();
  expect(await page.content()).not.toContain(email);
  expect(await page.content()).not.toContain(code);
});

test("quando a sessão acaba, /entrar recarrega uma vez só e o teclado segue no lugar", async ({
  page,
}) => {
  const { email } = await signIn(page);
  await page.goto("/");
  await expect(emptyList(page)).toBeVisible();
  await api(page, "/auth/sign-out", { method: "POST" });
  const loads: string[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest()) {
      loads.push(new URL(request.url()).pathname);
    }
  });

  await openAccount(page, email);
  await signInPageReloaded(page);
  await page.waitForLoadState("networkidle");

  await expect(page).toHaveTitle("Entrar · linkurto");
  // O foco começa no topo, como em qualquer página aberta do zero.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("textbox", { name: "E-mail" })).toBeFocused();
  expect(loads).toEqual(["/entrar"]);
});

for (const [path, requests] of [
  ["/entrar", ["/entrar"]],
  // Sem o cookie, a resposta de "/" já manda para "/entrar".
  ["/", ["/", "/entrar"]],
] as const) {
  test(`sem sessão antes, abrir ${path} não recarrega /entrar`, async ({ page }) => {
    const loads: string[] = [];
    page.on("request", (request) => {
      if (request.isNavigationRequest()) {
        loads.push(new URL(request.url()).pathname);
      }
    });

    await page.goto(path);
    await expect(page).toHaveURL("/entrar");
    await page.getByRole("link", { name: "Criar conta" }).click();
    await expect(page).toHaveURL("/criar-conta");
    await page.getByRole("link", { name: "Entrar" }).click();
    await expect(
      page.getByRole("heading", { name: "Entrar no linkurto" }),
    ).toBeFocused();
    // Mais uma troca: uma recarga indevida já teria aparecido.
    await page.getByRole("link", { name: "Criar conta" }).click();
    await expect(
      page.getByRole("heading", { name: "Criar conta no linkurto" }),
    ).toBeFocused();

    expect(loads).toEqual(requests);
  });
}

for (const [when, late] of [
  ["", false],
  [", mesmo sem o layout ter começado", true],
] as const) {
  test(`voltar antes de /entrar terminar de recarregar também não mostra os dados${when}`, async ({
    page,
  }) => {
    if (late) await holdLayout(page);
    const { email } = await signIn(page);
    const { id } = await createLink(page, "https://nestjs.com/");
    await page.goto(`/links/${id}`);
    if (late) await layoutHeld(page);
    await page.getByRole("link", { name: /Voltar/ }).click();
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await api(page, "/auth/sign-out", { method: "POST" });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let reloads = 0;
    await page.route("**/entrar", async (route) => {
      if (route.request().isNavigationRequest()) {
        reloads++;
        await held;
      }
      // O navegador pode já ter desistido deste pedido.
      await route.continue().catch(() => undefined);
    });
    // Com uma recarga pendente, o Playwright não consegue ler a página. Então ela
    // mesma confere, a cada quadro, o que mostra depois de sair de /entrar.
    const shown: string[] = [];
    page.on("console", (message) => {
      if (message.text().startsWith("e-mail")) shown.push(message.text());
    });
    await page.evaluate((email) => {
      let left = false;
      let last: boolean | undefined;
      const check = () => {
        if (location.pathname === "/entrar") left = true;
        else if (left) {
          const visible = [...document.links].some(
            (link) => link.textContent.includes(email) && link.checkVisibility(),
          );
          if (visible !== last) {
            console.log(visible ? "e-mail visível" : "e-mail escondido");
          }
          last = visible;
        }
        requestAnimationFrame(check);
      };
      check();
    }, email);
    await openAccount(page, email);
    await expect.poll(() => reloads).toBe(1);

    // Como o botão do navegador: page.goBack() esperaria a recarga.
    const browser = await page.context().newCDPSession(page);
    const { currentIndex, entries } = await browser.send(
      "Page.getNavigationHistory",
    );
    await browser.send("Page.navigateToHistoryEntry", {
      entryId: entries[currentIndex - 1].id,
    });

    await expect.poll(() => shown).toEqual(["e-mail escondido"]);
    await expect.poll(() => reloads).toBe(2);
    release();
    await signInPageReloaded(page);
    expect(await page.content()).not.toContain(email);
  });
}
