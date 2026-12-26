# Plano: ciclo 4 do linkurto

**Status:** Aprovado em 25/12/2026

PRDs de origem: [0010 - Minha conta](../docs/prd/0010-minha-conta.md), [0011 - Editar link](../docs/prd/0011-editar-link.md), [0012 - Confirmar o e-mail e recuperar a senha](../docs/prd/0012-confirmar-email-e-recuperar-senha.md) e [0013 - Controle de abuso](../docs/prd/0013-controle-de-abuso.md). As tarefas estão em [todo.md](todo.md).

## Visão geral

São 23 tarefas em 5 PRs, feitas em ordem. Cada tarefa vira um commit e deixa o sistema funcionando. Um PR só começa depois do merge do anterior.

| PR | Branch | Tarefas | O que entrega |
| --- | --- | --- | --- |
| 1 | `feat/minha-conta` | 1 a 5 | trocar a senha e excluir a conta |
| 2 | `feat/editar-link` | 6 a 8 | mudar a URL e a validade |
| 3 | `feat/recuperar-senha` | 9 a 12 | envio de e-mails e senha esquecida |
| 4 | `feat/confirmar-email` | 13 a 17 | cadastro com e-mail confirmado |
| 5 | `feat/controle-de-abuso` | 18 a 23 | limites, bloqueio de links e contas, e denúncia |

O PRD 0012 vai em dois PRs. A recuperação só acrescenta coisas; a confirmação muda o cadastro e quase todos os testes. Separadas, cada uma é mais fácil de revisar, e a mais arriscada já encontra o envio de e-mails pronto.

## Decisões técnicas

- **Limites por conta:** usam a contagem do `@nestjs/throttler` direto, como o redirecionamento já faz. O guard conta cada rota em separado e antes da validação, e os PRDs pedem o contrário.
- **Excluir a conta:** uma transação trava a linha da conta e apaga sessões, links e conta. Um link criado no mesmo instante espera a trava, falha na chave estrangeira e responde 401, e não 500.
- **Editar:** um único `UPDATE`, com `id` e `userId`. `urlChangedAt` só muda se a URL for diferente, e isso é decidido no próprio `UPDATE`.
- **Links de e-mail:** o `@nestjs/authentication` cuida do código, do hash, da validade e do uso único. Fazemos o armazenamento, a mensagem e as regras da senha nova, que o pacote confere sem gastar o link.
- **Confirmar o e-mail:** a ordem é conferir o link sem gastá-lo, conferir a senha e só então gastar o link. O pacote não faz as duas primeiras partes.
- **Mudanças de senha simultâneas:** conferir uma senha é lento de propósito, e outra gravação pode passar no meio. Por isso, cada gravação leva a condição no próprio `UPDATE`: a senha conferida ainda é a do banco, ou a conta ainda não foi confirmada.
- **Bloqueios simultâneos:** `disabledAt` também é conferido no próprio comando que altera ou apaga.
- **Conta bloqueada:** a checagem fica onde a sessão é lida, que é um lugar só, e nos três caminhos que criam acesso: entrar, confirmar e recuperar.
- **Comandos:** um arquivo que abre só a conexão com o banco, como o das migrations. Subir a API inteira iniciaria também a limpeza e o envio de e-mails.
- **E-mails nos testes:** na memória, no backend; em arquivo, na tela. Cada teste procura o e-mail pelo destinatário, porque eles rodam em paralelo.

## Riscos

| Risco | Impacto | O que fazer |
| --- | --- | --- |
| O `@nestjs/mail` não funcionar com o que usamos | Alto | A tarefa 9 prova antes de qualquer outro código. Se falhar, paramos e decidimos |
| A exclusão apagar dados de outra pessoa, ou deixar sobras | Alto | Testes com duas contas conferem cada tabela, e uma falha no meio desfaz tudo |
| A mudança no cadastro quebrar quase todos os testes | Alto | A tarefa 13 junta a criação de contas em um lugar só, antes de mudar o comportamento |
| Quem já tem conta não conseguir entrar depois da confirmação | Alto | A migration marca as contas existentes como confirmadas, e um teste confere |
| Os limites de envio atrapalharem os testes | Médio | A maioria já usa um IP por conta. A tarefa 13 adapta os que cadastram pela tela e o `sign-up-rules.spec.ts` |
| O cadastro ou a recuperação revelar quem tem conta pelo tempo de resposta | Médio | A resposta não espera o e-mail, e a senha é sempre processada |

## Pontos de checagem

Em cada um, o trabalho para até você revisar:

1. **Fim de cada PR:** CI verde e revisões do `AGENTS.md` feitas. O merge é seu.
2. **Depois da tarefa 9**, só se o `@nestjs/mail` não servir.

## O que depende de você

- Fazer o merge do PR dos PRDs, que vem antes do primeiro.
- No PR 3, colocar as variáveis novas no seu `backend/.env`. `MAIL_TRANSPORT` é obrigatória, e a API não inicia sem ela. O README vai explicar.
- Nada de domínio, conta em serviço de e-mail ou custo neste ciclo.

Depois deste ciclo vêm o layout das páginas e a publicação na internet, nesta ordem, cada um com o próprio PRD.
