# 0005 - Código próprio e validade

**Status:** Entregue ([PR #20](https://github.com/pherivelton/linkurto/pull/20))

## Problema

O código é sempre sorteado, como `/aB3xK9`, e é difícil de lembrar ou ditar. Além disso, todo link vale para sempre, mesmo o de uma promoção que já acabou.

## Objetivo

Ao criar um link, dá para escolher o final do endereço, como `/meu-curso`, e a data em que ele deixa de funcionar. As duas opções são independentes e opcionais.

## Requisitos

Código próprio:

- [x] `POST /links` aceita `code`. Sem ele, o código continua sendo sorteado como hoje.
- [x] O código próprio tem de 3 a 30 caracteres: letras minúsculas sem acento, números e hífen, sem hífen no começo ou no fim. Fora disso, responde 400.
- [x] Código já usado responde 409, mesmo com duas requisições simultâneas, e não é trocado por outro.
- [x] Nomes de rotas da API, como `links` e `auth`, são recusados (400).
- [x] Os códigos sorteados que já existem continuam funcionando e diferenciando maiúsculas de minúsculas.

Validade:

- [x] `POST /links` aceita `expiresAt`, com data, hora e fuso. Data inválida ou no passado responde 400.
- [x] Depois da validade, `GET /:code` e `HEAD /:code` respondem 410, não redirecionam e não contam clique.
- [x] No navegador, o link expirado mostra uma página simples dizendo que ele expirou.
- [x] Sem `expiresAt`, o link não expira. Os links que já existem também não.
- [x] `GET /links` devolve `expiresAt`, e o link expirado continua na lista até ser excluído.

Tela:

- [x] O formulário tem os dois campos opcionais. O código digitado com maiúsculas vira minúsculas.
- [x] A tela diz quando o código já está em uso, sem apagar o que foi preenchido.
- [x] A validade é escolhida e mostrada no horário do computador da pessoa.
- [x] A lista mostra a validade e destaca os links expirados.

## Fora do escopo

- Mudar o código, a URL ou a validade depois de criar. É preciso excluir e criar outro. A URL e a validade passaram a poder ser editadas depois, no [PRD 0011](0011-editar-link.md).
- Validade por número de cliques.
- Apagar links expirados sozinho.
- Senha no link.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Código próprio só com minúsculas | `/Promo` e `/promo` seriam links diferentes, o que confunde quem digita o endereço |
| O banco garante que o código é único | consultar antes de salvar falha com duas requisições simultâneas, como no [PRD 0001](0001-api-de-links.md) |
| 409 no código próprio repetido, sem novo sorteio | a pessoa escolheu aquele nome, e trocar sem avisar seria pior que recusar |
| 410 para link expirado, e não 404 | diz que o link existiu e acabou, e permite uma mensagem melhor |
| A validade é conferida no mesmo comando que soma o clique | conferir antes permitiria contar um clique depois do prazo |
| O link expirado mantém o código ocupado | reaproveitar um endereço já divulgado levaria as pessoas ao lugar errado; excluir o link liberava o código, e o [PRD 0015](0015-codigo-que-nao-volta.md) mudou isso |
