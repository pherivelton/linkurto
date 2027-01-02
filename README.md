# linkurto

Encurtador de links com NestJS (backend) e Next.js (frontend).

## Requisitos

- Node.js 26 (versão em `.nvmrc`)
- Docker com Docker Compose

## Como rodar

1. Suba o banco (PostgreSQL):

   ```bash
   docker compose up -d --wait
   ```

2. Inicie o backend em http://localhost:3001. O comando `node` mostra uma chave: em `backend/.env`, preencha `RETIRED_CODES_KEY` com ela antes do `npm run start:dev`:

   ```bash
   cd backend
   cp .env.example .env
   node -e "console.log(crypto.randomBytes(32).toString('hex'))"
   npm ci
   npm run start:dev
   ```

3. Em outro terminal, inicie o frontend em http://localhost:3000. Em `frontend/.env.local`, preencha `PRIVACY_EMAIL` com um e-mail:

   ```bash
   cd frontend
   cp .env.example .env.local
   npm ci
   npm run dev
   ```

Abra http://localhost:3000 e crie uma conta. Neste computador, os e-mails não são enviados: cada um vira um arquivo em `backend/var/mail`. Abra o mais novo, siga o link para confirmar o e-mail e comece a encurtar. Cada pessoa vê só os próprios links, mas os links curtos abrem para qualquer um.

O arquivo abre em um programa de e-mail. Em um editor de texto, o link aparece partido por um `=` no fim da linha: tire o `=` e junte as duas partes.

- **Safari:** pode recusar o cookie de login em `http://localhost`. Use Chrome, Edge ou Firefox.
- **Outro aparelho:** a tela e a API só atendem neste computador. Pelo IP da rede, nada abre.
- **Senha:** de 12 a 128 caracteres, com letra maiúscula, letra minúscula, um número e um caractere especial. A tela de criar conta marca cada regra cumprida, pede a senha duas vezes e só então libera o botão. Pode ter espaços, que não contam como caractere especial. Não pode ter partes do e-mail nem ser muito comum, como `Senha@123456`. Contas antigas continuam entrando com a senha que têm.
- **Editar um link:** muda a URL de destino e a validade. O link curto, os cliques e os aparelhos continuam os mesmos, e a lista mostra quando a URL foi trocada.
- **Excluir um link:** o link curto para de funcionar, e o código não pode ser usado de novo por ninguém, nem por quem o criou. O mesmo vale para os links de uma conta excluída.
- **Minha conta:** o e-mail no topo da lista abre a página em que se troca a senha, o que desconecta os outros aparelhos, e se exclui a conta com os links dela, menos os desativados por abuso.
- **Confirmar o e-mail:** a conta só funciona depois disso. O link vale por 24 horas, funciona uma vez só e pede a senha do cadastro. Quem o perdeu cria a conta de novo e recebe outro. Uma conta que ninguém confirma é apagada depois de 7 dias.
- **Senha esquecida:** em "Esqueci a senha", a pessoa pede um link por e-mail e cria outra. Ele vale por 1 hora e funciona uma vez só.
- **Muitas tentativas:** depois de 10 em 15 minutos com o mesmo e-mail, a entrada fica bloqueada por 15 minutos. Confirmar o e-mail tem o mesmo limite, em outra contagem. Trocar a senha e excluir a conta têm o mesmo limite, somado, em cada conta. Reiniciar o backend zera a contagem.
- **Links que não existem:** quem tenta abrir mais de 30 códigos diferentes que não existem, em 15 minutos, fica até 15 minutos sem abrir nenhum link. A contagem é por endereço IP.
- **Limites de cada conta:** 1.000 links no total, 30 novos por hora e 20 com código próprio em 24 horas. Excluir a conta e criá-la de novo com o mesmo e-mail não zera esses 20. Por minuto, são 60 consultas às estatísticas e aos aparelhos, somadas, 60 à lista de links e 60 edições e exclusões, somadas.
- **Link ou conta bloqueada:** quem administra tira do ar um link ou uma conta inteira. Veja [Controle de abuso](#controle-de-abuso).
- **Publicar na internet:** ainda não. Veja o que falta no [PRD 0007](docs/prd/0007-protecao-do-login.md#antes-de-publicar-na-internet).
- **Links criados antes do login:** continuam abrindo, mas não aparecem na lista de ninguém.

A variável `API_URL`, em `frontend/.env.local`, diz onde está o backend, e o link curto usa esse mesmo endereço. A `PRIVACY_EMAIL`, no mesmo arquivo, é o contato que aparece em `/privacidade`, em `/denunciar` e para quem teve um link ou a conta bloqueada. Sem ela, o build da tela falha; ao trocá-la, compile de novo.

### Chave dos códigos excluídos

`RETIRED_CODES_KEY`, em `backend/.env`, é obrigatória e tem 32 caracteres ou mais. Sem ela, o backend não inicia. De cada link excluído, o banco guarda só uma marca do código, feita com essa chave.

**Guarde uma cópia da chave fora do banco e do servidor, e não a troque.** Com outra chave, as marcas deixam de valer, e qualquer pessoa pode usar os códigos antigos. Voltar a chave de antes as recupera, mas libera os códigos excluídos enquanto a outra estava em uso.

Ao iniciar com uma chave que este banco ainda não conhece, o backend escreve `Chave dos códigos excluídos nova neste banco` no log. É normal com um banco novo e na primeira atualização que traz esse aviso; nela, confira se a chave é igual à cópia guardada. Fora disso, a chave foi trocada: pare o backend na hora e volte a de antes. A linha sai uma vez só para cada chave, então um início sem ela não prova que a chave está certa.

### E-mails

Em `backend/.env`, estas variáveis são obrigatórias, menos a que diz ser opcional. Sem elas, o backend não inicia e diz qual falta:

| Variável | O que é |
| --- | --- |
| `MAIL_TRANSPORT` | `file` grava cada e-mail em `backend/var/mail`, e nada é enviado. `smtp` envia de verdade |
| `MAIL_DIR` | opcional, só com `file`: outra pasta para os e-mails. Os testes da tela usam `backend/var/mail-test`, esvaziada a cada vez que rodam |
| `WEB_URL` | o endereço da tela, usado nos links dos e-mails, como `http://localhost:3000`. Com `smtp`, precisa ser `https`, a não ser neste computador |
| `SMTP_URL` | só com `smtp`: o servidor, com usuário e senha, como `smtp://usuario:senha@smtp.exemplo.com:587` |
| `MAIL_FROM` | só com `smtp`: o remetente, como `linkurto <nao-responda@exemplo.com>` |
| `MAIL_DAILY_LIMIT` | só com `smtp`: quantos e-mails enviar em 24 horas, no máximo. Use a cota diária do seu serviço de e-mail. Com `file`, o padrão é 300 |

Por hora, cada e-mail recebe no máximo 3 mensagens de cadastro e 3 de recuperação de senha. Cada endereço IP faz no máximo 10 pedidos, somando os dois. Em 24 horas, são até 10 de cada tipo por endereço e 30 por bloco IPv6 `/48` inteiro.

Do `MAIL_DAILY_LIMIT`, um terço é só para recuperar a senha, e o resto, para os cadastros. Quando uma das partes acaba, o pedido responde 429, com ou sem conta, e o backend escreve um aviso no log. Um pedido de recuperação conta mesmo se o e-mail não tiver conta, para o limite não revelar quem tem. As contagens ficam na memória e zeram ao reiniciar.

### Controle de abuso

As denúncias chegam ao e-mail de `PRIVACY_EMAIL`, e a página `/denunciar` diz o que enviar. Para analisar e bloquear, use estes comandos na pasta `backend`, no servidor. Eles precisam do backend já compilado e iniciado ao menos uma vez depois de atualizar:

| Comando | O que faz |
| --- | --- |
| `npm run moderate -- show-link <código>` | mostra a URL, o site que ela abre, as datas de criação e de troca da URL, os cliques, a conta e os bloqueios |
| `npm run moderate -- disable-link <código>` | tira o link do ar. A pessoa dona o vê na lista, mas não o edita nem exclui, e ninguém mais usa o código |
| `npm run moderate -- enable-link <código>` | devolve o link como estava |
| `npm run moderate -- disable-account <e-mail>` | tira do ar todos os links da conta, encerra as sessões e impede a entrada |
| `npm run moderate -- enable-account <e-mail>` | devolve a conta e os links, menos os desativados um a um |
| `npm run moderate -- delete-account <e-mail>` | exclui a conta e os dados dela, mesmo bloqueada. Não tem volta |

O código é o final do link curto. Em `show-link`, um trecho como `\u{202e}` na URL é um caractere invisível, que serve para disfarçar o endereço. Para saber o site, olhe a linha "Site que abre": a URL pode imitar outro site, e um nome com `xn--` tem acentos ou letras de outro alfabeto, que podem se parecer com as nossas. Esse site ainda pode levar a outro, então compare com o destino que veio na denúncia. As datas estão no horário de São Paulo. Repetir um comando não muda nada, e um código ou e-mail que não existe termina com erro. A exceção é `delete-account`: se a pessoa já se cadastrou de novo, repeti-lo exclui a conta nova.

Quem não consegue entrar, como quem teve a conta bloqueada, pede a exclusão por e-mail. O comando não confere quem pediu: antes de usá-lo, envie uma mensagem ao e-mail da conta e espere a confirmação. Depois da exclusão, o e-mail fica livre, e a pessoa pode se cadastrar de novo. O comando usa a `RETIRED_CODES_KEY` de `backend/.env`, que precisa ser a mesma do backend: com uma chave que o backend nunca usou neste banco, ele recusa e não apaga nada.

Se a conta for excluída, pela própria pessoa ou pelo comando, os links desativados um a um ficam, só com o código, a URL e as datas. Os outros são apagados e passam a responder como um endereço que não existe, e ninguém mais usa o código deles. Para que um link de abuso continue mostrando o aviso, use `disable-link` antes. Sem dono, os que ficam não podem ser reativados. Um link criado antes do login também não tem dono: desativá-lo não tem volta.

### Cidade de quem abre o link (opcional)

A página de aparelhos estima a cidade pelo IP, com um arquivo gratuito da [DB-IP](https://db-ip.com/db/download/ip-to-city-lite). Sem ele, tudo funciona, e o local aparece como "Desconhecido".

1. Baixe o arquivo do mês na pasta `backend`. São 60 MB, que viram 125 MB. No Windows, use o Git Bash:

   ```bash
   curl https://download.db-ip.com/free/dbip-city-lite-2026-12.mmdb.gz | gunzip > dbip-city-lite.mmdb
   ```

2. Em `backend/.env`, escreva `GEOIP_DB=dbip-city-lite.mmdb` e reinicie o backend. Ele usa cerca de 125 MB a mais de memória.

A DB-IP publica um arquivo novo por mês; para atualizar, repita os passos. O git ignora esse arquivo. No próprio computador, o local continua "Desconhecido", porque o IP é interno, e não o da internet.

## API

| Método e rota | O que faz | Respostas |
| --- | --- | --- |
| `POST /auth/sign-up` | cria a conta e envia o link para confirmar o e-mail; corpo: `{ "email": "...", "password": "..." }`. A resposta é a mesma se a conta já existir | 202, 400, 429 |
| `POST /auth/confirm-email` | confirma o e-mail com o código do link e entra; corpo: `{ "email": "...", "password": "...", "token": "..." }` | 200, 400, 401, 403, 429 |
| `POST /auth/sign-in` | entra, se o e-mail estiver confirmado; corpo: `{ "email": "...", "password": "..." }`. Com a senha certa de uma conta bloqueada, responde 403 | 200, 400, 401, 403, 429 |
| `POST /auth/forgot-password` | envia o link para criar outra senha, se a conta existir; corpo: `{ "email": "..." }`. A resposta é a mesma sem conta | 202, 400, 429 |
| `POST /auth/reset-password` | cria a senha nova com o código do link e encerra todas as sessões; corpo: `{ "token": "...", "password": "..." }` | 204, 400, 429 |
| `POST /auth/sign-out` | encerra a sessão | 204, 401 |
| `GET /auth/me` | diz quem está logado | 200, 401 |
| `POST /auth/change-password` | troca a senha, encerra todas as sessões e abre uma nova; corpo: `{ "currentPassword": "...", "newPassword": "..." }` | 204, 400, 401, 403, 429 |
| `POST /auth/delete-account` | exclui a conta e os links dela, menos os desativados; corpo: `{ "password": "..." }` | 204, 400, 401, 403, 429 |
| `POST /links` | cria um link curto; corpo: `{ "url": "https://...", "code": "meu-curso", "expiresAt": "2030-12-31T23:59:00-03:00" }`, em que só `url` é obrigatória | 201, 400, 401, 409, 429 |
| `GET /links` | lista os próprios links com o total de cliques, a validade, a data da última troca de URL e a de desativação, 100 por página, do mais novo para o mais antigo. A próxima página se pede com `?after=`, como nos aparelhos | 200, 400, 401, 429 |
| `GET /links/:id/stats?days=30` | cliques por dia e as 10 maiores origens de um dos próprios links; `days` é 7 ou 30 | 200, 400, 401, 404, 429 |
| `GET /links/:id/devices` | quantos aparelhos abriram um dos próprios links e os dados deles, 100 por página, do visto por último para o mais antigo. Para a próxima página, envie em `?after=` o `nextCursor` da resposta; na última, ele é `null` | 200, 400, 401, 404, 429 |
| `PATCH /links/:id` | muda a URL, a validade ou as duas; corpo: `{ "url": "https://...", "expiresAt": "2030-12-31T23:59:00-03:00" }`, em que o campo ausente não muda e `"expiresAt": null` tira a validade. Um link desativado responde 409 | 200, 400, 401, 404, 409 |
| `DELETE /links/:id` | exclui um dos próprios links, com os cliques e os aparelhos dele. Um link desativado responde 409 | 204, 400, 401, 404, 409 |
| `GET /:code` | redireciona para a URL original e conta um clique; não exige login. Um link expirado ou desativado responde 410 | 302, 404, 410 |

O login fica em um cookie de sessão que dura 7 dias. Para testar com o `curl`, use `-c cookies.txt` ao entrar e `-b cookies.txt` nas outras chamadas.

Um `POST` ou `DELETE` que o navegador faz a partir de outro site responde 403.

- **`code`:** o final do link. Tem de 3 a 30 letras minúsculas sem acento, números ou hífens, sem hífen no começo ou no fim. Sem ele, a API sorteia um. Um código em uso, ou que já foi de um link excluído, responde 409.
- **`expiresAt`:** data, hora e fuso em que o link deixa de funcionar. Depois disso, ele responde 410 e não conta cliques, mas continua na lista até ser excluído. Sem ela, o link não expira.
- **Cliques:** de cada um ficam só a data e o domínio do site anterior. Muitos sites não informam a origem, e ela aparece como "Direto ou desconhecido". Do mesmo endereço, contam até 60 acessos por minuto a cada link e 300 no total; os outros abrem o link sem contar. Um bloco IPv6 `/48` inteiro conta até 3.000 por minuto. Cada link guarda a data e a origem de até 10.000 cliques a cada 24 horas, e todos os links de uma conta, de até 50.000; os outros somam só no total. Depois de 30 dias, a data e a origem são apagadas, e só o total do link fica. Um link usado como imagem em outra página, ou carregado pelo navegador antes do clique, também abre sem contar.
- **Aparelhos:** cada um tem uma linha por link, atualizada a cada clique, com IP, sistema, navegador e local aproximado do último acesso. Um cookie com um código aleatório o reconhece, então outro navegador ou uma aba anônima contam como outro aparelho. Depois de 30 dias sem acesso, a linha é apagada. Do mesmo endereço, entram até 20 aparelhos novos em cada link em 24 horas, e de um bloco IPv6 `/48` inteiro, até 200 em cada link e 2.000 no total. Também não entram os que chegam depois de o link ou a conta atingir esse limite de cliques guardados. Os outros abrem o link e contam o clique, mas ficam fora da lista.

No `GET /:code`, o 404 e o 410 são uma página simples para quem abre o link no navegador e JSON para os demais.

## Testes

O banco precisa estar no ar, menos para os unitários. Todos usam o banco `encurtador_test`, separado do banco de desenvolvimento.

Na pasta `backend`:

```bash
npm test          # unitários
npm run test:e2e  # e2e
npm run test:cov  # os dois, com os limites de cobertura
```

Na pasta `frontend`, os testes abrem a tela em um navegador e conferem a acessibilidade:

```bash
npx playwright install chromium  # só na primeira vez
npm run test:e2e
```

Antes de cada push, o git pode procurar senhas e chaves nos commits novos. Instale o hook na raiz do projeto, e de novo quando ele mudar, e deixe o Docker aberto ao enviar:

```bash
cp .githooks/pre-push .git/hooks/pre-push
```

O que uma mudança precisa cumprir para entrar na `main` está no [CONSTRAINTS.md](CONSTRAINTS.md).

## Migrations

A estrutura do banco só muda por migrations. Depois de criar ou alterar uma entidade, na pasta `backend`:

1. Gere a migration: `npm run migration:generate -- src/database/migrations/NomeDaMudanca`
2. Revise o SQL gerado e adicione a classe à lista em `src/database/migrations/index.ts`.
3. Reinicie o backend: as migrations pendentes são aplicadas ao iniciar.

Para desfazer a última, com o backend parado:

1. Rode `npm run migration:revert`. Os dados que ela criou são perdidos: desfazer a coluna `clicks`, por exemplo, apaga a contagem.
2. Só depois, tire a classe da lista em `src/database/migrations/index.ts` e desfaça a mudança na entidade. Se ela continuar na lista, o backend a aplica de novo ao iniciar.

## Cliques que não foram gravados

Se o banco falhar ao gravar um clique, o link abre do mesmo jeito, e o motivo fica na tabela `click_failures` por 30 dias. Para ver as últimas falhas, na raiz do projeto:

```bash
docker compose exec db psql -U encurtador -c "SELECT * FROM click_failures ORDER BY id DESC LIMIT 20"
```

| `errorCode` | O que aconteceu | O que fazer |
| --- | --- | --- |
| `53100` | o disco do banco encheu | liberar espaço |
| `53300` | o banco chegou ao limite de conexões | ver o que está usando tantas, ou aumentar `max_connections` |
| `42P01`, `42703` | falta uma tabela ou coluna | conferir se as migrations rodaram |
| `55P03`, `40P01` | outra operação prendeu a gravação por mais de 2 segundos, ou as duas se travaram | ver o que rodava no banco naquela hora |
| `57014` | um comando da gravação demorou mais de 3 segundos, somando as esperas curtas por outras operações | ver o que estava lento ou rodando no banco |
| vazio, com `timeout exceeded when trying to connect` | todas as conexões da API ficaram ocupadas por mais de 3 segundos | ver o que estava lento no banco |
| outro ou vazio | veja a coluna `message` | procurar o código na [lista do PostgreSQL](https://www.postgresql.org/docs/18/errcodes-appendix.html) |

Com o disco cheio ou o banco fora do ar, nem a falha pode ser gravada: o motivo sai só no log do backend. O mesmo acontece se o banco demorar mais de 3 segundos também para gravar a falha, se todas as conexões continuarem ocupadas, e com os cliques que, em um pico de acessos, não conseguem a vez de gravar: o log diz `Cliques não gravados: muitos esperando a vez`, com a quantidade.

Abrir um link também desiste de um banco lento: se uma consulta passar de 1 segundo, a resposta é um erro 500, e o motivo, `canceling statement due to statement timeout`, sai só no log. Uma queda do banco pode perder os cliques da última fração de segundo.

## Logs

O backend escreve no terminal o que cada conta faz, o que ele recusa e o que falha. Cada linha tem uma mensagem fixa e os dados em campos:

```
WARN [UsersService] Entrada recusada { reason: 'password', ip: '203.0.113.9', userId: 12 }   Trace ID: 01a2cc87-abf4-…
```

- **Achar tudo de um pedido:** procure pelo `Trace ID`. Ele é o mesmo em todas as linhas, inclusive nas do e-mail, que saem depois da resposta.
- **Saber de quem é:** o log não tem e-mail nem endereço de link, só os números. Procure a conta com `docker compose exec db psql -U encurtador -c "SELECT email FROM users WHERE id = 12"`.
- **Ataques:** os pedidos recusados por limite (429) saem somados, uma vez por minuto para cada rota. Os links de e-mail inválidos, ao confirmar a conta ou recuperar a senha, também.
- **Por que uma entrada foi recusada:** `no-account` é um e-mail sem conta; `password`, a senha errada; `unconfirmed`, o e-mail ainda sem confirmar; `disabled`, a conta bloqueada; `changed`, a senha mudou ou a conta foi bloqueada enquanto a pessoa entrava.

Com `NODE_ENV=production`, cada linha é um JSON. Nada é guardado em arquivo: ao fechar o terminal, o log se perde. A lista das linhas está no [PRD 0016](docs/prd/0016-logs.md); as criadas depois dele, no PRD de cada funcionalidade.

## Banco de dados

- Parar, mantendo os dados: `docker compose down`
- Apagar tudo e começar do zero: `docker compose down -v`
