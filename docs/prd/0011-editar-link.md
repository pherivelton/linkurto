# 0011 - Editar link

**Status:** Entregue ([PR #31](https://github.com/pherivelton/linkurto/pull/31))

## Problema

Para corrigir uma URL errada ou mudar a validade, é preciso excluir o link e criar outro. Isso apaga os cliques e os aparelhos, e o link já divulgado para de funcionar até ser recriado com o mesmo código. Quem tem um link com código sorteado nem consegue recriá-lo. O [PRD 0005](0005-codigo-proprio-e-validade.md) deixou a edição de fora.

## Objetivo

A pessoa dona do link muda a URL de destino e a validade, e o endereço curto, os cliques e os aparelhos continuam os mesmos.

## Requisitos

API:

- [x] `PATCH /links/:id` aceita `url`, `expiresAt` ou os dois, e responde 200 com o link atualizado. O que não for enviado não muda.
- [x] `url` e `expiresAt` seguem as mesmas regras da criação. Fora delas, responde 400, e nada muda.
- [x] `expiresAt: null` tira a validade. Uma data futura em um link expirado faz ele voltar a abrir.
- [x] Um pedido sem nenhum dos dois campos, ou com `code`, responde 400.
- [x] Sem login responde 401, `id` inválido responde 400, e o link de outra pessoa responde 404, igual a um que não existe.
- [x] O próximo acesso ao link curto já vai para a URL nova.
- [x] O total, os cliques, as origens e os aparelhos não mudam com a edição.
- [x] `GET /links` e a resposta da edição trazem `urlChangedAt`, com a data da última troca de URL. Ela começa vazia e não muda quando só a validade muda ou quando a URL enviada é igual à atual.

Tela:

- [x] Cada link da lista tem um botão "Editar", que abre um formulário com a URL e a validade atuais. O código aparece, mas não dá para mudar.
- [x] A validade é mostrada e escolhida no horário do computador da pessoa, e dá para removê-la.
- [x] Mudar só a URL de um link expirado funciona, sem exigir outra validade.
- [x] Se a API recusar, a mensagem aparece junto do campo, e o que foi digitado continua lá.
- [x] Ao salvar, a lista mostra os dados novos, um aviso confirma, e o foco volta ao botão "Editar". Cancelar não muda nada.
- [x] Um link excluído em outra aba avisa que ele não existe mais e atualiza a lista.
- [x] Quando a URL já foi trocada, a lista mostra a data da troca, porque os cliques anteriores foram para outro endereço.
- [x] Funciona em 360 px de largura, só com o teclado e com leitor de tela.

## Fora do escopo

- Mudar o código: quebraria o link já divulgado. Quem quiser outro cria um link novo.
- Histórico dos endereços anteriores, e separar os cliques de cada um.
- Editar vários links de uma vez.
- Busca e paginação da lista.
- Layout: o formulário usa os componentes e o estilo de hoje. O visual é uma etapa própria, depois das funcionalidades.

## Banco de dados

Uma migration acrescenta `urlChangedAt` (`timestamptz`, pode ficar vazia) à tabela `links`.

## Decisões

| Decisão | Motivo |
| --- | --- |
| `PATCH`, e só com os campos que mudaram | reenviar uma validade que já passou seria recusado, e a pessoa não conseguiria corrigir a URL de um link expirado |
| `null` tira a validade, e campo ausente não muda nada | são duas intenções diferentes, e a API precisa distinguir uma da outra |
| Recusar `code` e qualquer outro campo, em vez de ignorar | ignorar faria quem chama a API achar que o código mudou |
| O próprio `UPDATE` compara a URL nova com a atual | comparar antes erraria a data da troca com duas edições ao mesmo tempo |
| Formulário em um diálogo na lista, como o de exclusão | a lista já tem todos os dados, e uma página nova exigiria mais uma rota na API |
| Guardar só a data da última troca de URL | explica números que parecem errados e ajuda a avaliar uma denúncia no [PRD 0013](0013-controle-de-abuso.md); o histórico completo não tem uso hoje |
| Salvar sem mudar nada só fecha a janela | não há o que enviar, e dizer que o link foi atualizado seria falso |
| Enquanto salva, não dá para cancelar nem fechar com Esc | a gravação continuaria, e pareceria que não |
| Se duas abas editarem, vale a última | cada pessoa edita só os próprios links, então o conflito é raro |

## Ameaças

Levantadas com a skill `security-and-hardening`.

| Ameaça | Resposta |
| --- | --- |
| Editar o link de outra pessoa | a própria atualização filtra pela pessoa dona, e o 404 é igual ao de um link que não existe |
| Trocar a URL por `javascript:` ou outro endereço perigoso | as regras são as mesmas da criação: só `http` e `https` |
| Mudar outros campos pelo pedido, como `clicks` ou `userId` | só `url` e `expiresAt` chegam ao banco |
| Divulgar um link bom e depois apontá-lo para um golpe | **risco que permanece**, porque é o que a edição permite. O PRD 0013 desativa o link pelo código, qualquer que seja o destino, e `urlChangedAt` mostra que houve troca |
| Um link desativado voltar ao ar com uma edição | regra do PRD 0013: um link desativado não pode ser editado |

## Limites conhecidos

- A tela não diz quais cliques foram para cada endereço, só quando a troca aconteceu.
- Quem abriu o link antes da troca continua na página antiga. Os próximos acessos não ficam presos nela, porque o redirecionamento já é enviado com `no-store`.
- Uma validade no último dia de 9999, que só a API aceita, não pode ser editada direito pela tela.
- O aviso "Link atualizado" continua na página depois de excluir o mesmo link, e em uma lista longa pode ficar fora da parte visível. No celular, com o texto em 200%, o campo da validade não mostra a data inteira. Ficam para a etapa de layout.
- A parte do leitor de tela foi conferida com o axe e pelos nomes, avisos e foco nos testes. Ninguém a usou com um leitor de tela de verdade.

## Testes

| O quê | Onde |
| --- | --- |
| Cada combinação de campos, link expirado, permissões e números que não podem mudar | `backend/test/links.e2e-spec.ts`, com banco de verdade |
| Diálogo, fuso, erros, foco e acessibilidade | `frontend/e2e/` |
