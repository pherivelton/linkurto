# PRDs

Um PRD (documento de requisitos do produto) por funcionalidade. Ele registra o que foi feito e por quê, para quem chegar depois entender o contexto sem ler todo o código.

| PRD | Status |
| --- | --- |
| [0001 - API de links](0001-api-de-links.md) | Entregue |
| [0002 - Redirecionamento e contagem de cliques](0002-redirecionamento-e-cliques.md) | Rascunho |

## Como usar

1. Copie [modelo.md](modelo.md) para `NNNN-nome-da-funcionalidade.md`, com o próximo número, e adicione à tabela acima.
2. O PRD começa como **Rascunho**. Ele passa para **Aprovado** quando as questões em aberto forem respondidas, e só então o código começa.
3. O PR da funcionalidade muda o status para **Entregue** e atualiza o PRD se algo mudou no caminho.

Correções de bugs, dependências e ajustes de configuração não precisam de PRD.

Um PRD entregue é histórico. Se uma funcionalidade nova mudar uma decisão antiga, registre no PRD novo e coloque um link no antigo.
