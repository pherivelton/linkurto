# 0003 - Tela de links

**Status:** Entregue ([PR #15](https://github.com/pherivelton/linkurto/pull/15))

## Problema

Hoje só dá para usar o encurtador chamando a API à mão. O frontend ainda é o modelo inicial do Next.js. Além disso, quem abre um link curto que não existe vê um texto em JSON.

## Objetivo

Criar, ver, copiar e excluir links curtos pelo navegador, sem conhecer a API.

## Requisitos

Criar e listar:

- [x] A página inicial tem um campo de URL. Ao enviar, o novo link aparece no topo da lista sem recarregar a página à mão.
- [x] Se a API recusar a URL, a mensagem aparece junto do campo e o texto digitado continua lá.
- [x] A lista mostra, do mais novo para o mais antigo: link curto completo, URL original, total de cliques e data de criação.
- [x] Sem nenhum link, a tela explica como criar o primeiro.
- [x] URLs longas não quebram o layout.

Copiar e excluir:

- [x] Um botão copia o link curto completo e confirma que copiou. Se o navegador não permitir a cópia, a tela avisa.
- [x] Excluir pede confirmação e diz qual link será apagado. Depois, o link some da lista.
- [x] Excluir um link que já foi apagado em outra aba atualiza a lista, sem mostrar erro.

Erros:

- [x] Com a API fora do ar, a tela mostra uma mensagem e um botão para tentar de novo.
- [x] Abrir no navegador um link curto que não existe mostra uma página simples em português. A resposta continua sendo 404, e quem não pede HTML continua recebendo JSON.

Qualidade:

- [x] Tudo funciona só com o teclado, e as mensagens de sucesso e erro são anunciadas por leitores de tela.
- [x] A tela funciona a partir de 360 px de largura, nos temas claro e escuro.
- [x] O idioma da página é `pt-BR`, e o título da aba é o do linkurto.

## Fora do escopo

- Login: [PRD 0004](0004-login.md).
- Escolher o código ou a validade: [PRD 0005](0005-codigo-proprio-e-validade.md).
- Gráficos: [PRD 0006](0006-estatisticas-de-cliques.md).
- Busca, filtros e paginação. A lista mostra todos os links, o que basta para uso local. Depois, o [PRD 0014](0014-teto-de-links.md) limitou o total a 1.000 por conta, e o [PRD 0017](0017-lista-em-paginas.md) dividiu a lista em páginas.
- Atualizar os cliques sozinho. O número muda ao recarregar a página.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Só o servidor do Next.js fala com a API, usando `API_URL` | o endereço da API não vai para o navegador, e não é preciso liberar acesso entre origens (CORS) no backend |
| O link curto é montado com `API_URL` | no uso local, o endereço da API e o do redirecionamento são o mesmo; uma variável separada só faz falta se o projeto for publicado |
| A validação continua na API | a mesma regra em dois lugares acaba ficando diferente |
| O backend devolve a página de link inexistente | redirecionar para o frontend trocaria o 404 por um 302, e o erro dependeria de o frontend estar no ar |
| Sem biblioteca de componentes | são um formulário, uma lista e uma confirmação; HTML e Tailwind, já instalado, bastam |
| Testes no navegador com Playwright | os requisitos são de tela, e o Vitest não testa componentes assíncronos do servidor do Next.js |
| O job do Playwright na CI é obrigatório para o merge | um teste opcional acaba ignorado; a regra da `main` no GitHub muda junto |
