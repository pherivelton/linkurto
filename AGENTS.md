# AGENTS.md

Encurtador de links, feito para aprender NestJS e Next.js. Como rodar: [README.md](README.md).

Leia o [CONSTRAINTS.md](CONSTRAINTS.md) antes de codar. Não afrouxe a régua para fazer uma mudança passar.

- `backend/`: API em NestJS. Leia também [backend/AGENTS.md](backend/AGENTS.md).
- `frontend/`: tela em Next.js. Leia também [frontend/AGENTS.md](frontend/AGENTS.md).
- `docs/prd/`: um PRD por funcionalidade, com o contexto e as decisões.
- `tasks/`: plano e tarefas do ciclo atual. Marque a tarefa em `todo.md` ao concluir.

## Funcionalidade nova

1. Leia os PRDs relacionados em [docs/prd/](docs/prd/README.md).
2. Escreva o PRD da funcionalidade a partir do modelo e espere a aprovação antes de codar.
3. Antes de codar, liste as ameaças com a skill `security-and-hardening`. Sempre, mesmo que a funcionalidade não pareça mexer com dados.
4. Implemente com testes para cada requisito.
5. Antes de cada commit, revise a mudança com as skills `code-review-and-quality` e `security-and-hardening`, e corrija o que elas acharem.
6. No PR, repita as duas revisões no conjunto das mudanças em relação à `main`. Escreva na descrição o que cada uma achou, ou que não achou nada.
7. No mesmo PR, marque o PRD como entregue e atualize o que mudou no README e nos `AGENTS.md`.
8. Com o PR aberto, passe o conjunto das mudanças pelo agente `code-reviewer`. Confira cada achado no código e corrija o que proceder. Não publique o relatório dele no GitHub.
9. Se a mudança envolver segurança, como login, senha, sessão, permissão ou dados pessoais, passe também o agente `security-auditor`. Faça o mesmo sempre que outro agente apontar algo de segurança. Trate os achados como no passo 8.

Correções de bugs, dependências e ajustes de configuração não precisam de PRD, mas passam pelas mesmas revisões, inclusive as dos agentes dos passos 8 e 9.

## Branches e PRs

- A `main` só recebe código por PR, com a CI verde. Crie a branch a partir da `main` atualizada: `feat/`, `fix/`, `chore/` ou `docs/`.
- Quem faz o merge é a pessoa responsável pelo projeto, nunca um agente.
- Textos, comentários, commits e PRs em português; nomes no código em inglês.
- PR de outra pessoa, ou do Dependabot, precisa da aprovação de quem está em `.github/CODEOWNERS`.
- A CI roda nos PRs e na `main`. Em uma branch sem PR, ela não roda sozinha: abra o PR ou use "Run workflow" na aba Actions.
- As regras da `main` ficam no GitHub e apontam para os nomes dos jobs em `.github/workflows/ci.yml`. Ao renomear um job, a regra precisa mudar junto, ou o merge fica travado.

## Manter este arquivo

Atualize o `AGENTS.md` da pasta certa quando mudar algo que não dá para perceber lendo o código: uma convenção, um comando ou uma armadilha. Decisões de uma funcionalidade vão no PRD, e não aqui.
