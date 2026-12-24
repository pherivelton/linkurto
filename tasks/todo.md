# Tarefas do ciclo 2

Plano, decisões e riscos: [plan.md](plan.md).

Toda tarefa só termina quando passam, na pasta que mudou, os comandos abaixo:

- Na raiz: `node scripts/floor-guard.mjs` ([régua](../CONSTRAINTS.md)).
- `backend/`: `npm run format:check`, `lint`, `typecheck`, `test:cov` e `build`.
- `frontend/`: `npm run lint`, `npm run build` e, a partir da tarefa 1, `npm run test:e2e`.

## PR 1: Tela (PRD 0003)

### [x] 1. Preparar os testes no navegador (M)

- [x] `npm run test:e2e` no frontend sobe backend e frontend sozinho e roda um primeiro teste: a página abre em `pt-BR` com o título do linkurto.
- [x] O comando se recusa a rodar em um banco que não termine em `_test`.
- [x] A CI roda o mesmo comando em um job novo, com PostgreSQL.

Depende de: nada. Arquivos: `frontend/playwright.config.ts`, `frontend/e2e/`, `frontend/package.json`, `frontend/src/app/layout.tsx`, `.github/workflows/ci.yml`.

### [x] 2. Listar os links (M)

- [x] A página inicial mostra link curto completo, URL original, cliques e data, do mais novo para o mais antigo. URL longa não quebra o layout.
- [x] Sem links, a página explica como criar o primeiro.
- [x] Com a API fora do ar, aparece uma mensagem e um botão para tentar de novo.

Depende de: 1. Arquivos: `frontend/src/lib/api.ts`, `frontend/src/app/page.tsx`, `frontend/src/app/error.tsx`, `frontend/e2e/`. Apaga as imagens do modelo que sobrarem.

### [x] 3. Criar um link (M)

- [x] O link criado aparece no topo da lista sem recarregar à mão.
- [x] A mensagem de erro da API aparece junto do campo, e o texto digitado continua lá.
- [x] O resultado é anunciado por leitores de tela.

Depende de: 2. Arquivos: `frontend/src/app/actions.ts`, `frontend/src/app/create-link-form.tsx`, `frontend/src/app/page.tsx`, `frontend/e2e/`.

**Checagem:** criar e listar funcionam no navegador, e a CI passa. Parar para revisão.

### [x] 4. Copiar o link curto (S)

- [x] O botão copia o link completo e confirma.
- [x] Se o navegador não permitir, a tela avisa.

Depende de: 2. Arquivos: `frontend/src/app/copy-button.tsx`, `frontend/e2e/`.

### [x] 5. Excluir um link (S)

- [x] A confirmação diz qual link será apagado, e cancelar não apaga nada.
- [x] Depois de excluir, o link some da lista.
- [x] Se ele já foi apagado em outra aba, a lista só se atualiza.

Depende de: 3. Arquivos: `frontend/src/app/delete-button.tsx`, `frontend/src/app/actions.ts`, `frontend/e2e/`.

### [x] 6. Página para link inexistente (S)

- [x] No navegador, um código inexistente mostra uma página em português, com status 404.
- [x] Quem não pede HTML continua recebendo o JSON de hoje.
- [x] Nada vindo do endereço é escrito na página sem tratamento.

Depende de: nada. Arquivos: `backend/src/links/redirect.controller.ts`, uma página HTML ao lado dele, `backend/test/links.e2e-spec.ts`.

### [x] 7. Acabamento e entrega (M)

- [x] Todo o fluxo funciona só com o teclado, em 360 px de largura, nos temas claro e escuro.
- [x] `README.md` e `frontend/AGENTS.md` explicam a tela, os testes no navegador e a variável `API_URL`.
- [x] PRD 0003 marcado como entregue, e PR aberto.

Depende de: 1 a 6. Verificação extra: olhar as telas nas duas larguras e nos dois temas.

**Checagem:** você revisa, faz o merge e inclui o job novo na regra da `main`.

## PR 2: Login (PRD 0004)

### [x] 8. Provar o fluxo de login (S, descartável)

- [x] Com `@nestjs/authentication` 1.1.0, entrar pelo Next.js cria a sessão na API, e uma página do Next.js lê um dado protegido.
- [x] Sair pelo Next.js invalida o cookie na API.
- [x] O resultado e os ajustes necessários ficam anotados em `plan.md`. O código da prova não vai para o PR.

Depende de: PR 1.

**Checagem:** mostrar o resultado antes de seguir. Se falhar, decidir outra forma de repassar o cookie.

### [x] 9. Guardar contas e sessões no banco (M)

- [x] A migration cria as tabelas de contas e de sessões, sem mexer em `links`.
- [x] O armazenamento de sessões passa em `authenticationStoreContract`.
- [x] Dois cadastros simultâneos com o mesmo e-mail, mesmo com maiúsculas diferentes, criam uma conta só.

Depende de: 8. Arquivos: `backend/src/auth/` (entidades, armazenamento e testes), `backend/src/database/migrations/`.

### [x] 10. Criar conta, entrar e sair pela API (M)

- [x] Cadastro, entrada, saída e "quem sou eu" seguem o PRD: 400, 401 e 409 nos casos de erro, e a mesma resposta para e-mail inexistente e senha errada.
- [x] A sessão vale 7 dias, mesmo sem uso, e sobrevive ao reinício do backend. Depois de sair, o cookie antigo recebe 401.
- [x] Toda rota nova nasce fechada. `/:code` fica pública, e `/links` fica aberta só até a tarefa 12.

Depende de: 9. Arquivos: `backend/src/auth/`, `backend/src/app.module.ts`, `backend/src/links/`, `backend/test/auth.e2e-spec.ts`.

### [x] 11. Páginas de entrar e criar conta (M)

- [x] Dá para criar conta, entrar e sair pelo navegador. A tela mostra o e-mail de quem está logado.
- [x] Os erros aparecem junto do formulário, e o e-mail digitado continua lá.
- [x] Só o cookie de sessão passa entre o Next.js e a API.

Depende de: 10. Arquivos: `frontend/src/app/entrar/`, `frontend/src/app/criar-conta/`, `frontend/src/lib/api.ts`, `frontend/e2e/`.

### [x] 12. Cada pessoa com os próprios links (M)

- [x] Sem login, `/links` responde 401, e a tela leva para a página de entrar, também quando a sessão expira.
- [x] A lista só tem os links da pessoa. Excluir o link de outra responde 404 e não apaga nada.
- [x] Links antigos, sem dono, continuam redirecionando.

Depende de: 11. Arquivos: `backend/src/links/` (entidade, serviço e controller), migration, testes dos dois lados.

### [x] 13. Entrega do login (S)

- [x] `README.md`, `.env.example` e os `AGENTS.md` atualizados, incluindo o aviso do Safari e "rota nova nasce fechada".
- [x] O PRD 0001 aponta para o 0004, que muda a decisão dele sobre login. PRD 0004 marcado como entregue, e PR aberto.

Depende de: 8 a 12.

**Checagem:** você revisa e faz o merge.

## PR 3: Código próprio e validade (PRD 0005)

### [x] 14. Código próprio na API (M)

- [x] `POST /links` aceita `code` com as regras do PRD: 400 para formato inválido ou nome de rota, e 409 para repetido, também em requisições simultâneas.
- [x] Um código com hífen redireciona. Os códigos sorteados antigos continuam funcionando.

Depende de: PR 2. Arquivos: `links.schemas.ts`, `links.service.ts`, `generate-code.ts`, `link.entity.ts`, migration e testes.

### [x] 15. Validade na API (M)

- [x] `POST /links` aceita `expiresAt`. Data inválida ou no passado responde 400.
- [x] Depois da validade, `GET` e `HEAD` respondem 410, sem redirecionar nem contar. No navegador, aparece a página de link expirado.
- [x] `GET /links` devolve `expiresAt`, e links antigos não expiram.

Depende de: 14. Arquivos: `links.schemas.ts`, `links.service.ts`, `link.entity.ts`, `redirect.controller.ts`, migration e testes.

### [x] 16. Campos no formulário (S)

- [x] Os dois campos são opcionais. O código digitado vira minúsculas, e um código em uso mostra o erro sem apagar o formulário.
- [x] A validade usa o horário do computador da pessoa, mesmo que o servidor esteja em outro fuso.

Depende de: 14 e 15. Arquivos: `create-link-form.tsx`, `actions.ts`, `frontend/e2e/`.

### [x] 17. Validade na lista e entrega (S)

- [x] A lista mostra a validade e destaca os expirados, não só pela cor.
- [x] `README.md` atualizado, PRD 0005 marcado como entregue, e PR aberto.

Depende de: 16.

**Checagem:** você revisa e faz o merge.

## PR 4: Estatísticas (PRD 0006)

### [x] 18. Registrar cada clique (M)

- [x] Cada redirecionamento grava data e domínio de origem na mesma transação que soma o total. 30 acessos simultâneos geram 30 registros e total 30.
- [x] `HEAD`, link inexistente e link expirado não gravam nada. Origem ausente ou inválida não atrapalha o redirecionamento.
- [x] Excluir o link apaga os cliques dele.

Depende de: PR 3. Arquivos: entidade de clique, migration, `links.service.ts`, `redirect.controller.ts` e testes.

### [x] 19. Consultar as estatísticas (M)

- [x] `GET /links/:id/stats` devolve total, cliques por dia (com os dias zerados) e as 10 maiores origens.
- [x] Um clique às 22h em São Paulo conta no dia certo.
- [x] 400 para período inválido, 401 sem login e 404 para o link de outra pessoa.

Depende de: 18. Arquivos: `backend/src/links/` (consulta, schema e rota) e testes.

### [x] 20. Página de estatísticas (M)

- [x] Cada link da lista leva à página dele, com gráfico por dia, origens e escolha de 7, 30 ou 90 dias.
- [x] Os mesmos números aparecem em uma tabela acessível.
- [x] A tela trata os dois casos especiais: sem cliques no período, e cliques anteriores ao histórico.

Depende de: 19. Arquivos: `frontend/src/app/links/[id]/`, `frontend/src/lib/api.ts`, `frontend/e2e/`.

### [x] 21. Entrega das estatísticas (S)

- [x] `README.md` atualizado. O PRD 0002 aponta para o 0006, que muda a decisão de guardar só o total.
- [x] PRD 0006 marcado como entregue, e PR aberto.

Depende de: 20.

**Checagem final:** você revisa e faz o merge. O ciclo termina.
