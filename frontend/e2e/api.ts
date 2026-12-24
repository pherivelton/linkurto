import { expect, type APIRequestContext } from "@playwright/test";
import { API } from "../playwright.config";

export async function createLink(request: APIRequestContext, url: string) {
  const response = await request.post(`${API}/links`, { data: { url } });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: number; code: string };
}

export async function deleteAllLinks(request: APIRequestContext) {
  const links = await (await request.get(`${API}/links`)).json();
  for (const { id } of links) await request.delete(`${API}/links/${id}`);
}
