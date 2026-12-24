# Plano: ciclo 2 do linkurto

**Status:** aprovado

PRDs de origem: [0003 - Tela](../docs/prd/0003-tela-de-links.md), [0004 - Login](../docs/prd/0004-login.md), [0005 - Código próprio e validade](../docs/prd/0005-codigo-proprio-e-validade.md) e [0006 - Estatísticas](../docs/prd/0006-estatisticas-de-cliques.md). As tarefas estão em [todo.md](todo.md).

## Visão geral

São 21 tarefas em 4 PRs, um por PRD. Cada PR é entregue e revisado antes de o próximo começar. Cada tarefa vira um commit e deixa o sistema funcionando.

| PR | Branch | Tarefas | Depende de |
| --- | --- | --- | --- |
| Tela | `feat/tela-de-links` | 1 a 7 | nada |
| Login | `feat/login` | 8 a 13 | Tela |
| Código próprio e validade | `feat/codigo-e-validade` | 14 a 17 | Tela e Login |
| Estatísticas | `feat/estatisticas` | 18 a 21 | Tela, Login e link expirado |

As tarefas são feitas em ordem. Quase todas mexem no mesmo serviço (`links.service.ts`) ou na mesma lista, então dividir em paralelo traria mais conflito do que ganho.

## Decisões técnicas

**Tela**
- As páginas buscam os dados em componentes do servidor. Criar e excluir usam Server Actions (funções do servidor chamadas pelo formulário).
- O projeto usa `cacheComponents`. Toda leitura da API fica dentro de `<Suspense>`, senão o build falha.
- Todas as chamadas à API ficam em `frontend/src/lib/api.ts`. É ali que o login vai repassar o cookie.
- O Playwright sobe backend e frontend em portas próprias (3101 e 3100) e usa o banco `encurtador_test`. Ele recusa um banco que não termine em `_test`, como os testes e2e do backend já fazem.

**Login**
- `@nestjs/authentication` com sessão em cookie, guardada em uma tabela do PostgreSQL. O pacote traz testes prontos para esse armazenamento (`authenticationStoreContract`), e vamos usá-los.
- O padrão do pacote encerra a sessão após 1 dia sem uso. O PRD pede 7 dias, então a configuração usa `idleTtl: 0`.
- O navegador só fala com o Next.js. O servidor do Next.js envia o cookie de sessão à API e devolve ao navegador o cookie que ela criar. Nenhum outro cookie é repassado.
- `/links` só exige login na tarefa 12, quando a tela já sabe entrar. Antes disso, a tela pararia de funcionar no meio do PR.

**Código próprio e validade**
- A coluna `code` cresce de 16 para 30 caracteres. O padrão que filtra códigos no redirecionamento passa a aceitar hífen.
- A validade entra na condição do mesmo `UPDATE` que soma o clique. Só quando nada é atualizado o serviço consulta o motivo: 404 ou 410.

**Estatísticas**
- O total e o registro do clique são gravados na mesma transação: ou os dois acontecem, ou nenhum.
- O agrupamento por dia é feito pelo PostgreSQL, já no fuso de São Paulo.

## Riscos

| Risco | Impacto | O que fazer |
| --- | --- | --- |
| O pacote de login mudou desde a versão testada pela skill (0.1.6 para 1.1.0) | Alto | A tarefa 8 prova o fluxo completo em um teste descartável, antes de qualquer código definitivo |
| O cookie se perde entre navegador, Next.js e API, ou a API recusa a origem | Alto | Também na tarefa 8. Se falhar, paramos e decidimos outra forma de repasse |
| O cookie seguro pode não funcionar em `http://localhost` no Safari | Baixo | Usar Chrome, Edge ou Firefox no uso local. O README avisa |
| Testes no navegador falham de vez em quando na CI | Médio | Esperar pelo que aparece na tela, nunca por tempo fixo. Um teste instável é corrigido, e não repetido |
| Migration errada perde dados | Alto | Só adicionar tabelas e colunas ou aumentar tamanho. Testar em um banco com links já criados |
| Uma rota nova fica escondida por `/:code` | Médio | Importar os módulos novos antes de `LinksModule`, como diz o `backend/AGENTS.md` |

## Resultado da prova do login (tarefa 8)

Feita em 24/12/2026 com `@nestjs/authentication` 1.1.0, em uma cópia descartável, com Chromium, Next.js e API de verdade. Funcionou, e o plano continua como está.

| O que foi provado | Resultado |
| --- | --- |
| Entrar pelo Next.js | a sessão nasce na API, e o cookie chega ao navegador valendo 7 dias |
| Página do Next.js lendo um dado protegido | funciona, também depois de recarregar |
| Sair pelo Next.js | o cookie some do navegador, e a API responde 401 ao cookie antigo |
| E-mail inexistente e senha errada | mesma resposta, em cerca de 0,5 s nos dois casos |
| Cookie enviado por outro site | a API ignora |
| JavaScript da página | não enxerga o cookie |

O que as próximas tarefas precisam respeitar:

- **Apagar o cookie:** `cookies().delete()` do Next.js não apaga o `__Host-sid`, porque não envia `Secure`. É preciso repassar o cookie vazio que a API devolve, com `maxAge: 0` e `secure: true`.
- **Repasse:** ler o cookie da API com `getSetCookie()` e copiar só o `__Host-sid`.
- **Rotas fechadas:** ao instalar o módulo, todas as rotas passam a exigir login. As de `/links` e `/:code` precisam de `@Public()` na tarefa 10.
- **Produção:** com `NODE_ENV=production`, a API nem inicia se as sessões estiverem só na memória. A tarefa 9 resolve isso.
- **Testes:** conferir a senha é lento de propósito. Os testes da API usam um `PasswordHasher` mais leve.

## Pontos de checagem

Em cada um, o trabalho para até você revisar:

1. **Depois da tarefa 3:** criar e listar links funciona no navegador, e o Playwright passa na CI.
2. **Fim de cada PR** (tarefas 7, 13, 17 e 21): CI verde e PRD marcado como entregue. O merge é seu.
3. **Depois da tarefa 8:** resultado da prova do login, antes de seguir.

## O que depende de você

- Incluir o job novo do Playwright na regra da `main`, no fim da tarefa 7.
- Fazer o merge de cada PR.
