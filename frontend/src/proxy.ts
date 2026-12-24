import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/api";

/**
 * Sem cookie de sessão, vai para a página de entrar antes de a lista ser
 * enviada; senão, ela aparece por um instante. Quem protege os dados é a API.
 */
export function proxy(request: NextRequest) {
  // Só GET: uma Server Action é um POST, e ela mesma trata a falta de login.
  if (request.method === "GET" && !request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/entrar", request.url));
  }
}

export const config = { matcher: "/" };
