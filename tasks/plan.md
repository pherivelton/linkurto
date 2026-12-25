# Plano: ciclo 3 do linkurto

**Status:** aprovado

PRD de origem: [0009 - Aparelhos que abriram o link](../docs/prd/0009-aparelhos-que-abriram-o-link.md). As tarefas estão em [todo.md](todo.md).

## Visão geral

São 10 tarefas em 2 PRs, feitas em ordem. Cada tarefa vira um commit e deixa o sistema funcionando.

| PR | Branch | Tarefas | O que entrega |
| --- | --- | --- | --- |
| Preparo | `feat/preparo-aparelhos` | 1 a 4 | IP confiável, limite de registros e limpeza de 30 dias |
| Aparelhos | `feat/aparelhos-por-link` | 5 a 10 | o registro, a página de aparelhos e a de privacidade |

O registro do IP e a página `/privacidade` ficam no mesmo PR, para a `main` nunca guardar esses dados sem o aviso.

## Decisões técnicas

- **Limite:** usa a contagem do `@nestjs/throttler`, já instalado, com a chave IP + código. Acima dele, o `GET` faz o que o `HEAD` já faz: busca a URL e redireciona, sem gravar.
- **Gravação:** o aparelho entra na transação de `registerClick`, que já soma o total e grava o clique.
- **Leitura do navegador e do local:** acontece antes da transação e só na memória, para não segurar o banco. Uma falha vira campo vazio.
- **Cookie:** lido do cabeçalho com uma expressão que só aceita um UUID, sem pacote novo.
- **IP:** `::ffff:1.2.3.4` é guardado como `1.2.3.4`, para o mesmo endereço não aparecer de duas formas.
- **Limpeza:** um serviço em `backend/src/links/`, com um temporizador do Node que não impede a API de encerrar.
- **Testes da tela:** o Playwright simula celular e computador. Como lá todo clique vem do próprio computador, a cidade é testada no backend, e a tela testa o local "Desconhecido".

## Riscos

| Risco | Impacto | O que fazer |
| --- | --- | --- |
| O arquivo da DB-IP não trazer latitude e longitude, ou ocupar memória demais | Alto | A tarefa 1 confere antes de qualquer código. Se falhar, paramos e decidimos |
| `TRUST_PROXY` errado gravar o IP do servidor da frente, ou aceitar um IP inventado | Alto | O padrão continua sendo só este computador, valores que confiam em todos são recusados, e os testes cobrem os dois casos |
| A limpeza apagar o que não devia | Alto | Testes na borda dos 30 dias. O registro de cliques começou em 24/12/2026, então nada tem 30 dias ainda |
| Ficar mais lento abrir um link | Médio | Medir antes e depois na tarefa 7 |
| O Dependabot subir o `ua-parser-js` para a versão 2, com licença AGPL | Médio | Regra no `.github/dependabot.yml`, na tarefa 6 |

## Resultado da prova do arquivo de cidades (tarefa 1)

Feita em 25/12/2026 com o DB-IP City Lite de dezembro e o `maxmind` 5, em uma pasta temporária. O arquivo serve, e o plano continua como está.

| O que foi conferido | Resultado |
| --- | --- |
| Campos | cidade, estado, latitude e longitude, em IPv4 e IPv6 |
| Nomes | só em inglês; os do Brasil vêm com acento, como `São Paulo` |
| Endereço deste computador ou de rede local | não devolve nada, sem erro |
| Tamanho e memória | 60 MB para baixar, 125 MB no disco e cerca de 125 MB a mais de memória |
| Tempo | 0,1 s para abrir, uma vez só, e 0,006 ms por busca |
| Precisão | um IP do UOL, de São Paulo, saiu como Rio de Janeiro |

## Pontos de checagem

Em cada um, o trabalho para até você revisar:

1. **Depois da tarefa 1**, só se o arquivo de cidades não servir.
2. **Fim do PR 1** (tarefa 4): CI verde. O merge é seu.
3. **Fim do PR 2** (tarefa 10): CI verde e PRD marcado como entregue. O merge é seu.

## O que depende de você

- Aprovar este plano.
- Baixar o arquivo de cidades no seu computador quando quiser ver a cidade na tela. O README vai explicar.
- Trocar o e-mail de `PRIVACY_EMAIL` antes de publicar, e resolver as outras pendências do [PRD 0007](../docs/prd/0007-protecao-do-login.md#antes-de-publicar-na-internet).
