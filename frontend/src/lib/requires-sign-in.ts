/** As páginas que mostram dados de quem está logado. */
export const requiresSignIn = (pathname: string) =>
  pathname === "/" || pathname === "/conta" || pathname.startsWith("/links/");
