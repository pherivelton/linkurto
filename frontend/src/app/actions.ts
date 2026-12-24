"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createLink, deleteLink, shortUrl, signIn, signOut } from "@/lib/api";

export type AuthState = {
  /** O que volta para o campo. A senha nunca volta. */
  email: string;
  error?: string;
  /** Os campos que o erro pede para corrigir. */
  invalidFields?: string[];
};

export async function signInAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  return authenticate("/auth/sign-in", formData);
}

export async function signUpAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  return authenticate("/auth/sign-up", formData);
}

async function authenticate(
  path: "/auth/sign-in" | "/auth/sign-up",
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const result = await signIn(path, email, password);
  if ("error" in result) return { email, ...result };
  redirect("/");
}

export async function signOutAction(): Promise<void> {
  await signOut();
}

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
  return { url: "", created: shortUrl(result.data.code) };
}

export async function deleteLinkAction(
  id: number,
): Promise<{ error: string } | undefined> {
  if (!(await deleteLink(id))) {
    return {
      error:
        "Não foi possível excluir o link. Confira se o backend está no ar e tente de novo.",
    };
  }
  refresh();
}
