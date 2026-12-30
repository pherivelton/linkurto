# 0006 - Estatísticas de cliques

**Status:** Entregue ([PR #21](https://github.com/pherivelton/linkurto/pull/21))

## Problema

Cada link mostra só o total de cliques. Não dá para saber quando ele foi usado nem de onde as pessoas vieram.

## Objetivo

Ver, para cada link, os cliques por dia e os sites de onde eles vieram.

## Requisitos

Registro:

- [x] Cada `GET /:code` que redireciona registra a data e a origem do clique, além de somar no total. O [PRD 0009](0009-aparelhos-que-abriram-o-link.md) criou exceções, como o link usado em uma imagem ou carregado antes do clique, e um teto de cliques registrados por link.
- [x] O registro e a soma acontecem juntos: se um falhar, o outro também não acontece. Acessos simultâneos são todos registrados.
- [x] `HEAD`, link inexistente e link expirado não registram nada.
- [x] A origem é só o domínio do site anterior, como `github.com`. Sem essa informação, ou com um valor inválido, o clique entra como "Direto ou desconhecido", e o redirecionamento funciona igual.
- [x] Excluir o link apaga os cliques dele.

Consulta:

- [x] `GET /links/:id/stats?days=30` devolve o total do link, os cliques de cada dia do período e as 10 origens com mais cliques. Dias sem clique aparecem com 0.
- [x] `days` aceita 7, 30 ou 90, com 30 como padrão. Outro valor responde 400. Depois, o [PRD 0009](0009-aparelhos-que-abriram-o-link.md) tirou o período de 90 dias.
- [x] Sem login responde 401, e o link de outra pessoa responde 404.

Tela:

- [x] Cada link da lista leva a uma página com um gráfico por dia, as origens e a escolha do período.
- [x] Os números do gráfico também podem ser lidos em uma tabela, por teclado e por leitor de tela.
- [x] Se o link tem cliques anteriores a esta funcionalidade, a tela diz quantos são e que não há histórico deles.
- [x] Um link sem cliques no período mostra uma mensagem, e não um gráfico vazio.

## Fora do escopo

- País, cidade, navegador e aparelho. Menos o país, vieram no [PRD 0009](0009-aparelhos-que-abriram-o-link.md).
- Visitantes únicos e identificação de robôs, como no [PRD 0002](0002-redirecionamento-e-cliques.md).
- Exportar os dados, e comparar links.
- Apagar ou resumir cliques antigos. No uso local, a tabela cresce pouco. Isso mudou no [PRD 0009](0009-aparelhos-que-abriram-o-link.md), que os apaga depois de 30 dias.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Uma linha por clique, em uma tabela nova | permite agrupar por dia e por origem; é o caminho que o PRD 0002 já previa |
| Manter o total em `links.clicks` | a lista continua rápida, e o total inclui os cliques sem histórico |
| Guardar só o domínio de origem, sem IP, navegador ou endereço completo | o endereço completo pode ter dados pessoais, e nada na tela precisa deles. O IP e o navegador passaram a ser guardados por aparelho no [PRD 0009](0009-aparelhos-que-abriram-o-link.md) |
| O dia segue sempre o fuso `America/Sao_Paulo` | em UTC, um clique às 22h em São Paulo cairia no dia seguinte; um fuso por pessoa não faz falta no uso local |
| Gráfico de barras sem biblioteca | é um único gráfico simples; HTML e CSS bastam |

Limite conhecido: muitos sites e aplicativos não informam a origem. "Direto ou desconhecido" deve ser a maior fatia, e isso não é um defeito.

## Segurança

Revisão feita com a skill `security-and-hardening`, antes de codar e antes do PR.

| Risco | O que protege |
| --- | --- |
| Ver os números do link de outra pessoa | a consulta filtra pelo dono, e o 404 é igual ao de um link que não existe |
| Guardar dados pessoais que vêm no endereço de origem | só o domínio é gravado, sem usuário, senha, caminho ou parâmetros |
| Origem forjada com código ou texto estranho | o que não é um domínio vira "Direto ou desconhecido", e a tela mostra a origem só como texto, sem link |
| Injeção de SQL | os valores vão separados do comando, e o período só aceita 7, 30 ou 90 |
| Um `id` forjado no endereço da página chegar a outra rota da API | a tela só repassa números |

Qualquer pessoa pode abrir o link várias vezes ou inventar uma origem, então os números são uma indicação, e não uma prova. O que falta para publicar está no [PRD 0007](0007-protecao-do-login.md#antes-de-publicar-na-internet).
