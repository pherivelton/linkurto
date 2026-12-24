// Usado só no servidor do Next.js: o navegador nunca fala direto com a API.
import { cookies } from "next/headers";

const API_URL = process.env.API_URL ?? "http://localhost:3001";
const SESSION_COOKIE = "__Host-sid";

export type Account = { id: number; email: string };

export type Link = {
  id: number;
  code: string;
  url: string;
  clicks: number;
  createdAt: string;
};

/** O erro é devolvido, e não lançado, quando é mostrado junto do formulário. */
export type Result<T> = { data: T } | { error: string };

/** Quem está logado, ou null. */
export async function getAccount(): Promise<Account | null> {
  const response = await request("/auth/me");
  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error(`GET /auth/me respondeu ${response.status}`);
  }
  return response.json();
}

export async function signIn(
  path: "/auth/sign-in" | "/auth/sign-up",
  email: string,
  password: string,
): Promise<Result<Account>> {
  return post(path, { email, password }, "Não foi possível entrar.", (response) =>
    saveSession(response),
  );
}

export async function signOut(): Promise<void> {
  const response = await request("/auth/sign-out", { method: "POST" });
  // 401: a sessão já tinha acabado, e só falta apagar o cookie.
  if (!response.ok && response.status !== 401) {
    throw new Error(`POST /auth/sign-out respondeu ${response.status}`);
  }
  await setSessionCookie("", 0);
}

export async function listLinks(): Promise<Link[]> {
  const response = await request("/links");
  if (!response.ok) {
    throw new Error(`GET /links respondeu ${response.status}`);
  }
  return response.json();
}

export function shortUrl(code: string): string {
  return `${API_URL}/${code}`;
}

export function createLink(url: string): Promise<Result<Link>> {
  return post("/links", { url }, "Não foi possível criar o link.");
}

/** Diz se o link não existe mais, mesmo que outra aba já o tenha excluído. */
export async function deleteLink(id: number): Promise<boolean> {
  try {
    // Number: o id chega do navegador e não pode mudar o caminho da URL.
    const response = await request(`/links/${Number(id)}`, {
      method: "DELETE",
    });
    if (response.ok || response.status === 404) return true;
    console.error(`DELETE /links respondeu ${response.status}`);
  } catch (error) {
    console.error(error);
  }
  return false;
}

/** Repassa à API o cookie de sessão do navegador, e nenhum outro. */
async function request(path: string, init?: RequestInit): Promise<Response> {
  const session = (await cookies()).get(SESSION_COOKIE);
  const headers = new Headers(init?.headers);
  if (session) {
    headers.set(
      "Cookie",
      `${SESSION_COOKIE}=${encodeURIComponent(session.value)}`,
    );
  }
  return fetch(`${API_URL}${path}`, { ...init, headers });
}

async function post<T>(
  path: string,
  body: object,
  failure: string,
  onSuccess?: (response: Response) => Promise<void>,
): Promise<Result<T>> {
  try {
    const response = await request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      await onSuccess?.(response);
      return { data: await response.json() };
    }
    if ([400, 401, 409].includes(response.status)) {
      const { message } = (await response.json()) as {
        message: string | string[];
      };
      return { error: [message].flat().map(readableMessage).join(" ") };
    }
    console.error(`POST ${path} respondeu ${response.status}`);
  } catch (error) {
    console.error(error);
  }
  return {
    error: `${failure} Confira se o backend está no ar e tente de novo.`,
  };
}

/** Copia para o navegador o cookie de sessão que a API criou. */
async function saveSession(response: Response): Promise<void> {
  for (const cookie of response.headers.getSetCookie()) {
    const [, value, maxAge] =
      /^__Host-sid=([^;]+);.*Max-Age=(\d+)/.exec(cookie) ?? [];
    if (value) return setSessionCookie(value, Number(maxAge));
  }
  throw new Error("A API não criou o cookie de sessão");
}

// cookies().delete() não serve: sem "secure", o navegador ignora o pedido
// quando o nome do cookie começa com "__Host-".
async function setSessionCookie(value: string, maxAge: number): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, value, {
    maxAge,
    path: "/",
    httpOnly: true,
    secure: true,
    sameSite: "lax",
  });
}

const FIELD_LABELS: Record<string, string> = {
  email: "E-mail: ",
  password: "Senha: ",
};

/** "url: deve ser..." vira "Deve ser...", e "email: ..." vira "E-mail: ...". */
function readableMessage(message: string): string {
  const text = message.replace(
    /^(\w+): /,
    (_, field: string) => FIELD_LABELS[field] ?? "",
  );
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}
