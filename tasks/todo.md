# Tarefas do ciclo 3

Plano, decisões e riscos: [plan.md](plan.md).

Toda tarefa começa pelos testes e só termina quando a skill `verificar` passa nas pastas que mudaram.

## PR 1: Preparo (PRD 0009)

### [x] 1. Conferir o arquivo de cidades (S, descartável)

- [x] Com o DB-IP City Lite e o pacote `maxmind`, em uma pasta temporária, um IP brasileiro devolve cidade, estado, latitude e longitude.
- [x] A memória usada e o tempo de cada busca ficam anotados em `plan.md`.

Depende de: nada. Não muda o código do projeto.

### [x] 2. IP verdadeiro atrás de um servidor (S)

- [x] `TRUST_PROXY` aceita uma lista de endereços e redes. O padrão é `loopback`.
- [x] Um valor que confie em todos, como `true` ou `0.0.0.0/0`, impede a API de iniciar.
- [x] Um `X-Forwarded-For` vindo de quem não está na lista é ignorado.

Depende de: nada. Arquivos: `backend/src/config/env.ts` e `env.spec.ts`, `backend/src/configure-app.ts`, `backend/.env.example`, `backend/test/`.

### [x] 3. Limitar os cliques que viram registro (M)

- [x] Do mesmo IP, o 61º acesso a um link em 1 minuto redireciona, mas não soma nem grava.
- [x] Outro IP, ou outro link, não é afetado.
- [x] O limite do login continua igual.

Depende de: 2. Arquivos: `backend/src/links/redirect.controller.ts`, `links.module.ts`, `backend/test/links.e2e-spec.ts`.

### [x] 4. Guardar cliques por 30 dias (M)

- [x] Cliques com mais de 30 dias são apagados quando a API inicia e uma vez por dia. O total do link não muda.
- [x] O gráfico de 30 dias continua completo, inclusive no primeiro dia.
- [x] A tela e a API oferecem só 7 e 30 dias. `days=90` responde 400.

Depende de: nada. Arquivos: serviço de limpeza em `backend/src/links/`, `links.schemas.ts`, `backend/test/stats.e2e-spec.ts`, `frontend/src/app/links/[id]/page.tsx`, `frontend/e2e/stats.spec.ts`. O `README.md` muda junto.

**Checagem:** revisões do `AGENTS.md`, com `code-reviewer`, `security-auditor` e `accessibility-auditor`, e PR aberto. Você revisa e faz o merge.

## PR 2: Aparelhos (PRD 0009)

### [x] 4b. O link abre mesmo se o registro falhar (S)

- [x] Uma falha ao gravar o clique redireciona do mesmo jeito, e nem o total nem o clique mudam.
- [x] A falha fica em `click_failures`, com o código do link, o do erro e a mensagem, sem dados de quem clicou.
- [x] Se nem isso puder ser gravado, o motivo sai no log. As falhas são apagadas depois de 30 dias.

Depende de: PR 1. Arquivos: entidade e migration, `links.service.ts`, `click-cleanup.service.ts`, `backend/test/links.e2e-spec.ts`.

### [x] 5. Uma linha por aparelho (M)

- [x] O primeiro clique grava o cookie e cria a linha com o IP. Os próximos só a atualizam, e 30 simultâneos com o mesmo cookie somam 30 em uma linha.
- [x] O que chega como IP e não é um IP fica vazio, sem dar erro.
- [x] Total, clique e aparelho são gravados juntos. `HEAD`, 404, 410 e acessos acima do limite não gravam nada nem enviam o cookie.
- [x] Excluir o link apaga os aparelhos, e a limpeza passa a incluir os que estão há mais de 30 dias sem acesso.

Depende de: PR 1. Arquivos: `backend/src/links/link-device.entity.ts`, migration, `links.service.ts`, `redirect.controller.ts`, `backend/test/`.

### [x] 6. Dispositivo, sistema e navegador (S)

- [x] iPhone, Android, tablet, Windows, Mac e Linux são reconhecidos nos navegadores mais usados.
- [x] Valor ausente, estranho ou gigante vira campo vazio, sem atrasar o redirecionamento.
- [x] O Dependabot não sobe o `ua-parser-js` para a versão 2.

Depende de: 5. Arquivos: função e teste em `backend/src/links/`, `links.service.ts`, `backend/package.json`, `.github/dependabot.yml`.

### [ ] 7. Cidade, estado e local aproximado (M)

- [ ] Com `GEOIP_DB`, um IP público grava cidade, estado, latitude e longitude.
- [ ] Sem o arquivo, com ele corrompido ou com IP de rede local, só o local fica vazio.
- [ ] O tempo do redirecionamento, medido antes e depois, fica anotado no PR.

Depende de: 1 e 5. Arquivos: serviço e teste em `backend/src/links/`, `links.service.ts`, `backend/src/config/env.ts`, `backend/package.json`, `backend/.env.example`.

### [ ] 8. Página de aparelhos (M)

- [ ] `GET /links/:id/devices` devolve o total e os 100 últimos, sem o código do cookie: 401 sem login, 400 para `id` inválido e 404 para o link de outra pessoa.
- [ ] As estatísticas levam a `/links/[id]/aparelhos`, com todos os campos do PRD, o aviso de estimativa e o crédito à DB-IP.
- [ ] Sem aparelhos há uma mensagem, e a página passa no axe e cabe em 360 px.

Depende de: 5 a 7. Arquivos: `links.controller.ts`, `links.service.ts`, `frontend/src/app/links/[id]/aparelhos/`, `frontend/src/lib/api.ts`, testes dos dois lados.

### [ ] 9. Página de privacidade (S)

- [ ] `/privacidade` abre sem login e diz o que é guardado, para quê, por até 31 dias, quem vê e como pedir a exclusão.
- [ ] O e-mail vem de `PRIVACY_EMAIL`. Sem ela, o build falha com uma mensagem clara.
- [ ] Todas as páginas têm um link para ela.

Depende de: 8. Arquivos: `frontend/src/app/privacidade/page.tsx`, `frontend/src/app/layout.tsx`, `frontend/.env.example`, `frontend/e2e/`, e um e-mail de exemplo na CI e no Playwright.

### [ ] 10. Entrega (S)

- [ ] `README.md` e os `AGENTS.md` explicam as variáveis novas, o arquivo de cidades e a limpeza de 30 dias.
- [ ] Os PRDs 0002, 0006 e 0007 apontam para o 0009. PRD 0009 marcado como entregue, e PR aberto.

Depende de: 5 a 9.

**Checagem final:** revisões do `AGENTS.md`, com os mesmos três agentes. Você revisa e faz o merge.
