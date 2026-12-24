<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Convenções do projeto

- **API:** só o servidor do Next.js fala com o backend, por `src/lib/api.ts` e pela variável `API_URL`. O navegador nunca chama a API, por isso ela não libera CORS.
- **Mudanças de dados:** Server Actions em `src/app/actions.ts`, que chamam `refresh()` para atualizar a lista. O que chega nelas vem do navegador e não é confiável.
- **Dados sem cache:** com `cacheComponents` ligado, o que busca dados fica dentro de um `<Suspense>`, ou o build falha.
- **Validação:** quem valida é a API, e a tela mostra a mensagem dela.
- **Avisos:** o elemento com `role="status"` fica sempre na página e só o texto muda. Para esconder o vazio, use `empty:sr-only`, e não `empty:hidden`, que faz o leitor de tela perder o aviso.
- **Testes:** `npm run test:e2e` compila tudo e sobe o backend e o frontend nas portas 3100 a 3103, com o banco `encurtador_test`. Pode rodar junto com o ambiente de desenvolvimento. Depois do build, `npx playwright test <nome>` roda um arquivo só; se o código mudou, compile de novo antes.
- **Tela nova:** inclua cada estado dela em `e2e/accessibility.spec.ts`.
