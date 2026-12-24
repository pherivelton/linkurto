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
