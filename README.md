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
- **Outro endereço:** o login exige HTTPS fora do `localhost`, como ao abrir pelo IP da rede.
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
| `POST /links` | cria um link curto; corpo: `{ "url": "https://..." }` | 201, 400, 401 |
| `GET /links` | lista os próprios links com o total de cliques, do mais novo para o mais antigo | 200, 401 |
| `DELETE /links/:id` | exclui um dos próprios links | 204, 400, 401, 404 |
| `GET /:code` | redireciona para a URL original e conta um clique; não exige login | 302, 404 |

O login fica em um cookie de sessão que dura 7 dias. Para testar com o `curl`, use `-c cookies.txt` ao entrar e `-b cookies.txt` nas outras chamadas.

No `GET /:code`, o 404 é uma página simples para quem abre o link no navegador e JSON para os demais.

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
