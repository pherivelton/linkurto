# 0009 - Aparelhos que abriram o link

**Status:** Entregue ([PR #27](https://github.com/pherivelton/linkurto/pull/27) e [PR #28](https://github.com/pherivelton/linkurto/pull/28))

## Problema

As estatísticas mostram quando o link foi aberto e de que site a pessoa veio, mas não de que aparelho nem de que lugar. Também não dá para saber se 50 cliques são de 50 aparelhos ou de um só.

## Objetivo

A pessoa dona do link vê, em uma página própria, os aparelhos que o abriram, com IP, sistema, navegador e local aproximado. Cada aparelho ocupa uma linha só, atualizada a cada clique. A funcionalidade já nasce pronta para a internet.

## O que dá para saber de quem clica

| Pedido | Dá? | Como |
| --- | --- | --- |
| IP | Sim | vem na conexão |
| MAC | **Não** | ele não sai da rede local da pessoa, e o navegador não o informa a nenhum site. No lugar, um cookie com um código aleatório reconhece o aparelho |
| Dispositivo | Em parte | o tipo (celular, tablet ou computador) e, às vezes, o modelo. O Chrome no Android não informa mais o modelo |
| Sistema operacional | Sim | sem distinguir o Windows 10 do 11, que se apresentam iguais |
| Navegador | Sim | nome e versão principal |
| Cidade e estado | Aproximados | estimados pelo IP. No celular e em VPN, erram com frequência |
| Geolocalização | Aproximada | latitude e longitude estimadas pelo IP, e não a posição da pessoa |

## Requisitos

Registro:

- [x] O primeiro `GET /:code` de um aparelho cria uma linha para ele naquele link e grava o cookie. Os próximos só atualizam essa linha: somam 1 aos cliques e trocam a data do último acesso, o IP, o sistema, o navegador e o local.
- [x] O mesmo aparelho em dois links tem uma linha em cada um.
- [x] Trinta acessos simultâneos com o mesmo cookie geram uma linha só, com 30 cliques.
- [x] O total do link, o clique e o aparelho são gravados juntos: ou os três, ou nenhum.
- [x] Se gravar falhar, o link abre mesmo assim, e aquele clique não conta. O motivo fica na tabela `click_failures`: quando foi, o código do link, o código do erro e a mensagem.
- [x] Uma gravação presa por outra operação desiste depois de 2 segundos e conta como falha.
- [x] A API grava até 5 cliques ao mesmo tempo, um de cada link, para sobrarem conexões com o banco para o login e as outras páginas. Quem espera a vez por mais de 5 segundos, ou encontra 1.000 esperando, abre o link sem gravar nada, e o motivo sai só no log ([mudança depois da entrega](#mudanças-depois-da-entrega)).
- [x] Se nem a falha puder ser gravada, por exemplo com o disco cheio, o motivo sai no log da API, e o link abre do mesmo jeito.
- [x] Um cookie ausente ou com valor inválido vira um código novo, sem erro.
- [x] O que não der para descobrir fica vazio e aparece como "Desconhecido". Isso nunca impede o redirecionamento.
- [x] Sem o arquivo de cidades, com ele corrompido ou com um IP de rede local, só o local fica vazio.
- [x] Um link embutido em outra página, como em uma imagem, abre sem registrar nada.
- [x] `HEAD`, link inexistente e link expirado não registram nada nem gravam o cookie.
- [x] Excluir o link apaga os aparelhos dele.

Consulta:

- [x] `GET /links/:id/devices` devolve quantos aparelhos o link tem e os 100 vistos por último, do mais recente para o mais antigo. Com `after`, devolve os 100 seguintes ([mudança depois da entrega](#mudanças-depois-da-entrega)).
- [x] O código do cookie nunca aparece na resposta.
- [x] Sem login responde 401, `id` inválido responde 400, e o link de outra pessoa responde 404.

Tela:

- [x] A página de estatísticas leva a `/links/[id]/aparelhos`, que mostra de cada aparelho: IP, dispositivo, sistema, navegador, cidade, estado, localização aproximada, cliques e primeiro e último acesso.
- [x] A página diz que o local é estimado pelo IP e dá o crédito à DB-IP, com link, como a licença pede.
- [x] Sem aparelhos, ela mostra uma mensagem. Se o link já tinha cliques, explica que eles são de antes deste registro.
- [x] Ela funciona em 360 px de largura, só com o teclado e com leitor de tela.

Preparo para a internet:

- [x] Uma variável `TRUST_PROXY` diz em quais servidores a API confia para ler o IP em `X-Forwarded-For`. O padrão continua sendo só este computador, e um valor que confie em todos impede a API de iniciar.
- [x] Do mesmo IP, só os 60 primeiros acessos por minuto a um link, e os 300 primeiros somando todos os links, são contados e registrados. Os outros redirecionam normalmente, sem gravar nada.
- [x] Aparelhos sem acesso há mais de 30 dias, e cliques e falhas com mais de 30 dias, são apagados a cada 12 horas e quando a API inicia. O total do link não muda, e o gráfico de 30 dias continua completo.
- [x] As estatísticas passam a oferecer só 7 e 30 dias. `days=90` responde 400, como qualquer outro valor.
- [x] A página pública `/privacidade` diz o que é guardado, para quê, por quanto tempo, quem vê e como pedir a exclusão. O e-mail de contato vem da variável `PRIVACY_EMAIL`, e sem ela o build da tela falha.

## Mudanças depois da entrega

Um só endereço conseguia encher a lista com aparelhos falsos em minutos, e os de verdade saíam dos 100 mostrados. Em 27/12/2026, a pessoa responsável aprovou duas mudanças, entregues no [PR #41](https://github.com/pherivelton/linkurto/pull/41):

- [x] Um endereço acrescenta até 20 aparelhos novos por link em 24 horas. Do 21º em diante, o link abre e o clique conta, mas a lista não muda. Um aparelho que já está nela continua sendo atualizado.
- [x] "Novo" é o aparelho que não está na tabela, com ou sem cookie, porque o cookie pode ser inventado.
- [x] A lista passa a ter páginas de 100. A resposta traz `nextCursor`, que vai no parâmetro `after` da próxima consulta e é `null` na última página. Um `after` inválido responde 400.
- [x] Nenhum aparelho se repete nem é pulado se nada mudar entre uma página e outra. O que for visto de novo nesse meio-tempo vai para o começo da lista.
- [x] A tela tem "Próximos aparelhos" e "Ver os mais recentes", que funcionam com teclado. Ao trocar de página, o foco vai para o título, e o leitor de tela anuncia a mudança.
- [x] A página `/privacidade` diz que o IP fica em uma contagem por até 24 horas, mesmo que o link seja excluído antes.

O cursor é a data do último acesso mais o `id`, e não um número de linhas a pular, porque a ordem muda a cada clique.

Uma página pode pedir ao navegador que carregue os links dela antes do clique (`speculationrules`), e o dono do link via os dados de quem só abriu a página. Em 30/12/2026, a pessoa responsável pediu esta mudança, entregue no [PR #51](https://github.com/pherivelton/linkurto/pull/51):

- [x] Um acesso com `prefetch` no cabeçalho `Sec-Purpose` redireciona como os outros, mas não conta o clique, não registra o aparelho e não envia o cookie. Vale também para `prefetch;prerender`, quando o navegador já monta a página de destino.

Dava para testar códigos sem parar e descobrir para onde levam os links dos outros. São só 47.952 códigos próprios de 3 caracteres. Em 30/12/2026, a pessoa responsável aprovou esta mudança, entregue no [PR #52](https://github.com/pherivelton/linkurto/pull/52):

- [x] Um endereço que tenta mais de 30 códigos diferentes que não existem em 15 minutos recebe 429 em qualquer código, inclusive nos que existem, por até 15 minutos. `GET` e `HEAD` somam na mesma contagem.
- [x] O mesmo código conta uma vez só, para um link excluído com muitos visitantes não bloquear uma empresa inteira. Um link expirado ou desativado e o que nunca seria um código, como `favicon.ico`, não contam.
- [x] Pedidos simultâneos não passam do limite nem revelam quais códigos existem, nem pela ordem das respostas. Um código recusado pelo limite conta se for tentado de novo.
- [x] No navegador, o 429 mostra uma página que explica o que houve.

O limite por endereço não bastava: muitos endereços juntos enchiam o banco com cliques em um link, e quem tem um bloco IPv6 `/48` dispõe de 65.536 blocos `/64`, cada um com o próprio limite. Em 30/12/2026, a pessoa responsável pediu esta mudança, entregue no [PR #53](https://github.com/pherivelton/linkurto/pull/53):

- [x] Cada link grava até 10.000 cliques em 24 horas. Acima disso, ele abre e soma no total, mas a data e a origem não ficam guardadas, e nenhum aparelho novo entra na lista. Um aparelho que já está nela continua sendo atualizado.
- [x] Um bloco `/48` inteiro conta até 3.000 acessos por minuto e tenta até 300 códigos diferentes que não existem em 15 minutos, somando todos os links. Em 24 horas, acrescenta até 200 aparelhos novos a cada link e 2.000 no total. Os limites de cada endereço continuam valendo.
- [x] Um clique ou aparelho recusado pelo limite do próprio endereço não gasta o do bloco.
- [x] O mesmo código que não existe conta uma vez só no bloco inteiro, para um link excluído com muitos visitantes não bloquear uma rede de celular.
- [x] Com o limite do bloco cheio, um endereço novo dele não ocupa mais memória. Quem abre links sem errar nenhum código também não ocupa memória na contagem de códigos.
- [x] As estatísticas dizem que a data e a origem ficam guardadas de até 10.000 cliques a cada 24 horas.

Muitos cliques ao mesmo tempo em um link esperavam uns pelos outros, cada um com uma conexão do banco, e ninguém conseguia entrar na conta. Em 30/12/2026, a pessoa responsável pediu a correção:

- [x] No máximo 5 cliques são gravados ao mesmo tempo, metade das 10 conexões da API. O login responde mesmo com muitos cliques esperando.
- [x] De cada link, um por vez. Um link cheio não atrasa os outros.
- [x] Em um pico curto, os cliques esperam a vez, e nenhum se perde. Depois de 5 segundos de espera, ou com 1.000 cliques já esperando, o link abre, mas o clique não conta, e o motivo sai só no log.
- [x] Um pedido que não consegue uma conexão com o banco em 3 segundos responde 500, em vez de esperar sem fim.
- [x] Qualquer gravação desiste depois de 2 segundos presa por outra, e não só a do clique. Assim, os pedidos a uma conta que está sendo excluída não prendem as conexões dos outros.

Se a limpeza diária de uma tabela falhava, ela só tentava de novo no dia seguinte, e os dados passavam dos 31 dias que a página `/privacidade` promete. Em 31/12/2026, a pessoa responsável pediu a correção:

- [x] Uma limpeza que falha em alguma tabela se repete a cada 10 minutos, até dar certo em todas. Não fica mais de uma repetição marcada, e ela é cancelada quando a API para.

Com uma limpeza por dia, os 30 dias mais as 24 horas gastavam os 31 dias inteiros, e qualquer falha passava do prazo. Em 31/12/2026, a pessoa responsável aprovou esta mudança:

- [x] A limpeza roda ao iniciar e a cada 12 horas. Sobram umas 12 horas para uma falha se resolver sem passar dos 31 dias.

O teto de cliques era só por link, e uma conta com 1.000 links ainda podia gravar 10 milhões por dia. Em 01/01/2027, a pessoa responsável pediu esta mudança:

- [x] Os links de uma conta gravam, somados, até 50.000 cliques em 24 horas. Acima disso, todos abrem e somam no total, mas a data e a origem não ficam guardadas, e nenhum aparelho novo entra nas listas. O teto de cada link continua valendo.
- [x] Os cliques de uma conta não contam no teto de outra.
- [x] As estatísticas dizem qual é o teto da conta.
- [x] Com a conta cheia, os cliques dela só são contados de novo depois de 1 minuto, para os acessos seguintes não repetirem a consulta mais cara.

Não há linhas de log novas: chegar ao teto é o comportamento previsto, e não uma falha, e o total do link continua certo. O teto de cada link também não tem. Uma falha na contagem já sai em "Clique não gravado".

A gravação de um clique só desistia quando outra operação a prendia. Um comando lento por outro motivo ocupava uma das 5 vagas sem prazo para acabar. Em 01/01/2027, a pessoa responsável pediu a correção:

- [x] Cada comando da gravação de um clique é cancelado depois de 3 segundos. O link abre, o clique não conta, e o motivo fica em `click_failures`, com o código `57014`.
- [x] Gravar a falha tem o mesmo prazo. Se ele também passar, o motivo sai só no log.

O prazo é de cada comando, e não da gravação inteira, e vale só para ela: a limpeza, as migrations e a exclusão de uma conta podem demorar mais. Ele passa dos 2 segundos da espera por outra operação, para as duas falhas continuarem com códigos diferentes. Não há linhas de log novas: as falhas já saem em "Clique não gravado" e "Falha não gravada".

Esse prazo não valia para a confirmação da transação (`COMMIT`), em que o PostgreSQL espera o disco. As leituras de quem abre um link também não tinham prazo: com o banco lento, ocupavam as 10 conexões, e ninguém conseguia entrar na conta. Em 01/01/2027, a pessoa responsável aprovou estas mudanças:

- [x] A gravação de um clique, ou da falha dele, não espera o disco (`synchronous_commit = off`). Em troca, uma queda do banco pode perder os cliques da última fração de segundo, sem estragar os dados. O resto, como contas, sessões e links, continua esperando.
- [x] Cada leitura de quem abre um link é cancelada depois de 1 segundo, e o pedido responde 500. Se a primeira já passa do prazo, a conexão fica livre antes de o login desistir de esperar, aos 3 segundos.
- [x] A consulta que descobre por que um clique não valeu tem o mesmo prazo.
- [x] Nenhum desses ajustes fica na conexão, que outras operações também usam.

As leituras passam a ir em uma transação, com 3 comandos a mais no banco. Medido em 01/01/2027, com a API e o banco no mesmo computador: uns 4 ms a mais em cada abertura, e de uns 500 para uns 360 pedidos `HEAD` por segundo. Não há linhas de log novas: uma leitura cancelada já sai no log como erro 500.

## Fora do escopo

- Posição exata pelo GPS.
- Mapa do Google com o local de cada aparelho: fica para a V3. O Maps Embed é gratuito, mas exige uma chave do Google Cloud e envia a localização aproximada ao Google.
- País, provedor de internet, filtros e exportação.
- Tela para as falhas. Elas são um controle interno, e o README mostra como consultá-las no banco.
- Identificar robôs. Quem mostra a prévia do link, como o WhatsApp, conta como um aparelho.
- Pedir ao navegador o modelo do Android e a versão do Windows. O Chrome só os envia depois da primeira resposta, então faltariam justamente no primeiro clique.
- As outras pendências do [PRD 0007](0007-protecao-do-login.md#antes-de-publicar-na-internet), como HTTPS, excluir a conta, trocar a senha, senha do banco e links maliciosos. **Este PRD não basta para publicar:** elas precisam de um PRD próprio antes.

## Banco de dados

As migrations criam as tabelas `click_failures` e `link_devices`. Elas não mexem em `links` nem em `clicks`.

`link_devices`, uma linha por aparelho em cada link:

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | `integer` | chave |
| `linkId` | `integer` | link; ao excluí-lo, a linha some junto |
| `deviceId` | `uuid` | o código do cookie; único junto com `linkId` |
| `ip` | `inet` | o do último acesso |
| `deviceType`, `deviceModel`, `os`, `browser` | `varchar`, podem ficar vazios | cortados no tamanho da coluna |
| `city`, `state` | `varchar`, podem ficar vazios | |
| `latitude`, `longitude` | `real`, podem ficar vazios | |
| `clicks` | `integer` | começa em 1 |
| `firstSeenAt`, `lastSeenAt` | `timestamptz` | |

A gravação é um `INSERT ... ON CONFLICT ("linkId", "deviceId") DO UPDATE`: é o banco, e não o código, que garante uma linha por aparelho.

`click_failures`, uma linha por clique que não pôde ser gravado:

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | `integer` | chave |
| `linkCode` | `varchar` | o código do link. Sem ligação com `links`, para gravar mesmo que o problema seja lá |
| `errorCode` | `varchar`, pode ficar vazio | o código do PostgreSQL ou da conexão, como `53100` (disco cheio) |
| `message` | `varchar` | a mensagem do erro, sem os dados de quem clicou |
| `createdAt` | `timestamptz` | |

## Decisões

| Decisão | Motivo |
| --- | --- |
| Reconhecer o aparelho por um cookie, no lugar do MAC | é o que um site consegue fazer. IP e navegador juntos misturariam pessoas da mesma rede |
| Cookie `__Host-device`, com código aleatório, `HttpOnly`, `Secure`, `SameSite=Lax` e 30 dias, renovados a cada clique | não contém dado nenhum, nenhum script o lê, e ele dura o mesmo que a linha do aparelho |
| Tabela nova, e `clicks` continua com uma linha por clique | o gráfico por dia e as origens precisam de cada clique; com update em `clicks`, esse histórico se perderia |
| Guardar os dados do aparelho uma vez só, e não em cada clique | é a economia pedida: `clicks` continua com linhas pequenas |
| Guardar aparelhos e cliques por 30 dias | é o suficiente para o uso, e menos dados pessoais guardados é menos risco. É também o que impede o banco de crescer para sempre, já que o update sozinho não reduz `clicks` |
| Tirar o período de 90 dias das estatísticas | com os cliques apagados depois de 30 dias, ele mostraria 60 dias zerados, como se ninguém tivesse clicado |
| Posição aproximada pelo IP, e não a exata | a exata exigiria uma página pedindo permissão antes de abrir o link, e muita gente desistiria |
| O e-mail de contato fica em uma variável, e não no código | o repositório é público, e o e-mail vai mudar antes da publicação |
| Abrir o link mesmo sem conseguir gravar o clique | para quem clica, chegar ao site importa mais do que a estatística |
| Descobrir a cidade em um arquivo local, o DB-IP City Lite | o IP não vai para outra empresa, e o redirecionamento não espera outro site. É gratuito, sem cadastro, com atualização mensal e licença CC BY 4.0. O GeoLite2, da MaxMind, exige conta e chave |
| O arquivo fica fora do git, no caminho da variável `GEOIP_DB` | é grande e muda todo mês. O README explica como baixar |
| Passar do limite de cliques não responde 429 | o link precisa abrir sempre, e uma empresa inteira pode usar o mesmo IP |
| Passar do limite de códigos que não existem responde 429 até nos que existem | se eles continuassem abrindo, daria para descobri-los do mesmo jeito. Com 30 em 15 minutos, um endereço leva uns 16 dias para testar todos os códigos de 3 caracteres, e um bloco `/48`, quase 2 |
| Teto de 10.000 cliques gravados por link em 24 horas | um link comum não chega perto, e um atacado ocupa no máximo 300 mil linhas em 30 dias. A contagem é feita no banco, e não na memória, onde cada clique ocuparia espaço por 24 horas |
| Teto de 50.000 cliques gravados por conta em 24 horas | são 5 links no teto deles. Em 30 dias, uma conta ocupa no máximo 1,5 milhão de linhas: uns 160 MB, ou uns 500 MB se quem ataca mandar só origens do tamanho máximo. Cada clique conta os da conta no banco, o que leva uns 3 ms com mil cliques e de 35 a 130 ms perto do teto. Um número maior custaria mais |
| Um bloco `/48` tem 10 vezes o limite de um endereço | é o que uma empresa costuma receber, mas em uma rede de celular pode ter muita gente. Nos aparelhos novos, o limite é por link, para quem enche a lista de um não tirar o bloco inteiro da lista dos outros. O total de 2.000 existe para a memória não crescer com o número de links |
| Limpeza com um temporizador do próprio Node | são poucos comandos, duas vezes por dia, e não justificam o `@nestjs/schedule` |

Este PRD muda três decisões do [PRD 0006](0006-estatisticas-de-cliques.md): não guardar IP nem navegador, não apagar cliques antigos e oferecer o período de 90 dias. Muda também a do [PRD 0002](0002-redirecionamento-e-cliques.md) de não identificar cliques repetidos.

### Dependências novas

Aprovar este PRD aprova as duas, no backend:

| Pacote | Para quê | Por que não fazer à mão |
| --- | --- | --- |
| `ua-parser-js`, **só a versão 1** (MIT) | descobrir dispositivo, sistema e navegador | são centenas de formatos, que mudam sempre. A versão 2 tem licença AGPL, que pode obrigar a abrir o código do sistema; o Dependabot será configurado para não subir para ela |
| `maxmind` (MIT) | ler o arquivo de cidades | o formato é binário |

## Ameaças

Levantadas com a skill `security-and-hardening`. O ponto de entrada é o `GET /:code`, aberto a qualquer pessoa. O que há de valor são os dados pessoais de quem clica.

| Ameaça | Resposta |
| --- | --- |
| Ver os aparelhos do link de outra pessoa | a consulta filtra pela pessoa dona, e o 404 é igual ao de um link que não existe |
| Falsificar o IP com um `X-Forwarded-For` inventado | a API só lê esse cabeçalho dos servidores em `TRUST_PROXY` |
| Encher o banco com acessos sem cookie, em que cada um criaria uma linha | limite por IP, em cada link e no total, limite por bloco `/48`, até 10.000 cliques gravados por link e 50.000 por conta em 24 horas e limpeza de 30 dias |
| Usar os milhares de endereços de um bloco IPv6 para multiplicar os limites ou encher a memória | o bloco `/48` inteiro também tem limite, conferido antes de criar a contagem de um endereço |
| Abrir um link sem parar para esconder das estatísticas os cliques de verdade | **risco que permanece**: depois de 10.000 em 24 horas, os outros só somam no total. Um endereço sozinho leva quase 3 horas para chegar lá, e um bloco `/48`, uns 4 minutos |
| Encher uns links de uma conta para esconder os cliques de verdade dos outros | **risco que permanece**: quem conhece 5 links dela chega aos 50.000 em quase 3 horas com um endereço, e em uns 17 minutos com um bloco `/48`. Os links continuam abrindo e somando no total |
| Esconder os aparelhos de verdade atrás de aparelhos falsos | até 20 aparelhos novos por IP em cada link em 24 horas, e páginas que chegam a todos |
| Testar códigos até achar os links dos outros | até 30 códigos diferentes que não existem por IP em 15 minutos; depois, nenhum abre |
| Descobrir o código de outro aparelho e somar cliques nele | o código é aleatório, não aparece em nenhuma resposta e só serve para contar |
| Texto malicioso no nome do navegador | é cortado antes da leitura, vai separado do comando SQL, e a tela o mostra só como texto |
| Texto gigante feito para travar a leitura do navegador | só os primeiros 500 caracteres são lidos |
| Usar o cookie para entrar na conta de alguém | ele não tem relação com o login, e a API o ignora nas outras rotas |
| Provocar falhas para encher `click_failures` | só um acesso dentro do limite por IP chega a gravar, e as falhas também são apagadas depois de 30 dias |
| Dados de quem clicou irem parar na tabela de falhas | dela fazem parte só o código e a mensagem do erro. O PostgreSQL põe os valores da linha em outro campo, que não é guardado |
| Pôr o link como imagem em um site ou e-mail e ver os dados de quem só abriu a página | o navegador avisa, em `Sec-Fetch-Dest`, que não é um clique, e nada é registrado |
| Fazer o navegador carregar o link antes do clique e ver os dados de quem só abriu a página | o navegador avisa em `Sec-Purpose`, e nada é registrado |
| Vazar os dados do banco | só fica o necessário para a tela, por até 30 dias. IPs não vão para os logs |
| Criar um link só para descobrir o IP e a cidade de alguém | **risco que permanece**, porque é o que a funcionalidade faz. A página `/privacidade` avisa, mas quem clica não a vê antes |

## Limites conhecidos

- Cliques simultâneos em links diferentes podem passar do teto da conta, em no máximo 4 com um backend só.
- Com a conta cheia, excluir um link libera espaço no teto, mas os outros podem levar 1 minuto para voltar a gravar.
- Os prazos são de cada comando: os de um mesmo clique podem somar mais do que isso, e as até 4 leituras de uma abertura, quase 4 segundos. Eles são contados no banco, então não cobrem uma conexão que congela.
- Uma queda do banco pode perder os cliques da última fração de segundo.
- Com o disco parado, e não só lento, a gravação de um clique ainda pode esperar por ele.
- Com muitos acessos sem parar, e mais ainda com o banco lento, as leituras ainda podem ocupar todas as conexões, e o login falha.
- Com o banco todo fora do ar, o link não abre: é no banco que está o endereço dele.
- Navegadores e leitores de e-mail que não enviam `Sec-Fetch-Dest` contam também o link usado como imagem. Sem HTTPS, nenhum envia, a não ser em `localhost`.
- Um clique de verdade em um link que abre dentro de um `iframe` não conta: o navegador não o distingue de um `iframe` que só carregou o link.
- Se a pessoa clica em um link que o navegador já tinha carregado, o clique não conta: o Chromium 161 usa a resposta guardada, mesmo com `no-store`, e não chama a API de novo. Contar menos foi preferido a registrar quem não clicou.
- Um navegador que carregue o link antes do clique sem enviar `Sec-Purpose` ainda conta. Só o Chromium foi testado.
- Outro navegador, uma aba anônima ou cookies apagados contam como um aparelho novo.
- Dois primeiros cliques ao mesmo tempo, ainda sem cookie, criam duas linhas.
- Navegador e sistema são o que o aparelho diz ser, e podem ser falsificados. Quando o navegador informa sempre a mesma versão do sistema, como no Mac e no Chrome do Android, ela não aparece.
- Os nomes de cidades e estados vêm em inglês. Os do Brasil não mudam.
- A limpeza roda a cada 12 horas, então um dado pode durar uns 30 dias e meio. Se ela falhar, ele dura mais, até uma repetição dar certo. Só passa dos 31 dias se a falha, ou uma parada da API, durar mais de umas 12 horas.
- O limite por minuto fica na memória, como o do login: zera ao reiniciar e vale para um backend só. Em IPv6, um bloco `/64` conta como um IP, porque costuma ser de uma pessoa só, e um `/48` tem um limite próprio, maior. Quem tem um bloco maior do que `/48`, ou vários, passa do limite.
- Quem sai pelo mesmo IP, como em uma empresa, divide o limite: uma pessoa pode gastá-lo e impedir que os cliques das outras contem.
- O limite de 20 aparelhos novos atrasa quem quer encher a lista, mas não impede: um endereço ainda junta uns 100 em 5 dias e até uns 600 em 30, e muitos endereços fazem isso mais rápido. Por isso a lista tem páginas.
- Em uma empresa ou rede de celular com um IP só, do 21º aparelho novo em 24 horas em diante ninguém entra na lista daquele link. O número de aparelhos da tela não conta esses.
- O limite de aparelhos novos também fica na memória e zera ao reiniciar. O de códigos que não existem também.
- Quem divide o IP com alguém que testa códigos, como em uma empresa ou rede de celular, também fica até 15 minutos sem abrir links. Uma página maliciosa com muitos links inexistentes embutidos faz o mesmo com quem a abre.
- Em IPv6, isso exige 10 blocos `/64` do mesmo `/48`, mas atinge o `/48` inteiro, que em uma rede de celular pode ter muita gente.
- O total de 2.000 aparelhos novos de um `/48` soma os links de todas as contas. Depois dele, ninguém novo do bloco entra na lista de nenhum link por até 24 horas. Uma pessoa consegue provocar isso, mas precisa abrir muitos links: com um bloco `/64`, 100 deles. Os cliques continuam contando.
- A fila de cliques é uma só para todos os links. Quem encher as 5 vagas, com 5 links ou mais, faz qualquer link demorar 5 segundos ou mais para abrir, e os cliques podem não contar.
- Um link que expira ou é desativado enquanto o clique espera a vez ainda pode abrir, por até uns 5 segundos.
- Com todas as conexões ocupadas, o que tem várias etapas pode parar no meio: a senha muda, mas a pessoa precisa entrar de novo; um cadastro ou pedido de senha nova pode não enviar o e-mail, e o motivo sai só no log; e a limpeza de uma tabela pode atrasar 10 minutos ou mais.
- O teto de cliques gravados é por link e por conta. Quem usa muitas contas e muitos endereços ainda grava muito. Os links sem dono, de antes do login, só têm o de cada link.
- Muitos endereços testam códigos mais rápido. Quem precisa de um link difícil de achar deve usar o código sorteado, e não um curto.
- IP e cookie de identificação são tratados aqui como dados pessoais. Se a LGPD exige consentimento antes do registro é uma dúvida jurídica, que este PRD não resolve.

## Testes

| O quê | Onde |
| --- | --- |
| Leitura do navegador e do local, com valores ausentes, estranhos e gigantes | `backend/src/links/*.spec.ts` |
| `TRUST_PROXY` | `backend/src/config/env.spec.ts` |
| Registro, cliques simultâneos, limite, limpeza e permissões | `backend/test/`, com banco de verdade |
| Página de aparelhos, `/privacidade` e acessibilidade | `frontend/e2e/` |
