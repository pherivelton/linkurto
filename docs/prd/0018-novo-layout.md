# 0018 - Novo layout

**Status:** Aprovado

## Problema

As telas funcionam, mas saíram simples de propósito: os PRDs 0010 a 0013 deixaram o visual para uma etapa própria. Hoje o linkurto é preto, branco e azul, sem nada que o identifique, e cada botão, campo e aviso repete as próprias cores. A `text-zinc-600`, por exemplo, aparece 34 vezes em 18 arquivos. Mudar uma cor exige mexer em todos.

## Objetivo

O linkurto ganha uma cara própria: simples, confiável e verde. As cores, a fonte, os espaços, os botões, os campos e os avisos passam a ser os mesmos em todas as telas, definidos em um lugar só. A tela de entrar é a primeira entrega. As outras vêm depois, um PR para cada etapa.

Só a aparência muda. O que cada tela faz, os textos, as mensagens de erro e as regras de segurança continuam iguais. A tela de entrar só ganha o nome no topo e uma frase que já existe na página inicial.

## Sistema visual

Vale para todas as telas.

### Cores

Cada cor tem um nome pelo uso, e não pelo tom. O modo claro ou escuro continua seguindo o aparelho da pessoa.

| Nome no código | Para quê | Claro | Escuro |
| --- | --- | --- | --- |
| `background` | fundo da página | `#ffffff` | `#101a16` |
| `foreground` | texto | `#14261e` | `#e6f1ec` |
| `muted` | texto de apoio | `#4b6158` | `#a5bbb1` |
| `brand` | botão principal, links e foco | `#0a6b4a` | `#74d3a9` |
| `brand-strong` | o mesmo, com o mouse em cima | `#075238` | `#97e2c0` |
| `on-brand` | texto sobre `brand` | `#ffffff` | `#07291c` |
| `field` | fundo do campo | `#ffffff` | `#17241e` |
| `field-border` | borda de campo e de botão secundário | `#73877e` | `#71877d` |
| `line` | linha que separa itens e borda de cartão, só enfeite | `#d5e0da` | `#2b3b34` |
| `surface` | fundo de destaque leve | `#eef6f2` | `#1a2822` |
| `danger` | erro e exclusão | `#b3261e` | `#ffb4aa` |
| `danger-strong` | o mesmo, com o mouse em cima | `#8c1d17` | `#ffd0c9` |
| `on-danger` | texto sobre `danger` | `#ffffff` | `#4a0f0a` |
| `danger-surface` | fundo do aviso de erro | `#fdeeec` | `#3a1a17` |
| `success-surface` | fundo do aviso de sucesso | `#dff3e8` | `#173b2b` |
| `brand-soft` | os elos de apoio, só enfeite. O elo principal usa `brand` | `#a9dbc4` | `#2b6b51` |

O contraste foi medido: todo texto passa de 5,6:1 (o mínimo é 4,5:1), e a borda dos campos passa de 3,4:1 (o mínimo é 3:1).

### Fonte

Nunito, arredondada, no lugar da Geist. Vem pelo `next/font`, que já usamos: é baixada no build e servida pelo próprio site. A Geist Mono sai, porque nenhuma tela a usa.

| Uso | Tamanho | Peso |
| --- | --- | --- |
| Frase da tela de entrar | 48 px; 24 px abaixo de 960 px | 700 |
| Título da página | 28 px | 700 |
| Título de seção | 20 px | 700 |
| Texto, campos e botões | 16 px | 400; rótulos e links 600; botões 700 |
| Texto de apoio, avisos e botões pequenos | 14 ou 15 px | 400 ou 600 |

Os tamanhos ficam em `rem`, para crescer com a letra que a pessoa escolheu no navegador.

### Espaços e cantos

- O fundo é liso, e o verde forte aparece só em botões, links, foco e no símbolo. Sem blocos grandes de cor.
- Os espaços usam a escala do Tailwind, de 4 em 4 px. Entre o rótulo e o campo, 6 px; entre campos, 20 px; entre seções, 40 px. Na borda da tela do celular, 20 px.
- Cantos de 10 px em botões, campos e avisos, e de 16 px em janelas e cartões. Sem sombras e sem degradês.
- As listas e as estatísticas têm densidade média: no computador, de 6 a 8 links visíveis de uma vez.

### Botões

| Tipo | Aparência | Onde |
| --- | --- | --- |
| Principal | fundo `brand` | a ação da tela: Entrar, Encurtar, Salvar. Um por formulário |
| Secundário | borda `field-border`, sem fundo | Cancelar, Copiar, Estatísticas, Editar, Sair |
| Perigo, para abrir a janela | como o secundário, com texto `danger` | Excluir |
| Perigo, para confirmar | fundo `danger` | o botão final de excluir |

Os botões têm 48 px de altura. Os pequenos, dentro da lista, têm 36 px. Enquanto espera, o botão fica mais claro e troca o texto, como hoje.

### Campos, links e avisos

- **Campo:** 48 px de altura, rótulo sempre visível em cima. Com erro, a borda fica `danger` e mais grossa, sem mudar o tamanho do campo.
- **Link no texto:** cor `brand`, sempre sublinhado, para não depender só da cor.
- **Foco pelo teclado:** contorno de 3 px em `brand`, afastado 2 px, em tudo o que recebe foco, menos nos títulos que recebem o foco sozinhos ao trocar de página.
- **Aviso de erro:** fundo `danger-surface`, texto `danger` e um ícone de exclamação.
- **Aviso de sucesso:** fundo `success-surface`, texto `brand` e o sinal ✓. O verde da marca e o de sucesso são parecidos, então quem diferencia o aviso é o fundo com o ícone.
- **Aviso junto de um campo**, como "E-mail válido": só o texto com o sinal, sem fundo, na altura fixa de hoje.

## Requisitos da primeira entrega

Base, que aparece em todas as telas:

- [x] As cores, a fonte e os tipos de botão, campo, link e aviso ficam definidos em um lugar só.
- [x] Todas as telas passam a usar a fonte, o fundo e a cor de texto novos. O resto de cada tela só muda na etapa dela.
- [x] O `AuthForm` usa os botões, campos e avisos novos. Por isso, `/criar-conta` e `/confirmar-email` já mudam nesta etapa, mas ainda sem o cartão, a frase e a corrente.
- [x] No modo de alto contraste do Windows, botões e campos continuam com a borda visível.

Tela de entrar:

- [x] No topo aparecem o símbolo de dois elos e o nome "linkurto". Não é um link, e o leitor de tela lê só o nome.
- [x] A partir de 960 px de largura, são duas colunas, com até 1152 px no total: à esquerda, a frase "Encurte links longos e veja quantas vezes foram abertos." e a corrente; à direita, o formulário em um cartão de borda fina. O topo e o rodapé seguem a mesma largura.
- [x] Abaixo de 960 px, é uma coluna só, sem a borda do cartão: o topo, o formulário, a frase, a corrente parada e o rodapé.
- [x] Nada é cortado nem rola para o lado em 320 px de largura, com o texto em 200% ou com o zoom em 400%.
- [x] A corrente é enfeite: o leitor de tela a ignora. A frase é texto comum, e não um título. O Tab não para em nenhuma das duas, e a ordem dele continua a de hoje.
- [x] O erro de entrada mostra a mesma mensagem de hoje, no mesmo lugar, e os dois campos ficam com a borda de erro. O e-mail digitado continua lá, e a senha volta vazia.

Animação da corrente:

- [x] A partir de 960 px, ao abrir a tela, a URL vira a corrente em 3,6 segundos, uma vez só, e para.
- [x] Se a pessoa desligou as animações no aparelho, nada se mexe, e a corrente aparece pronta. Abaixo de 960 px, também.
- [x] A imagem final da animação é igual à corrente parada.
- [x] Dá para digitar e entrar durante a animação, e um erro de entrada não a repete.
- [x] É feita só com CSS, sem JavaScript e sem dependência nova. Se o navegador não entender algum passo, a corrente aparece mesmo assim.

| Tempo | O que aparece |
| --- | --- |
| 0 a 1 s | uma cápsula com uma URL comprida de exemplo |
| 1 a 2,2 s | a cápsula encolhe e mostra um link curto de exemplo |
| 2,2 a 2,9 s | a cápsula engrossa e vira o elo do meio |
| 2,9 a 3,6 s | os outros dois elos chegam e se encaixam |

## Etapas

Um PR para cada, nesta ordem. Cada um marca a própria linha aqui.

| Etapa | Telas | Por que nesta ordem |
| --- | --- | --- |
| [x] 1 | Base do sistema visual e `/entrar` | define tudo o que as outras usam |
| [x] 2 | `/criar-conta`, `/confirmar-email`, `/esqueci-a-senha` e `/nova-senha` | usam o mesmo formulário da 1. Ganham o topo, o cartão, a frase e a corrente, que fica parada. Os campos de senha nova mudam aqui, e com eles os de `/conta`, que usam o mesmo componente |
| [x] 3 | Página inicial: topo, formulário de encurtar, lista, e as janelas de editar e excluir | é a tela mais usada. Traz também o símbolo no topo dela e no ícone da aba. Fica com 896 px, para os botões caberem ao lado de cada link no computador. Os botões de trocar de página mudam aqui, e com eles os de aparelhos, que usam o mesmo componente. O mesmo vale para o link de contato de `/denunciar` e `/privacidade` |
| [x] 4 | Estatísticas e aparelhos | usam os botões e a lista da 3. O gráfico passa para o verde. Ficam com 896 px, como a página inicial, para a tela não mudar de largura ao abrir um link da lista. O link de voltar muda aqui, e com ele o de `/conta`, que usa o mesmo componente |
| [x] 5 | `/conta` | repete os campos de senha da 2 e a janela da 3. Fica com 896 px, como a página inicial, de onde se chega a ela |
| [x] 6 | `/denunciar`, `/privacidade`, e as telas de erro e de página não encontrada | são quase só texto. Os textos ficam com 672 px, para a linha não ficar comprida demais, e os erros, com a largura da tela que falhou. Um endereço inventado mostrava a tela do Next.js, em inglês e com outro fundo, e ganha uma do linkurto |
| [ ] 7 | Páginas de link que não abre, e os e-mails | ficam no backend, que não usa o Tailwind. Recebem as cores, com a fonte do aparelho |

Entre uma etapa e outra, as telas novas e as antigas convivem: as que faltam continuam com links azuis e botões escuros. Isso é aceitável porque o linkurto ainda não está na internet. A publicação espera a etapa 7.

As etapas 2 a 7 seguem este PRD e só precisam de outro se mudarem algo além da aparência. Cada uma pode acrescentar aqui os próprios requisitos, com a aprovação da pessoa responsável.

## Fora do escopo

- Mudar textos, mensagens, campos, a ordem dos campos ou o que cada botão faz.
- "Mostrar senha" na tela de entrar. Seria uma função nova.
- Um botão para escolher entre claro e escuro.
- Animações nas outras telas.
- Uma página de apresentação para quem não tem conta.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Uma corrente, e não o desenho de um endereço encurtado | foram comparadas onze opções em uma prévia. "Link" quer dizer elo, e a corrente não tem texto para ficar desatualizado |
| Fundo claro com um cartão, e não a tela dividida com um painel verde | a primeira versão deste PRD tinha o painel. A referência passou a ser o [Short.io](https://short.io/pt), que é mais limpo: o formulário deixa de disputar atenção com um bloco de cor. Dele vem só o princípio, e não a marca, os textos ou o desenho |
| Verde, e não azul | passa confiança. O tom é mais escuro que o do Short.io, para o texto branco do botão cumprir o contraste |
| A animação toca uma vez, em menos de 5 segundos | acima disso, a WCAG exige um botão de pausa (critério 2.2.2) |
| Sem animação em telas menores | a corrente fica abaixo do formulário, e a animação acabaria antes de ser vista |
| Cores com nome pelo uso | um nome já traz o claro e o escuro. Some a classe `dark:`, que hoje aparece 122 vezes |
| Classes em comum no `globals.css`, com o Tailwind, e não uma biblioteca de componentes | são poucos tipos de botão e campo, e não precisa de dependência nova |
| A URL da animação usa `exemplo.com`, e o link curto, só o nome linkurto | o domínio ainda não foi escolhido |

Este PRD conclui a etapa de layout citada nos PRDs [0010](0010-minha-conta.md), [0011](0011-editar-link.md), [0012](0012-confirmar-email-e-recuperar-senha.md) e [0013](0013-controle-de-abuso.md).

## Ameaças

Nenhuma nova: só a aparência muda. Não há rota, dado, permissão nem regra nova, e as mensagens que escondem quem tem conta continuam iguais. A fonte e o desenho saem do próprio site, então os cabeçalhos de segurança não mudam. Os endereços da animação são exemplos fixos.

## Logs

Nenhuma linha nova: a mudança é só na tela, e nada passa a acontecer na API.

## Riscos

| Risco | O que fazer |
| --- | --- |
| O rodapé fica no `layout.tsx`, com 672 px para todas as telas, e em `/entrar` precisa da largura das duas colunas | resolvido na etapa 1: o rodapé é um componente próprio (`footer.tsx`), que escolhe a largura pelo endereço. Não usar `:has()` no `body` para saber qual é a tela: o Next.js mantém as páginas visitadas escondidas, e uma delas mudaria as outras |
| Pelo mesmo motivo, a animação pode tocar de novo quando a pessoa volta para `/entrar` | é aceitável, porque são 3,6 segundos e não atrapalha o formulário |
| A prévia só foi testada no Chromium | conferida à mão na etapa 1, no Firefox e no WebKit, a base do Safari. Não entra na CI |
| A troca de fonte muda a largura dos textos em telas ainda não refeitas | os testes de 360 px e de texto em 200% que já existem rodam em todas as etapas |

## Testes

| O quê | Onde |
| --- | --- |
| Acessibilidade de `/entrar` no claro e no escuro, no computador e no celular, vazia e com erro | `frontend/e2e/accessibility.spec.ts` |
| Ordem do Tab e contorno de foco | `frontend/e2e/keyboard.spec.ts` |
| Frase e corrente ao lado e embaixo do formulário, e 320 px sem rolar para o lado | `frontend/e2e/auth.spec.ts` |
| Animação: dura menos de 5 segundos, não existe com as animações desligadas nem no celular, não repete depois de um erro, e deixa digitar | `frontend/e2e/auth.spec.ts` |
| Leitor de tela, alto contraste, Firefox e WebKit | à mão, com o resultado no PR |

Os testes de hoje continuam passando sem perder nenhuma asserção: se um deles quebrar, é sinal de que mudou mais do que a aparência.
