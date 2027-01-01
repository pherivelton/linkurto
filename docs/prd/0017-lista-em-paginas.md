# 0017 - Lista de links em páginas

**Status:** Entregue ([PR #64](https://github.com/pherivelton/linkurto/pull/64))

## Problema

A página inicial traz todos os links da conta de uma vez. Com 1.000 links e URLs longas cheias de `&`, ela chega a 25,4 MB (medido depois do [PR #62](https://github.com/pherivelton/linkurto/pull/62)). Ela fica lenta para quem tem muitos links e ocupa a API, que é de todos.

## Objetivo

A lista mostra 100 links por vez, e dá para chegar a todos. Para quem tem até 100, a tela não muda.

## Requisitos

API:

- [x] `GET /links` devolve os 100 links mais novos da conta, do mais novo para o mais antigo, e um `nextCursor`. Com `?after=<nextCursor>`, devolve os 100 seguintes. Na última página, `nextCursor` é `null`, mesmo quando ela tem exatamente 100.
- [x] Seguir o `nextCursor` até o fim passa por todos os links uma vez só, também se o último link de uma página for excluído antes de a pessoa pedir a próxima.
- [x] Quem já tem mais de 1.000 links também chega a todos.
- [x] Um `after` que não é um `id` válido responde 400 e não gasta o limite de consultas. Um `after` com o `id` de um link de outra conta só devolve links da própria pessoa.
- [x] Cada página gasta 1 das 60 consultas à lista por minuto.

Tela:

- [x] Com mais de 100 links, aparecem "Próximos links" no fim da lista e, da segunda página em diante, "Ver os mais novos". Com até 100, nenhum dos dois aparece.
- [x] Ao trocar de página, a tela mostra o começo da lista, o foco vai para o título "Seus links", e o leitor de tela anuncia em que parte da lista a pessoa está.
- [x] Criar um link em outra página volta para a primeira, onde ele aparece no topo, com o aviso "Link criado" ainda na tela.
- [x] Editar ou excluir um link mantém a pessoa na mesma página.
- [x] Uma página que ficou vazia, porque os links dela foram excluídos, diz que não há mais links ali e leva aos mais novos. O texto "Você ainda não tem links" só aparece para quem não tem nenhum.
- [x] Um `after` inválido no endereço mostra um aviso no lugar da lista, com o caminho para os mais novos. O resto da página continua funcionando.
- [x] Ao passar do limite de consultas, o aviso de esperar aparece no lugar da lista, como hoje, e "Ver os mais novos" continua disponível da segunda página em diante.
- [x] Os botões de página funcionam só com o teclado e em 360 px de largura, e a tela passa no axe.

Tamanho:

- [x] Com 1.000 links de URLs de 2.048 caracteres cheias de `&`, a página inicial fica em até 3 MB. Medido: 2,56 MB, um décimo de antes.

## Fora do escopo

- Busca, filtros e outra ordem na lista.
- Escolher quantos links aparecem por página, ou ir direto a uma página pelo número.
- Mostrar o total de links da conta ou quantos ainda cabem.
- Carregar mais links ao rolar a tela.
- Mudar o teto de 1.000 links ou os limites por minuto do [PRD 0014](0014-teto-de-links.md).

## API

`GET /links` muda, e **quem já usa a rota precisa se adaptar**: a resposta deixa de ser uma lista e passa a ser um objeto. No projeto, só a tela a usa, e as duas mudam no mesmo PR. As outras rotas não mudam.

Entrada: `after`, opcional, na consulta. É o `nextCursor` da resposta anterior. Sem ele, vem a primeira página.

Resposta 200, em que cada link tem os mesmos campos de hoje:

```json
{
  "links": [
    {
      "id": 812,
      "code": "meu-curso",
      "url": "https://exemplo.com",
      "clicks": 3,
      "createdAt": "2027-01-01T12:00:00.000Z",
      "expiresAt": null,
      "urlChangedAt": null,
      "disabledAt": null
    }
  ],
  "nextCursor": "812"
}
```

Sem nenhum link, ou com um `after` depois do último: `{ "links": [], "nextCursor": null }`.

| Erro | Quando |
| --- | --- |
| 400, novo | `after` não é um número inteiro de 1 a 2.147.483.647 |
| 401 | sem login, como hoje |
| 429 | mais de 60 consultas à lista em 1 minuto, como hoje |

O banco não muda.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Páginas de 100 | é o número da lista de aparelhos. Deixa a página inicial leve, e quem usa à mão quase nunca passa da primeira |
| `{ links, nextCursor }` e `after` | é o formato de `GET /links/:id/devices`, então a API tem um jeito só de paginar |
| Trocar o formato, em vez de paginar só quando pedirem | se o pedido sem `after` continuasse trazendo tudo, o problema também continuaria |
| O cursor é o `id` do último link da página, e não um número de linhas a pular | a lista já segue o `id`, que nunca muda. Pulando linhas, excluir um link faria outro sumir da próxima página |
| Buscar 101 links para saber se há outra página | evita uma segunda consulta só para contar |
| O foco vai para "Seus links", e não para o título do linkurto | o formulário de criar fica entre os dois, e quem usa o teclado passaria por ele a cada página |
| Voltar à primeira página depois de criar | o PRD 0003 promete que o link novo aparece na lista, com o botão de copiar. Ficar na página deixaria só o aviso |
| Continuar com 60 consultas por minuto | percorrer 1.000 links gasta 10, e cada consulta ficou mais leve |

Este PRD muda a decisão "sem paginação" do [PRD 0014](0014-teto-de-links.md) e a do [PRD 0003](0003-tela-de-links.md), em que a lista mostra todos os links.

## Ameaças

| Ameaça | Resposta |
| --- | --- |
| Pedir a lista cheia sem parar, para ocupar a API e a tela | no máximo 100 links por pedido, e 60 pedidos por minuto em cada conta |
| Usar o `after` para ver links de outra conta | a consulta filtra sempre pela conta da sessão, e o `after` só escolhe o ponto de partida |
| Mandar um texto malicioso no `after` | só um número inteiro passa, e ele vai separado do comando SQL |

## Logs

Nenhuma linha nova: listar é uma leitura, que a regra **Logs** não registra, e todo 429 já sai no log, somado.

## Limites conhecidos

- "Voltar para seus links", nas estatísticas, leva à primeira página, e não à que a pessoa estava. O "voltar" do navegador leva à certa.
- Um link criado em outra aba só aparece na primeira página.
- Com a janela de editar ou excluir aberta, o "voltar" do navegador troca a lista por trás dela, e a janela continua aberta, com o nome do link certo. Os avisos "Link excluído" e "Link atualizado" também continuam na tela ao trocar de página.

## Testes

| O quê | Onde |
| --- | --- |
| Páginas de 0, 100, 101 e mais de 1.000 links, exclusão entre duas páginas, `after` inválido e de outra conta, limite por minuto | `backend/test/links.e2e-spec.ts`, com banco de verdade |
| Trocar de página, foco, anúncio, criar, editar e excluir na segunda página, página vazia, `after` inválido e limite | `frontend/e2e/links.spec.ts` |
| Acessibilidade da primeira e da segunda página, e dos avisos | `frontend/e2e/accessibility.spec.ts` |
| Tamanho da página com 1.000 links | medido à mão, antes e depois, com o resultado no PR |

Os testes que leem a resposta de `GET /links` como lista passam a ler `links`, sem perder nenhuma asserção.
