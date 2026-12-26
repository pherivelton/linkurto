import { NextResponse, type NextRequest } from "next/server";
import { isSignedIn, SESSION_COOKIE } from "@/lib/api";

/**
 * Leva cada pessoa para a página certa antes de a outra ser enviada; senão,
 * ela aparece por um instante. Quem protege os dados é a API.
 */
export async function proxy(request: NextRequest) {
  // Só GET: uma Server Action é um POST, e ela mesma trata a falta de login.
  if (request.method !== "GET") return;
  const hasCookie = request.cookies.has(SESSION_COOKIE);

  const { pathname } = request.nextUrl;

  if (
    pathname === "/" ||
    pathname === "/conta" ||
    pathname.startsWith("/links/")
  ) {
    if (!hasCookie) return NextResponse.redirect(new URL("/entrar", request.url));
    return;
  }
  // Só o cookie não basta: com a sessão já encerrada, "/" e "/entrar"
  // mandariam uma para a outra sem parar.
  if (hasCookie && (await isSignedIn())) {
    return NextResponse.redirect(new URL("/", request.url));
  }
}

export const config = { matcher: ["/", "/conta", "/links/:path*", "/entrar", "/criar-conta"] };
