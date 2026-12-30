# 0002 - Redirecionamento e contagem de cliques

**Status:** Entregue ([PR #9](https://github.com/pherivelton/linkurto/pull/9))

## Problema

A API já cria links curtos, mas abrir um deles não leva a lugar nenhum. Também não dá para saber se alguém usou o link.

## Objetivo

Abrir um link curto leva à URL original, e cada acesso é contado.

## Requisitos

- [x] `GET /:code` redireciona para a URL original (302) e soma 1 aos cliques do link.
- [x] Código que não existe responde 404 e não altera nenhum contador. Quem tenta códigos demais que não existem passa a receber 429 ([PRD 0009](0009-aparelhos-que-abriram-o-link.md#mudanças-depois-da-entrega)).
- [x] Maiúsculas e minúsculas são diferentes: `aB3xK9` e `ab3xk9` são links distintos.
- [x] Acessos simultâneos são todos contados.
- [x] Requisições `HEAD`, usadas por ferramentas que só verificam o link, redirecionam sem contar.
- [x] `GET /links` e `POST /links` passam a devolver `clicks`, que começa em 0. Links já existentes também começam em 0.
- [x] As rotas atuais (`/` e `/links`) continuam funcionando. Depois da entrega, a rota `/`, que era só o exemplo do NestJS, foi removida.

## Fora do escopo

- Data, origem, país ou navegador de cada clique. A data e a origem vieram no [PRD 0006](0006-estatisticas-de-cliques.md), e o navegador, no [PRD 0009](0009-aparelhos-que-abriram-o-link.md).
- Identificar robôs, que são contados como qualquer acesso.
- Link com validade ou senha.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Status 302, e não 301 | o navegador guarda o 301 e deixa de passar pelo servidor, então os próximos cliques não seriam contados |
| Resposta com `Cache-Control: no-store` | reforça que nenhum intermediário guarde o redirecionamento |
| Somar direto no banco (`clicks = clicks + 1`) | ler, somar e salvar no código perde cliques simultâneos |
| Só o total, em uma coluna de `links` | basta para a tela planejada; uma tabela de cliques pode vir depois, mas sem o histórico anterior. Ela veio no [PRD 0006](0006-estatisticas-de-cliques.md) |
| Cliques repetidos da mesma pessoa contam todos | contar visitantes únicos exige identificar a pessoa. O total continua assim; o [PRD 0009](0009-aparelhos-que-abriram-o-link.md) passou a contar também os aparelhos, e deixou de contar o link embutido em outra página, como em uma imagem, e o link que o navegador carrega antes do clique |
| Link inexistente responde 404 em JSON | ainda não há tela; uma página amigável pode vir com ela |
| O redirecionamento fica na raiz do backend (`/aB3xK9`) | é o que mantém o link curto; em troca, ele é registrado depois das rotas fixas |
