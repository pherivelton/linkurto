# 0001 - API de links

**Status:** Entregue ([PR #7](https://github.com/pherivelton/linkurto/pull/7)). Escrito depois do código, para registrar o contexto.

## Problema

URLs longas são ruins de compartilhar, e o sistema ainda não tinha como guardar uma versão curta delas.

## Objetivo

Criar, listar e excluir links curtos por uma API HTTP, que será usada pela tela em Next.js.

## Requisitos

- [x] `POST /links` recebe uma URL e devolve o link com um código de 6 letras ou números (201).
- [x] URL ausente, inválida, com mais de 2048 caracteres ou que não seja `http`/`https` é recusada (400).
- [x] `GET /links` lista os links, do mais novo para o mais antigo (200).
- [x] `DELETE /links/:id` exclui o link (204); id inexistente responde 404 e id inválido, 400.
- [x] Dois links nunca têm o mesmo código, mesmo com requisições simultâneas.

## Fora do escopo

- Redirecionamento e contagem de cliques: [PRD 0002](0002-redirecionamento-e-cliques.md).
- Paginação da lista.
- Login: qualquer pessoa com acesso à API pode listar e excluir links. Mudou no [PRD 0004](0004-login.md).
- Escolher o próprio código ou editar um link.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Código aleatório, e não sequencial | um código sequencial permitiria descobrir os links dos outros contando |
| 6 caracteres entre letras e números | cerca de 56 bilhões de combinações, com o link ainda curto |
| Unicidade garantida pelo banco, com novo sorteio (até 5 tentativas) | consultar antes de salvar falha com duas requisições simultâneas |
| Só `http` e `https` | evita links como `javascript:...` no redirecionamento |
| A mesma URL pode ter vários links | mais simples, e permite medir cliques separadamente |
