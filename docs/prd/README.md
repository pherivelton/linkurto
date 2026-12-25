# PRDs

Um PRD (documento de requisitos do produto) por funcionalidade. Ele registra o que foi feito e por quê, para quem chegar depois entender o contexto sem ler todo o código.

| PRD | Status |
| --- | --- |
| [0001 - API de links](0001-api-de-links.md) | Entregue |
| [0002 - Redirecionamento e contagem de cliques](0002-redirecionamento-e-cliques.md) | Entregue |
| [0003 - Tela de links](0003-tela-de-links.md) | Entregue |
| [0004 - Login](0004-login.md) | Entregue |
| [0005 - Código próprio e validade](0005-codigo-proprio-e-validade.md) | Entregue |
| [0006 - Estatísticas de cliques](0006-estatisticas-de-cliques.md) | Entregue |
| [0007 - Proteção do login](0007-protecao-do-login.md) | Entregue |
| [0008 - Validação no cadastro](0008-validacao-no-cadastro.md) | Entregue |
| [0009 - Aparelhos que abriram o link](0009-aparelhos-que-abriram-o-link.md) | Entregue |

Os PRDs 0003 a 0006 formam um ciclo e são feitos nessa ordem: a tela é a base dos outros, e as estatísticas dependem do login para mostrar só os links da própria pessoa. O uso é local; publicar na internet fica fora deste ciclo. O plano desse ciclo está no histórico do git.

O ciclo atual é o do PRD 0009, com o plano em [tasks/plan.md](../../tasks/plan.md).

## Como usar

1. Copie [modelo.md](modelo.md) para `NNNN-nome-da-funcionalidade.md`, com o próximo número, e adicione à tabela acima.
2. O PRD começa como **Rascunho**. Ele passa para **Aprovado** quando as questões em aberto forem respondidas, e só então o código começa.
3. O PR da funcionalidade muda o status para **Entregue** e atualiza o PRD se algo mudou no caminho.

Correções de bugs, dependências e ajustes de configuração não precisam de PRD.

Um PRD entregue é histórico. Se uma funcionalidade nova mudar uma decisão antiga, registre no PRD novo e coloque um link no antigo.
