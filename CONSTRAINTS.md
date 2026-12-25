# Régua de qualidade

Última revisão: 2026-12-24, pela pessoa responsável pelo projeto.

O que o código precisa cumprir para entrar na `main`. Leia antes de codar. Se uma verificação falhar, corrija o código, e não a régua.

## Piso

Vale para tudo o que a branch muda. Quem confere é o `node scripts/floor-guard.mjs`, no fim de cada tarefa e na CI.

- Verificação silenciada: nenhuma nova (`@ts-ignore`, `eslint-disable`, `nosemgrep`, `v8 ignore` e parecidas).
- Trabalho pela metade: nada de `TODO`, "not implemented" ou `catch` vazio.
- Testes: nenhum pulado ou apagado, e nenhum arquivo de teste com menos asserções do que tinha.
- Esta régua: nenhum número afrouxado, regra apagada ou exceção nova sem aprovação.

## Regras com número

| O quê | Regra | Por que este número | Comando | Onde roda |
| --- | --- | --- | --- | --- |
| Linhas novas do backend | ≥ 80% testadas | Obriga a testar, mas deixa passar uma linha de configuração | `npm run test:cov`, em `backend/` | Fim da tarefa e CI |
| Total do backend | ≥ 99.5% das linhas testadas | Era tudo testado quando a régua nasceu; fica meio ponto de folga | `npm run test:cov`, em `backend/` | Fim da tarefa e CI |
| Acessibilidade | Nenhuma falha crítica ou séria nas regras WCAG 2.2 A e AA | As moderadas e leves costumam ser discutíveis | `npm run test:e2e`, em `frontend/` (axe) | Fim da tarefa e CI |
| Segredos | Nenhum no código, nem nos commits do PR | Um segredo no GitHub já vazou, mesmo se for apagado depois | gitleaks, em `.githooks/pre-push` e no job "Régua de qualidade" | Antes do push, em quem instalou o hook, e CI |
| Falhas no código | Nenhuma grave | Os avisos do Semgrep têm muito alarme falso; eles aparecem no log | Semgrep e `scripts/semgrep-gate.mjs`, job "Régua de qualidade" | CI |
| Dependências | Nenhuma falha alta ou crítica | Abaixo disso é quase só ruído | `npm audit --audit-level=high`, jobs "Segurança" | CI |

Formatação, lint, tipos e build também precisam passar, sem nenhum erro.

As verificações do fim da tarefa devem caber em 90 segundos por pasta. O que passar disso vai só para a CI.

## O que a régua não pega

- A tela não tem número de cobertura: quem a testa são os testes no navegador, um para cada requisito do PRD.
- O axe acha só parte dos problemas de acessibilidade. Teclado e leitor de tela precisam de revisão.
- O Semgrep trata como aviso algumas falhas sérias, como HTML sem escape. Leia os avisos novos na revisão.
- Os limites também estão em `backend/vitest.config.cov.ts` e em `scripts/`. O piso não vigia esses arquivos: quem revisa o PR confere se eles mudaram.

## Exceções

Só a pessoa responsável pelo projeto aprova uma exceção, nunca um agente. Depois do OK:

1. Se for uma exceção que continua valendo, registre na tabela, com dono e validade de até 90 dias.
2. Coloque no fim da mensagem do commit a linha `Regua-aprovada: <motivo>`. Com ela, o piso mostra os pontos encontrados, mas não reprova a branch.

| ID | Regra | Onde | Motivo | Dono | Vence em |
| --- | --- | --- | --- | --- | --- |
