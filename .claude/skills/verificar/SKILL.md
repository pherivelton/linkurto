---
name: verificar
description: Roda as verificações do fim da tarefa (piso, formatação, lint, tipos, cobertura, build e testes no navegador), na ordem certa. Use ao terminar uma tarefa, antes de um commit ou de abrir um PR, ou quando pedirem para verificar o projeto.
---

# Verificar

Rode na raiz do projeto, com o Bash e `timeout` de 600000. Se só o frontend mudou, tire as linhas do backend. Se só o backend mudou, tire apenas o `lint-frontend`: o `test:e2e` também testa a API. Se só documentos mudaram, basta o piso.

O banco precisa estar no ar: `docker compose up -d --wait`.

## 1. Sem banco, ao mesmo tempo

```bash
logs=$(mktemp -d)
check() { name=$1; shift; "$@" > "$logs/$name" 2>&1 && echo "ok     $name" || { echo "FALHOU $name"; cat "$logs/$name"; touch "$logs/falhou"; }; }
check piso node scripts/floor-guard.mjs &
check formatacao npm --prefix backend run format:check &
check lint-backend npm --prefix backend run lint &
check tipos npm --prefix backend run typecheck &
check lint-frontend npm --prefix frontend run lint &
wait
[ ! -e "$logs/falhou" ] # sem isto, o bloco terminaria bem mesmo com uma falha
```

## 2. Com banco, um de cada vez

Nunca rode os dois ao mesmo tempo: eles dividem o banco `encurtador_test`, e os do backend esvaziam as tabelas.

```bash
npm --prefix backend run test:cov && npm --prefix backend run build
```

```bash
npm --prefix frontend run test:e2e
```

O `test:e2e` já compila o frontend e o backend.

## 3. Resultado

Diga o que passou, o que falhou, com a mensagem do erro, e o que não rodou. Se algo falhar, corrija o código, e não a régua do `CONSTRAINTS.md`, e rode de novo o que falhou.
