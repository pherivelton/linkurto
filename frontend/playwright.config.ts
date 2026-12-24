import { defineConfig, devices } from "@playwright/test";

const DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgres://encurtador:encurtador@localhost:5432/encurtador_test";

// Os testes apagam os links do banco; isto protege o de desenvolvimento.
if (!new URL(DATABASE_URL).pathname.endsWith("_test")) {
  throw new Error('O banco de TEST_DATABASE_URL precisa terminar em "_test".');
}

// Portas próprias, para rodar junto com o ambiente de desenvolvimento.
const WEB = "http://localhost:3100";
const API = "http://localhost:3101";

export default defineConfig({
  testDir: "./e2e",
  // Todos os testes usam o mesmo banco, então rodam um de cada vez.
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: WEB,
    locale: "pt-BR",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node dist/main",
      cwd: "../backend",
      url: `${API}/links`,
      env: { PORT: "3101", DATABASE_URL },
    },
    {
      command: "npx next start -p 3100",
      url: WEB,
      env: { API_URL: API },
    },
  ],
});
