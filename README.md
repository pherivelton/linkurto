# test-system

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

## API

| Método e rota | O que faz | Respostas |
| --- | --- | --- |
| `POST /links` | cria um link curto; corpo: `{ "url": "https://..." }` | 201, 400 |
| `GET /links` | lista os links com o total de cliques, do mais novo para o mais antigo | 200 |
| `DELETE /links/:id` | exclui um link | 204, 400, 404 |
| `GET /:code` | redireciona para a URL original e conta um clique | 302, 404 |

## Testes do backend

```bash
npm test          # unitários
npm run test:e2e  # e2e, com o banco no ar
```

Os testes e2e usam o banco `encurtador_test`, separado do banco de desenvolvimento.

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
