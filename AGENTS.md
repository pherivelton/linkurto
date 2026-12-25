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
8. Com o PR aberto, passe o conjunto das mudanças pelo agente `code-reviewer`. Confira cada achado no código, corrija o que proceder e envie a correção para o mesmo PR, sem pedir OK. Espere todos os agentes e junte as correções. Se elas mudarem código que roda, e não só testes ou documentos, passe só essas mudanças de novo pelo `code-reviewer` e pelos agentes das áreas afetadas. Faça outra rodada apenas se a anterior achar algo grave ou médio; o que for baixo, corrija ou registre. Não publique o relatório dele no GitHub.
9. Se a mudança envolver segurança, como login, senha, sessão, permissão ou dados pessoais, passe também o agente `security-auditor`. Faça o mesmo sempre que outro agente apontar algo de segurança. Trate os achados como no passo 8.

Correções de bugs, dependências e ajustes de configuração não precisam de PRD, mas passam pelas mesmas revisões, inclusive as dos agentes dos passos 8 e 9.

## Quando usar cada skill e agente

As skills e os agentes desta seção são do plugin `agent-skills`. Os passos acima são obrigatórios; aqui está o que usar além deles, só quando a situação aparecer. As skills do plugin que não aparecem neste arquivo não são necessárias. No backend, use também as `nestjs-*`, de `backend/.claude/skills/`.

Se uma skill discordar dos `AGENTS.md` ou do `CONSTRAINTS.md`, valem estes arquivos. Isso inclui as pastas e os formatos que elas sugerem, como `SPEC.md` e `docs/ideas/`: use os do projeto.

| Situação | Skill |
| --- | --- |
| Pedido vago: não dá para dizer para quem é, ou como saber que deu certo | `interview-me` |
| O objetivo está claro, mas há vários caminhos possíveis | `idea-refine` |
| Escrever o PRD (passo 2) | `spec-driven-development` |
| Trabalho que não cabe em um PR só | `planning-and-task-breakdown`, com o plano em `tasks/` |
| Codar (passo 4) | `test-driven-development`, e `incremental-implementation` se mexer em mais de um arquivo |
| Rota da API nova ou alterada | `api-and-interface-design`, com os códigos e o formato de erro que a API já usa |
| Tela nova ou alterada | `frontend-ui-engineering` para construir e `accessibility-engineering` para revisar, com o axe de `frontend/e2e/accessibility.spec.ts`. Os comandos da skill não fazem login e só veriam a página de entrar |
| Biblioteca, ou recurso do Nest ou do Next.js, que o projeto ainda não usa | `source-driven-development` |
| Bug, teste falhando ou build quebrado | `debugging-and-error-recovery` |
| Remover uma rota ou funcionalidade, ou renomear ou apagar uma coluna do banco | `deprecation-and-migration` |
| Melhorar código que já está na `main`, sem mudar o que ele faz | `code-simplification`, em um PR separado e sem PRD |
| Lentidão | `performance-optimization`: meça antes e depois |
| Mudar a CI | `ci-cd-and-automation` |
| Mudar a régua | `constraint-driven-development`, com a aprovação que o `CONSTRAINTS.md` pede |

Agentes, além dos passos 8 e 9:

- `accessibility-auditor`: em todo PR que mudar uma tela.
- `test-engineer`: quando um bug tiver passado pelos testes, para achar outros casos sem teste na mesma parte.
- `web-performance-auditor`: quando uma tela estiver lenta, com um relatório do Lighthouse feito nela, com login se ela exigir. Sem medição, ele só levanta suspeitas.

Peça aos agentes só o relatório: eles não mudam arquivos nem rodam os testes, que dividem um banco. Assim, os do mesmo PR podem trabalhar ao mesmo tempo. Trate os achados como no passo 8.

Só use a pedido da pessoa responsável pelo projeto:

- `doubt-driven-development`: chama um agente a cada decisão e oferece enviar o código para outra IA.
- `shipping-and-launch` e `observability-and-instrumentation`: são para quando o sistema for para a internet. Hoje o uso é local.
- `browser-testing-with-devtools`: precisa de um MCP que não está configurado. Aqui, quem testa no navegador é o Playwright.

## Testes

- Escreva o teste antes do código e veja ele falhar. Em um bug, comece pelo teste que reproduz o erro.
- Use o teste mais simples que pegaria o erro: regra sem banco nem rede em `*.spec.ts`, ao lado do código do backend; rota, banco ou sessão em `backend/test/`; o que a pessoa vê e faz em `frontend/e2e/`.
- Complete o arquivo que já trata do assunto. Crie outro só para um assunto novo.
- Prefira o banco e a API de verdade. Simule só o que é difícil de provocar, como o sorteio de um código repetido.
- Confira o resultado, e não quais funções foram chamadas, a não ser que o número de chamadas seja a regra, como um limite de tentativas. Não teste o que o framework já garante.
- No navegador, espere pelo que deve aparecer, nunca por um tempo fixo.
- No fim da tarefa, use a skill `verificar`, de `.claude/skills/`: ela roda as verificações da régua na ordem certa.
- Rode os testes do backend e os da tela um de cada vez: os dois usam o banco `encurtador_test`, e os do backend esvaziam as tabelas.

## Arquivos novos

- Antes de criar um arquivo ou uma função, procure no projeto algo que já resolva.
- Siga a pasta e o nome dos arquivos vizinhos. No código, em geral, é minúsculas com hífen, em inglês; só as pastas que viram endereço na tela ficam em português, como `criar-conta/`.
- Não crie pastas genéricas, como `utils/` e `helpers/`, nem um `index.ts` que só reexporta outros arquivos.
- Dependência nova só com aprovação, no PRD ou na conversa. Explique por que o que já está instalado não resolve.

## Branches e PRs

- A `main` só recebe código por PR, com a CI verde. Crie a branch a partir da `main` atualizada: `feat/`, `fix/`, `chore/` ou `docs/`.
- Quem faz o merge é a pessoa responsável pelo projeto, nunca um agente.
- O hook `.githooks/pre-push` procura segredos antes do push. Se ele barrar, tire o segredo do commit; um agente nunca usa `--no-verify`. A versão do gitleaks dele e a de `.github/workflows/ci.yml` mudam juntas. Cada clone usa uma cópia, em `.git/hooks/`: não ligue o `core.hooksPath`, que rodaria os hooks do PR de outra pessoa.
- Um agente só faz commit, push ou abre PR depois do OK dessa pessoa. As correções dos passos 8 e 9 não precisam de OK: aplique, faça o commit e o push no mesmo PR e depois conte o que mudou. Afrouxar a régua e instalar dependência nova continuam precisando de aprovação.
- Textos, comentários, commits e PRs em português; nomes no código em inglês.
- PR de outra pessoa, ou do Dependabot, precisa da aprovação de quem está em `.github/CODEOWNERS`.
- A CI roda nos PRs e na `main`. Em uma branch sem PR, ela não roda sozinha: abra o PR ou use "Run workflow" na aba Actions.
- As regras da `main` ficam no GitHub e apontam para os nomes dos jobs em `.github/workflows/ci.yml`. Ao renomear um job, a regra precisa mudar junto, ou o merge fica travado.

## Manter este arquivo

Atualize o `AGENTS.md` da pasta certa quando mudar algo que não dá para perceber lendo o código: uma convenção, um comando ou uma armadilha. Decisões de uma funcionalidade vão no PRD, e não aqui.
