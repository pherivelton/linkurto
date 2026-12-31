import { NextResponse, type NextRequest } from "next/server";
import { isSignedIn, SESSION_COOKIE } from "@/lib/api";
import { requiresSignIn } from "@/lib/requires-sign-in";

/**
 * Leva cada pessoa para a página certa antes de a outra ser enviada; senão,
 * ela aparece por um instante. Quem protege os dados é a API.
 */
export async function proxy(request: NextRequest) {
  // Só GET: uma Server Action é um POST, e ela mesma trata a falta de login.
  if (request.method !== "GET") return;
  const hasCookie = request.cookies.has(SESSION_COOKIE);

  const { pathname } = request.nextUrl;

  if (requiresSignIn(pathname)) {
    if (!hasCookie) return redirectTo("/entrar", request);
    return;
  }
  // Só o cookie não basta: com a sessão já encerrada, "/" e "/entrar"
  // mandariam uma para a outra sem parar.
  if (hasCookie && (await isSignedIn())) {
    return redirectTo("/", request);
  }
}

// O destino depende do login: guardado em um cache, ele iria para outra pessoa.
function redirectTo(path: string, request: NextRequest) {
  return NextResponse.redirect(new URL(path, request.url), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export const config = { matcher: ["/", "/conta", "/links/:path*", "/entrar", "/criar-conta"] };
