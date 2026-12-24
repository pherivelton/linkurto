// Usado só no servidor do Next.js: o navegador nunca fala direto com a API.
const API_URL = process.env.API_URL ?? "http://localhost:3001";

export type Link = {
  id: number;
  code: string;
  url: string;
  clicks: number;
  createdAt: string;
};

export async function listLinks(): Promise<Link[]> {
  const response = await fetch(`${API_URL}/links`);
  if (!response.ok) {
    throw new Error(`GET /links respondeu ${response.status}`);
  }
  return response.json();
}

export function shortUrl(code: string): string {
  return `${API_URL}/${code}`;
}

export type CreateLinkResult = { link: Link } | { error: string };

/** Devolve o erro em vez de lançar, porque ele é mostrado junto do campo. */
export async function createLink(url: string): Promise<CreateLinkResult> {
  try {
    const response = await fetch(`${API_URL}/links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    if (response.ok) return { link: await response.json() };
    if (response.status === 400) {
      const { message } = (await response.json()) as { message: string[] };
      return { error: message.map(readableMessage).join(" ") };
    }
    console.error(`POST /links respondeu ${response.status}`);
  } catch (error) {
    console.error(error);
  }
  return {
    error:
      "Não foi possível criar o link. Confira se o backend está no ar e tente de novo.",
  };
}

/** Diz se o link não existe mais, mesmo que outra aba já o tenha excluído. */
export async function deleteLink(id: number): Promise<boolean> {
  try {
    // Number: o id chega do navegador e não pode mudar o caminho da URL.
    const response = await fetch(`${API_URL}/links/${Number(id)}`, {
      method: "DELETE",
    });
    if (response.ok || response.status === 404) return true;
    console.error(`DELETE /links respondeu ${response.status}`);
  } catch (error) {
    console.error(error);
  }
  return false;
}

/** "url: deve ser..." vira "Deve ser...". */
function readableMessage(message: string): string {
  const text = message.replace(/^\w+: /, "");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}
