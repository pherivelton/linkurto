import { expect, test } from "@playwright/test";

for (const [colorScheme, background, muted] of [
  ["light", "rgb(255, 255, 255)", "rgb(75, 97, 88)"],
  ["dark", "rgb(16, 26, 22)", "rgb(165, 187, 177)"],
] as const) {
  test(`um endereço que não existe avisa e leva de volta, no tema ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 1600, height: 900 });

    const response = await page.goto("/nao-existe");

    expect(response?.status()).toBe(404);
    await expect(page).toHaveTitle("Página não encontrada · linkurto");
    const title = page.getByRole("heading", {
      level: 1,
      name: "Página não encontrada",
    });
    await expect(title).toHaveCSS("font-size", "28px");
    // No celular com a letra grande, a palavra não cabe na linha.
    await expect(title).toHaveCSS("hyphens", "auto");
    await expect(page.getByText(/^Confira se o endereço/)).toHaveCSS("color", muted);
    // A tela padrão do Next.js troca o fundo do site.
    await expect(page.locator("body")).toHaveCSS("background-color", background);
    for (const role of ["main", "contentinfo"] as const)
      expect((await page.getByRole(role).boundingBox())!.width).toBe(672);

    await page.getByRole("link", { name: "Voltar para seus links" }).click();
    await expect(page).toHaveURL("/entrar");
  });
}
