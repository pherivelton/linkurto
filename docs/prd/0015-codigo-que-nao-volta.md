# 0015 - Código que não volta

**Status:** Entregue ([PR #40](https://github.com/pherivelton/linkurto/pull/40))

## Problema

Excluir um link, ou a conta, libera o código dele. Outra pessoa pode criar um link com o mesmo código, e quem abrir o endereço antigo, já impresso ou enviado, chega a um site escolhido por ela.

## Objetivo

Um código usado uma vez nunca leva a outro link. O endereço de um link excluído para de funcionar e continua assim.

## Requisitos

Código aposentado:

- [x] Depois de excluir um link ou a conta, criar outro com o mesmo código responde 409 para qualquer pessoa, até para quem o criou. O endereço antigo continua respondendo 404.
- [x] Um código em uso e um aposentado dão a mesma mensagem.
- [x] Um código sorteado que já foi usado é trocado por outro, sem erro.
- [x] Excluir e criar ao mesmo tempo nunca entrega o código. Se uma parte da exclusão falhar, nada é apagado nem aposentado.
- [x] No banco fica só uma marca do código, sem o código, a conta nem a data. Excluir um link apaga também as falhas de clique dele, que guardam o código, como a exclusão da conta já faz.
- [x] Sem a chave das marcas, ou com uma de menos de 32 caracteres, a API não inicia e diz qual variável falta.
- [x] O comando `delete-account`, do [PRD 0013](0013-controle-de-abuso.md), recusa uma chave que a API nunca usou naquele banco, e nada é apagado. Acrescentado depois da entrega.
- [x] Ao iniciar com uma chave nova naquele banco, a API escreve uma linha no log. Com uma chave que ele já conhece, não. Acrescentado depois da entrega.

Limite de códigos próprios:

- [x] Uma conta cria no máximo 20 links com código próprio em 24 horas. O próximo responde 429 e não grava nada, mesmo com pedidos simultâneos.
- [x] Só os links criados contam: um código recusado não gasta o limite. Excluir um link não devolve a vaga.
- [x] Acima do limite, criar com código sorteado e excluir links continuam funcionando.
- [x] Uma conta não gasta o limite da outra.
- [x] Excluir a conta e criar outra com o mesmo e-mail não zera a contagem.

Tela:

- [x] A confirmação de excluir o link diz que o código não poderá ser usado de novo. A de excluir a conta diz o mesmo dos códigos de todos os links.
- [x] O aviso do limite aparece no campo do código e mantém o que foi digitado.
- [x] `/privacidade` diz que, depois da exclusão, fica uma marca do código, que não mostra qual ele era, e que quem administra o linkurto consegue conferir se um código já foi usado. Diz também que a contagem do limite continua por até 24 horas depois de excluir a conta.
- [x] As telas alteradas passam no axe e continuam funcionando só com o teclado.

## Fora do escopo

- Desfazer a exclusão, ou devolver o código a quem o criou.
- Trocar a chave sem perder as marcas.
- Aposentar os códigos excluídos antes desta mudança: eles não deixaram registro e continuam livres.
- Mostrar na tela quantos códigos próprios ainda cabem no dia.

## API

Nenhuma rota, campo de entrada ou resposta de sucesso muda.

| Rota | Quando | Resposta |
| --- | --- | --- |
| `POST /links` | o código está em uso ou aposentado | 409, `code: já está em uso ou já foi usado`. Antes, `code: já está em uso` |
| `POST /links` | a conta já criou 20 links com código próprio em 24 horas | 429, `code: você já criou 20 links com código próprio nas últimas 24 horas. Sem ele, o link recebe um código sorteado` |

O limite de 30 links por hora, do [PRD 0013](0013-controle-de-abuso.md), continua valendo e soma os dois tipos de código.

## Banco de dados

Uma migration cria a tabela `retired_codes`, com uma coluna só: o HMAC-SHA-256 do código, que é a chave primária. Nenhuma tabela existente muda.

Ao iniciar, a API grava nela também a marca de um código vazio, que nenhum link pode ter. É com ela que o `delete-account` confere a chave. Se não puder ser gravada, a API não inicia.

## Configuração

`RETIRED_CODES_KEY`, em `backend/.env`, é obrigatória e não tem padrão. O README traz o comando que a gera. **Ela precisa de uma cópia guardada fora do banco e do servidor.**

## Logs

| Quando | Nível | Mensagem | Campos |
| --- | --- | --- | --- |
| a API inicia com uma chave nova naquele banco | `warn` | `Chave dos códigos excluídos nova neste banco` | nenhum |

A linha sai uma vez só para cada chave. Ela sai também quando é normal: com um banco novo e no primeiro início depois da atualização que criou a marca da chave. Ela não diz nada sobre a chave.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Reservar para sempre e para todos | um endereço divulgado não tem prazo para ser aberto. Devolver o código a quem o criou exigiria guardar de quem ele era, mesmo depois de a conta ser excluída |
| Guardar uma marca, e não o código | a pessoa pode ter escrito algo pessoal nele e pediu para excluir |
| HMAC com uma chave, e não um hash simples | há só 47.952 códigos próprios de 3 caracteres. Sem chave, quem copiasse o banco testaria todos em um instante |
| Chave fora do banco e sem padrão | uma cópia do banco sozinha não basta para descobrir os códigos, e um valor padrão seria público |
| Conferir a marca depois de inserir o link, na mesma transação | antes, uma exclusão em andamento passaria despercebida. Inserir espera essa exclusão terminar |
| 20 códigos próprios por dia | sem isso, criar e excluir sem parar aposentaria até 720 por dia. O limite fica na criação para nunca impedir alguém de excluir |
| Contar só os links criados | quem procura um nome livre tenta vários, e só um link criado ocupa um código. O limite de 30 por hora já segura as tentativas |
| Contagem na memória, como as outras | já existe no projeto |
| Contar pelo e-mail, e não pela conta | uma conta recriada com o mesmo e-mail é outra para o banco, e começaria do zero. Fica só o hash do e-mail, porque a contagem dura até 24 horas depois da exclusão |
| A mensagem do 409 cita os dois casos | só "já está em uso" confundiria quem acabou de excluir o link |

Este PRD muda uma decisão do [PRD 0005](0005-codigo-proprio-e-validade.md), em que excluir o link liberava o código, e elimina um limite conhecido do [PRD 0010](0010-minha-conta.md) e outro do [PRD 0013](0013-controle-de-abuso.md).

## Ameaças

Levantadas com a skill `security-and-hardening`. O que há de valor é a confiança em um endereço já divulgado.

| Ameaça | Resposta |
| --- | --- |
| Pegar o código de um link excluído para levar as pessoas a um golpe | o código fica aposentado para todos |
| Excluir o próprio link de golpe e recriá-lo com o mesmo código | o mesmo |
| Criar no instante exato da exclusão | a marca é gravada na transação que apaga o link, e a criação a confere depois de inserir |
| Queimar códigos bons, criando e excluindo sem parar | 20 por dia em cada e-mail, mesmo que a conta seja excluída e recriada. Várias contas somam mais, e cada uma exige um e-mail confirmado |
| Copiar o banco e testar códigos até achar as marcas | sem a chave, não dá para calcular nenhuma |
| Descobrir que um código já existiu: o endereço responde 404, e criar com ele responde 409 | não dá para evitar sem liberar o código. A resposta não diz de quem era nem para onde levava, e cada tentativa gasta o limite de 30 por hora |
| A chave vazar pelo repositório ou pelo log | o `.env.example` vem sem valor, o erro ao iniciar mostra só o nome da variável, e os testes usam uma chave falsa |

## Limites conhecidos

- **Perder ou trocar a chave libera todos os códigos aposentados.** O único aviso é a linha no log, e a API inicia assim mesmo. As marcas antigas deixam de bater, e não há como refazê-las. Voltar a chave antiga as recupera, mas libera os códigos excluídos enquanto a outra estava em uso, e os links criados nesse tempo continuam abrindo.
- `delete-account` aceita qualquer chave com que a API já iniciou naquele banco: a antiga, depois de uma troca, ou uma errada, usada por engano. As marcas não dizem qual é a atual. Pelo mesmo motivo, iniciar de novo com uma chave já usada não deixa linha no log, mesmo que seja a errada.
- Desfazer a migration apaga as marcas e também libera os códigos. Voltar uma cópia antiga do banco perde as que vieram depois dela.
- Apagar um link direto no banco, sem passar pela API, não deixa marca e libera o código.
- Quem tem a chave e o banco consegue testar se um código já foi usado.
- Excluir um link por engano perde o código de vez.
- Quem exclui a conta e a recria no mesmo dia continua com o limite já gasto.
- O limite de 20 fica na memória de cada backend e zera ao reiniciar. Os códigos aposentados não: eles vêm do banco.
- Uma falha de clique gravada durante a exclusão guarda o código até a limpeza de 30 dias.

## Testes

| O quê | Onde |
| --- | --- |
| Código aposentado ao excluir o link e a conta, exclusão e criação simultâneas, falha no meio, sorteio repetido, limite e contas separadas | `backend/test/`, com banco de verdade |
| Chave ausente ou curta | `backend/src/config/env.spec.ts` |
| Chave diferente da API no `delete-account` | `backend/test/moderation.e2e-spec.ts` |
| Linha no log com uma chave nova | `backend/test/logs.e2e-spec.ts` |
| Avisos de exclusão, aviso do limite no campo e acessibilidade | `frontend/e2e/` |
