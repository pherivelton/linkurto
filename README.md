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

2. Inicie o backend em http://localhost:3001:

   ```bash
   cd backend
   cp .env.example .env
   npm ci
   npm run start:dev
   ```

3. Em outro terminal, inicie o frontend em http://localhost:3000:

   ```bash
   cd frontend
   cp .env.example .env.local
   npm ci
   npm run dev
   ```

Abra http://localhost:3000, crie uma conta e comece a encurtar. Cada pessoa vê só os próprios links, mas os links curtos abrem para qualquer um.

- **Safari:** pode recusar o cookie de login em `http://localhost`. Use Chrome, Edge ou Firefox.
- **Outro aparelho:** a tela e a API só atendem neste computador. Pelo IP da rede, nada abre.
- **Senha:** de 12 a 128 caracteres, com letra maiúscula, letra minúscula, um número e um caractere especial. A tela de criar conta marca cada regra cumprida, pede a senha duas vezes e só então libera o botão. Pode ter espaços, que não contam como caractere especial. Não pode ter partes do e-mail nem ser muito comum, como `Senha@123456`. Contas antigas continuam entrando com a senha que têm.
- **Senha esquecida:** ainda não dá para recuperar.
- **Muitas tentativas:** depois de 10 em 15 minutos com o mesmo e-mail, a entrada fica bloqueada por 15 minutos. Reiniciar o backend zera a contagem.
- **Publicar na internet:** ainda não. Veja o que falta no [PRD 0007](docs/prd/0007-protecao-do-login.md#antes-de-publicar-na-internet).
- **Links criados antes do login:** continuam abrindo, mas não aparecem na lista de ninguém.

A variável `API_URL`, em `frontend/.env.local`, diz onde está o backend, e o link curto usa esse mesmo endereço.

## API

| Método e rota | O que faz | Respostas |
| --- | --- | --- |
| `POST /auth/sign-up` | cria a conta e já entra; corpo: `{ "email": "...", "password": "..." }` | 201, 400, 409, 429 |
| `POST /auth/sign-in` | entra; mesmo corpo | 200, 400, 401, 429 |
| `POST /auth/sign-out` | encerra a sessão | 204, 401 |
| `GET /auth/me` | diz quem está logado | 200, 401 |
| `POST /links` | cria um link curto; corpo: `{ "url": "https://...", "code": "meu-curso", "expiresAt": "2030-12-31T23:59:00-03:00" }`, em que só `url` é obrigatória | 201, 400, 401, 409 |
| `GET /links` | lista os próprios links com o total de cliques e a validade, do mais novo para o mais antigo | 200, 401 |
| `GET /links/:id/stats?days=30` | cliques por dia e as 10 maiores origens de um dos próprios links; `days` é 7 ou 30 | 200, 400, 401, 404 |
| `DELETE /links/:id` | exclui um dos próprios links, com os cliques dele | 204, 400, 401, 404 |
| `GET /:code` | redireciona para a URL original e conta um clique; não exige login | 302, 404, 410 |

O login fica em um cookie de sessão que dura 7 dias. Para testar com o `curl`, use `-c cookies.txt` ao entrar e `-b cookies.txt` nas outras chamadas.

Um `POST` ou `DELETE` que o navegador faz a partir de outro site responde 403.

- **`code`:** o final do link. Tem de 3 a 30 letras minúsculas sem acento, números ou hífens, sem hífen no começo ou no fim. Sem ele, a API sorteia um. Um código em uso responde 409.
- **`expiresAt`:** data, hora e fuso em que o link deixa de funcionar. Depois disso, ele responde 410 e não conta cliques, mas continua na lista, e o código só fica livre quando o link é excluído. Sem ela, o link não expira.
- **Cliques:** de cada um ficam só a data e o domínio do site anterior, sem IP nem navegador. Muitos sites não informam a origem, e ela aparece como "Direto ou desconhecido". Do mesmo endereço, contam até 60 acessos por minuto a cada link e 300 no total; os outros abrem o link sem contar. Depois de 30 dias, a data e a origem são apagadas, e só o total do link fica.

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

## Banco de dados

- Parar, mantendo os dados: `docker compose down`
- Apagar tudo e começar do zero: `docker compose down -v`
