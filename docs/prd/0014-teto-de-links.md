# 0014 - Teto de links

**Status:** Entregue ([PR #37](https://github.com/pherivelton/linkurto/pull/37))

## Problema

Uma conta cria até 30 links por hora, mas nada limita o total. A lista mostra todos de uma vez, sem limite de consultas. Com o tempo, uma conta só pode deixar a API lenta para todo mundo.

## Objetivo

Cada conta tem um número máximo de links e de pedidos por minuto. Quem usa o linkurto à mão não percebe a diferença.

## Requisitos

Teto:

- [x] Uma conta tem no máximo 1.000 links, contando os expirados e os desativados. Criar mais um responde 409 e não grava nada.
- [x] A tela mostra o motivo e mantém o que foi digitado. Excluir um link permite criar outro.
- [x] Uma URL com caracteres de controle responde 400, ao criar e ao editar. Tab e quebra de linha são a exceção: eles são removidos, e o link é gravado sem eles. Links que já os têm continuam abrindo e podem ser editados e excluídos.
- [x] Quem já tem mais de 1.000 não perde nenhum: continua vendo, editando e excluindo todos, e só não cria.

Limites por minuto:

- [x] Uma conta lista os links no máximo 60 vezes por minuto. A próxima responde 429, e a tela diz para esperar no lugar da lista. O resto da página continua funcionando.
- [x] Uma conta edita e exclui no máximo 60 vezes por minuto, somando os dois. O próximo pedido responde 429, nada muda, e a janela aberta mostra o motivo.
- [x] As contagens são separadas: listar não gasta o limite de editar e excluir, nem o das estatísticas e dos aparelhos.
- [x] Pedidos com dados inválidos não contam.
- [x] Uma conta não gasta os limites da outra, e abrir links não é afetado.

## Fora do escopo

- Paginação, busca e filtros na lista. A paginação foi feita depois, no [PRD 0017](0017-lista-em-paginas.md).
- Mostrar quantos links ainda cabem na conta.
- Um teto diferente para cada conta, ou mudá-lo sem alterar o código.

## API

Nenhuma rota, campo de entrada ou resposta de sucesso muda. Estes erros são novos, menos o 400, que antes valia só para o caractere nulo:

| Rota | Quando | Resposta |
| --- | --- | --- |
| `POST /links` | a conta já tem 1.000 links | 409, `Você já tem 1.000 links, o máximo de cada conta. Exclua um para criar outro` |
| `POST /links` e `PATCH /links/:id` | a URL tem caracteres de controle, menos tab e quebra de linha | 400, `url: não pode ter caracteres de controle` |
| `GET /links` | mais de 60 em 1 minuto | 429, `Muitas consultas em pouco tempo. Espere 1 minuto e tente de novo` |
| `PATCH /links/:id` e `DELETE /links/:id` | mais de 60 em 1 minuto, somados | 429, `Muitas mudanças em pouco tempo. Espere 1 minuto e tente de novo` |

## Decisões

| Decisão | Motivo |
| --- | --- |
| Teto de 1.000, sem paginação | a lista fica em cerca de 2 MB no pior caso comum, e a tela quase não muda. À mão, quase ninguém chega lá |
| 409 no teto, e não 429 | esperar não resolve: é preciso excluir um link. O 403 também não serve, porque a tela o mostra como conta bloqueada |
| Links expirados e desativados contam | eles também aparecem na lista, e é o tamanho dela que o teto limita |
| O pedido recusado pelo teto gasta o limite de 30 por hora | já é assim com um código em uso, e evita consultas repetidas sem parar |
| Recusar caracteres de controle na URL | muitos ocupam 6 bytes na resposta e dobrariam o tamanho máximo da lista. Um endereço de verdade não os tem |
| Remover tab e quebra de linha, em vez de recusar | os navegadores fazem o mesmo, e uma URL colada com uma quebra de linha no fim continua funcionando |
| 60 por minuto para listar | a tela recarrega a lista a cada link criado, editado ou excluído. É o número das estatísticas |
| 60 por minuto para editar e excluir | cada um passa por uma janela de confirmação ou formulário, então ninguém chega perto disso à mão |
| Contagens separadas | senão, excluir vários links impediria de ver a lista ou as estatísticas |
| Contagem na memória, como as outras | já existe no projeto |

Este PRD muda duas decisões antigas: a do [PRD 0013](0013-controle-de-abuso.md), em que listar, editar e excluir não tinham limite, e a do [PRD 0003](0003-tela-de-links.md), em que a lista não tinha tamanho máximo.

## Ameaças

Levantadas com a skill `security-and-hardening`.

| Ameaça | Resposta |
| --- | --- |
| Acumular links até a lista pesar para todos | teto de 1.000 em cada conta |
| Encher a lista com URLs de caracteres de controle, que pesam mais | recusados ao criar e ao editar |
| Pedir a lista cheia sem parar | 60 por minuto em cada conta |
| Editar ou excluir sem parar para ocupar o banco | 60 por minuto em cada conta, somados |
| Criar vários links ao mesmo tempo para passar do teto | o limite de 30 por hora segura: ver os limites conhecidos |
| Gastar o limite de outra pessoa | a contagem usa a conta da sessão, e não um dado do pedido |

## Limites conhecidos

- Contar e gravar são dois passos. Pedidos simultâneos podem passar do teto, em no máximo 29 links.
- Uma URL com letras de outros alfabetos ocupa até 3 vezes mais, então a resposta de `GET /links` pode chegar a uns 6 MB. A página pesa mais, porque traz cada URL duas vezes: no HTML e nos dados do React. Resolvido no [PRD 0017](0017-lista-em-paginas.md), com páginas de 100 links.
- Cada backend conta os limites por minuto na própria memória, e eles zeram ao reiniciar. O teto não: ele vem do banco.
- Várias contas somam vários limites.
- Quem tem links desativados não pode excluí-los, então eles ocupam lugar no teto até serem reativados.

## Testes

| O quê | Onde |
| --- | --- |
| Teto, limites, contagens separadas e outra conta | `backend/test/`, com banco de verdade |
| O aviso do teto no formulário, e o do limite na lista e nas janelas de editar e excluir | `frontend/e2e/` |
| Acessibilidade da lista com o aviso | `frontend/e2e/accessibility.spec.ts` |
