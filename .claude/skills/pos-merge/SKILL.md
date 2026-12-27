---
name: pos-merge
description: Atualiza a main local e apaga a branch que já entrou nela. Use depois que a pessoa fizer o merge de um PR, quando ela disser "já fiz o merge", "mergeei", "atualiza a main" ou "apaga a branch local", e antes de começar o próximo PR.
---

# Pós-merge

Quem faz o merge é a pessoa. Esta skill só arruma o repositório local depois dele.

Rode na raiz do projeto, com o Bash:

```bash
(
  set -e
  branch=$(git branch --show-current) # se já estiver na main, escreva aqui o nome da branch
  parar() { echo "PAROU: $1"; exit 1; }
  [ "$branch" != main ] || parar "diga qual branch apagar"
  [ -z "$(git status --porcelain)" ] || parar "há mudanças sem commit"
  git fetch --prune
  git merge-base --is-ancestor "$branch" origin/main || parar "$branch tem commits que não estão na main"
  git switch main
  git merge --ff-only origin/main
  git branch -d "$branch"
  git status -sb
)
```

Confere a branch com `origin/main` antes de apagar porque o `git branch -d` sozinho aceita uma que só foi enviada ao GitHub, sem merge.

## Se parar

Nada foi apagado. Mostre o motivo à pessoa e espere a resposta: não use `git branch -D`, `git reset --hard` nem `git stash` para passar.

- **Mudanças sem commit:** mostre o `git status`. Podem ser de outro trabalho.
- **Commits que não estão na main:** veja o PR com `gh pr view <branch>`. Ou ele ainda está aberto, ou sobrou um commit sem push, ou o merge foi com "squash", que cria outro commit.
- **O `merge --ff-only` falhou:** a `main` local tem commits próprios, e aqui ela só recebe código por PR.

## Resultado

Diga em qual commit a `main` ficou e qual branch foi apagada. A branch do GitHub não é apagada por esta skill.
