"use server";

import { refresh } from "next/cache";
import { createLink, shortUrl } from "@/lib/api";

export type CreateLinkState = {
  /** O que volta para o campo: a URL digitada, ou vazio depois de criar. */
  url: string;
  error?: string;
  created?: string;
};

export async function createLinkAction(
  _previous: CreateLinkState,
  formData: FormData,
): Promise<CreateLinkState> {
  const url = String(formData.get("url") ?? "");
  const result = await createLink(url);
  if ("error" in result) return { url, error: result.error };

  refresh();
  return { url: "", created: shortUrl(result.link.code) };
}
