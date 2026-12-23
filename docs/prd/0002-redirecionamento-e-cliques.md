# 0002 - Redirecionamento e contagem de cliques

**Status:** Rascunho

## Problema

A API já cria links curtos, mas abrir um deles não leva a lugar nenhum. Também não dá para saber se alguém usou o link.

## Objetivo

Abrir um link curto leva à URL original, e cada acesso é contado.

## Requisitos

- [ ] `GET /:code` redireciona para a URL original (302) e soma 1 aos cliques do link.
- [ ] Código que não existe responde 404 e não altera nenhum contador.
- [ ] Maiúsculas e minúsculas são diferentes: `aB3xK9` e `ab3xk9` são links distintos.
- [ ] Acessos simultâneos são todos contados.
- [ ] Requisições `HEAD`, usadas por ferramentas que só verificam o link, redirecionam sem contar.
- [ ] `GET /links` e `POST /links` passam a devolver `clicks`, que começa em 0. Links já existentes também começam em 0.
- [ ] As rotas atuais (`/` e `/links`) continuam funcionando.

## Fora do escopo

- Data, origem, país ou navegador de cada clique.
- Identificar robôs, que são contados como qualquer acesso.
- Link com validade ou senha.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Status 302, e não 301 | o navegador guarda o 301 e deixa de passar pelo servidor, então os próximos cliques não seriam contados |
| Resposta com `Cache-Control: no-store` | reforça que nenhum intermediário guarde o redirecionamento |
| Somar direto no banco (`clicks = clicks + 1`) | ler, somar e salvar no código perde cliques simultâneos |
| Só o total, em uma coluna de `links` | basta para a tela planejada; uma tabela de cliques pode vir depois, mas sem o histórico anterior |

## Questões em aberto

1. **A mesma pessoa clicando várias vezes conta quantas?** Sugestão: todas, porque contar visitantes únicos exige identificar a pessoa.
2. **O que aparece para quem abre um link inexistente?** Sugestão: o erro 404 em JSON por enquanto, e uma página amigável quando a tela existir.
