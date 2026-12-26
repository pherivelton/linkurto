import { randomInt, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { createServer, type IncomingMessage } from "node:http";
import { join } from "node:path";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { API, API_FORA_DO_AR } from "../playwright.config";

export const PASSWORD = "Senha-de-teste-1";

/** Os testes não apagam contas, então cada um usa um e-mail novo. */
export const newEmail = () => `pessoa-${randomUUID()}@exemplo.com`;

/** Cada conta vem de um endereço, para os testes não baterem no limite da API. */
export const newAddress = () => ({
  "X-Forwarded-For": `198.18.${randomInt(256)}.${randomInt(256)}`,
});

export async function createAccount(request: APIRequestContext) {
  const email = newEmail();
  const response = await request.post(`${API}/auth/sign-up`, {
    headers: newAddress(),
    data: { email, password: PASSWORD },
  });
  expect(response.status()).toBe(201);
  return email;
}

/** Entra sem passar pela tela, para os testes que não são de login. */
export async function signIn(page: Page) {
  const email = newEmail();
  const response = await fetch(`${API}/auth/sign-up`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...newAddress() },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const [name, value] = response.headers
    .getSetCookie()[0]
    .split(";")[0]
    .split("=");
  await page.context().addCookies([
    { name, value, domain: "localhost", path: "/", secure: true, httpOnly: true },
  ]);
  return { email, cookie: `${name}=${value}` };
}

const MAILS = join(__dirname, "../../backend/var/mail");
// O nome de cada arquivo começa com a hora do envio, neste formato.
const startedAt = new Date().toISOString().replace(/[:.]/g, "-");
const read = new Set<string>();

/** Espera o próximo e-mail para este endereço e devolve o link dele. */
export async function linkSentTo(email: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(async () => {
      const files = await readdir(MAILS).catch(() => []);
      for (const file of files.filter((name) => name > startedAt)) {
        if (link || read.has(file)) continue;
        const mail = await readFile(join(MAILS, file), "utf8");
        if (!mail.includes(`To: ${email}\r\n`)) continue;
        // As linhas longas vêm partidas com "=" no fim.
        const text = mail.replaceAll("=\r\n", "");
        link = /http:\/\/\S+#[\w-]{43}/.exec(text)?.[0];
        if (link) read.add(file);
      }
      return link;
    })
    .toBeDefined();
  return link!;
}

/** Pede o link direto à API, para os testes da página que ele abre. */
export async function askForLink(email: string): Promise<string> {
  const response = await fetch(`${API}/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...newAddress() },
    body: JSON.stringify({ email }),
  });
  expect(response.status).toBe(202);
  return linkSentTo(email);
}

/** Sobe uma API de mentira no endereço que o WEB_SEM_API usa. */
export async function fakeApi(
  reply: (request: IncomingMessage) => {
    status?: number;
    headers?: Record<string, string | string[]>;
    body?: unknown;
  },
) {
  const server = createServer((request, response) => {
    const { status = 200, headers, body } = reply(request);
    response
      .writeHead(status, { "Content-Type": "application/json", ...headers })
      .end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) =>
    server.listen(Number(new URL(API_FORA_DO_AR).port), "127.0.0.1", resolve),
  );
  return {
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}

/** Chama a API com a sessão de quem está logado na página. */
export async function api(page: Page, path: string, init?: RequestInit) {
  const cookies = await page.context().cookies();
  const Cookie = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  return fetch(`${API}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Cookie },
  });
}

export async function createLink(
  page: Page,
  url: string,
  options?: { code?: string; expiresAt?: string },
) {
  const response = await api(page, "/links", {
    method: "POST",
    body: JSON.stringify({ url, ...options }),
  });
  expect(response.status).toBe(201);
  return (await response.json()) as { id: number; code: string };
}

/** A API não aceita uma validade no passado, então espera o link expirar. */
export async function createExpiredLink(page: Page) {
  const expiresAt = new Date(Date.now() + 1000).toISOString();
  const link = await createLink(page, "https://nestjs.com/", { expiresAt });
  await expect
    .poll(async () => (await fetch(`${API}/${link.code}`, { method: "HEAD", redirect: "manual" })).status)
    .toBe(410);
  return link;
}

/**
 * O aviso de lista vazia. Procurado dentro da região porque o Next.js entrega a
 * lista em um bloco escondido, fora dela, e às vezes sobra uma cópia lá.
 */
export const emptyList = (page: Page) =>
  page
    .getByRole("region", { name: "Seus links" })
    .getByText("Você ainda não tem links.");
