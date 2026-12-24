import { networkInterfaces } from "node:os";
import { expect, test } from "@playwright/test";
import { API } from "../playwright.config";

test("a tela e a API não atendem pela rede, só neste computador", async ({
  baseURL,
}) => {
  const addresses = Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .filter(({ family, internal }) => family === "IPv4" && !internal);
  // Sem rede, o teste passaria sem conferir nada.
  expect(addresses).not.toEqual([]);

  const urls = [baseURL!, API].flatMap((url) =>
    addresses.map(({ address }) => `http://${address}:${new URL(url).port}`),
  );
  const answered = await Promise.all(
    urls.map((url) =>
      fetch(url).then(
        () => true,
        () => false,
      ),
    ),
  );
  expect(urls.filter((_, index) => answered[index])).toEqual([]);
});
