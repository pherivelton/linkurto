# 0007 - Proteção do login

**Status:** Entregue ([PR #18](https://github.com/pherivelton/linkurto/pull/18))

## Problema

Dá para testar senhas sem parar, e cada tentativa pesa no servidor. O [PRD 0004](0004-login.md) deixou esse limite de fora, como obrigatório antes de publicar na internet. As páginas também não enviam nenhum cabeçalho de segurança.

## Objetivo

Barrar quem tenta adivinhar senhas e deixar o navegador ajudar a proteger as páginas.

## Requisitos

Limite de tentativas:

- [x] Depois de 10 tentativas de entrar com o mesmo e-mail em 15 minutos, a próxima responde 429 por 15 minutos, mesmo com a senha certa.
- [x] Maiúsculas e espaços no e-mail não driblam o limite.
- [x] Depois de 100 pedidos do mesmo endereço em 15 minutos, criar conta responde 429. O mesmo vale para entrar, em contagem separada.
- [x] Bloquear um e-mail ou um endereço não afeta os outros, nem quem já está logado.
- [x] A tela mostra quanto tempo esperar e mantém o e-mail digitado.

Cabeçalhos:

- [x] Nenhum outro site consegue abrir o linkurto dentro dele.
- [x] As páginas só carregam scripts, estilos e imagens do próprio linkurto.
- [x] As respostas não revelam o Next.js nem o Express em `X-Powered-By`.

Correções da auditoria de segurança de 24/12/2026:

- [x] A senha do cadastro tem de 12 a 128 caracteres, com pelo menos uma letra maiúscula, uma minúscula e um caractere especial. Depois, o [PRD 0008](0008-validacao-no-cadastro.md) passou a exigir também um número e a mostrar as regras durante a digitação.
- [x] A senha pode ter espaços, e eles fazem parte dela. Espaço não conta como caractere especial.
- [x] A senha não contém partes do e-mail, sem diferenciar maiúsculas nem acentos: com `maria.souza@gmail.com`, nem `maria` nem `souza`.
- [x] Senhas muito comuns são recusadas mesmo cumprindo as regras acima, como `Senha@123456`.
- [x] A mensagem diz de uma vez tudo o que falta nas regras, e nunca repete a senha. O aviso de senha muito comum vem depois, quando o resto está certo. Contas antigas continuam entrando.
- [x] Um pedido feito pelo navegador a partir de outro site é recusado (403) antes de gravar qualquer coisa.
- [x] A tela e a API só atendem neste computador, e não na rede.
- [x] Nomes que parecem páginas do sistema, como `entrar` e `login`, não podem ser códigos de link.
- [x] Se o NestJS Observe for ligado, ele não recebe o endereço completo do site anterior.

## Fora do escopo

- Captcha e aviso por e-mail quando houver muitas tentativas.
- Limite para criar links e para abrir links curtos. O primeiro veio no [PRD 0013](0013-controle-de-abuso.md), e o segundo, só para códigos que não existem, no [PRD 0009](0009-aparelhos-que-abriram-o-link.md#mudanças-depois-da-entrega).

## Decisões

| Decisão | Motivo |
| --- | --- |
| Pacote oficial `@nestjs/throttler` | já traz a contagem, o bloqueio e a limpeza da memória |
| Limitar por e-mail | não depende do endereço, que pode ser falsificado |
| Limitar também por endereço | barra quem testa muitos e-mails e evita sobrecarga |
| A mesma resposta para e-mail que não existe | o bloqueio não revela quem tem conta |
| Entrar com sucesso também conta | é mais simples, e ninguém entra 10 vezes em 15 minutos |
| Regras de composição, e não só uma nota de força | são simples de explicar, e a tela diz exatamente o que falta |
| Do e-mail, conta só o que vem antes do @, em partes de 3 ou mais letras ou números | partes menores, e o `com` do final, apareceriam em muitas senhas boas |
| Medir também com o pacote `@zxcvbn-ts/core`, a partir da nota 3 de 4 | só as regras aceitariam `Senha@123456`; o pacote conhece as senhas mais usadas e palavras em português |
| A senha é medida no backend, e não em um serviço de senhas vazadas | nenhuma parte dela sai do computador |
| Contagem na memória | há um backend só; ela zera quando ele reinicia |
| Cabeçalhos escritos à mão, sem o pacote `helmet` | são poucas linhas |
| `'unsafe-inline'` nos scripts das telas | o Next.js põe scripts nas páginas prontas; tirar exigiria montar cada página a cada visita |

## Limites conhecidos

- Uma senha previsível ainda pode passar, como `Flamengo2024!`: ela cumpre as regras e tem nota 3.
- Alguém pode errar a senha de outra pessoa de propósito e impedir que ela entre por 15 minutos. Quem já está logado continua.
- Sem um servidor na frente do Next.js, dá para falsificar o endereço no cabeçalho `X-Forwarded-For`. O limite por e-mail continua valendo.

## Antes de publicar na internet

- [x] **O cadastro revela quem tem conta:** ele respondia "Já existe uma conta com este e-mail". Resolvido no [PRD 0012](0012-confirmar-email-e-recuperar-senha.md).
- [ ] Colocar um servidor na frente do Next.js e da API que informe o endereço verdadeiro em `X-Forwarded-For`, só o IP, sem a porta. Com a porta, o limite por endereço do login e do cadastro deixa de funcionar, e todos os cliques dividem o mesmo limite: uma só pessoa tentando códigos que não existem deixaria todo mundo sem abrir links.
- [ ] Usar HTTPS e enviar o cabeçalho `Strict-Transport-Security`.
- [ ] Com mais de um backend, guardar a contagem em um lugar comum, como o Redis.
- [ ] Separar o endereço interno da API do endereço público do link curto, que hoje são o mesmo `API_URL`, e configurar em `TRUST_PROXY`, criada no [PRD 0009](0009-aparelhos-que-abriram-o-link.md), em quem a API confia para ler `X-Forwarded-For`. Sem isso, o limite por endereço pode contar todo mundo como uma pessoa só, e o serviço inteiro registraria no máximo 300 cliques por minuto. Pior: uma só pessoa tentando códigos que não existem deixaria todo mundo sem abrir links. O servidor da frente também precisa cuidar desse cabeçalho na API.
- [ ] Tornar configurável o endereço em que a tela e a API atendem, hoje fixo em `127.0.0.1`.
- [x] Permitir trocar a senha, encerrando as sessões abertas em todos os aparelhos. Feito no [PRD 0010](0010-minha-conta.md).
- [x] Permitir que a pessoa exclua a própria conta e os dados dela, o que a LGPD provavelmente exige. Feito no [PRD 0010](0010-minha-conta.md).
- [x] Ter como desativar um link malicioso criado por outra pessoa e um contato para denúncias. Feito no [PRD 0013](0013-controle-de-abuso.md).
- [ ] Rever a senha do banco, que hoje é a do exemplo, e trocar o usuário, que hoje tem poder total sobre o servidor de banco, por um comum.
- [x] Limitar a criação de links. Uma conta criou 300 em 5 segundos, e poderia ocupar todos os códigos bons. Feito no [PRD 0013](0013-controle-de-abuso.md): 30 por hora em cada conta.
- [x] Se o serviço atender em IPv6, limitar também os cliques de um bloco `/48`. Cada `/64` tinha só o próprio limite, e um `/48` tem 65.536 deles. Feito no [PRD 0009](0009-aparelhos-que-abriram-o-link.md#mudanças-depois-da-entrega).
- [x] Limitar os cliques que viram registro e decidir por quanto tempo guardá-los. Cada acesso grava uma linha, sem exigir login. Feito no [PRD 0009](0009-aparelhos-que-abriram-o-link.md).
- [ ] Trocar o e-mail de `PRIVACY_EMAIL` pelo definitivo e tirar a dúvida jurídica do [PRD 0009](0009-aparelhos-que-abriram-o-link.md#limites-conhecidos) sobre o consentimento.
- [x] Limitar os pedidos por conta a `/links/:id/stats` e `/links/:id/devices`. Com 500 mil aparelhos em um link, a consulta leva 0,1 s, e dava para repeti-la sem parar. Feito no [PRD 0013](0013-controle-de-abuso.md): 60 por minuto em cada conta.
- [ ] Decidir por quanto tempo o servidor da frente guarda os logs de acesso, que terão o IP e o código do link, para a página `/privacidade` continuar verdadeira.
- [ ] Guardar o log da API, criado no [PRD 0016](0016-logs.md), por no máximo 30 dias, como diz a página `/privacidade`, com um tamanho máximo, e deixar só quem administra ler.
- [ ] Definir quem é avisado, e de quê: por exemplo, muitas linhas de `Entrada recusada` na mesma conta, `Não foi possível limpar`, `Chave dos códigos excluídos nova neste banco` fora do primeiro início, que sai uma vez só, ou mais de 13 horas sem `Limpeza concluída`, que sai a cada 12. Essa última linha sai mesmo quando uma tabela falha, com `null` no lugar da quantidade.
- [ ] Confirmar com um advogado o que o art. 15 do Marco Civil da Internet exige. Ele manda empresas com fins econômicos guardarem os registros de acesso, com data, hora e IP, por 6 meses, sob sigilo. Se valer para o linkurto, decidir onde eles ficam, separados do log da API, e mudar a página `/privacidade`.
- [ ] Ao ligar o NestJS Observe, deixar `capture` e `forwardLogs` desligados, como hoje. Assim, ele recebe o código do link e os erros, com trechos do código em volta deles, mas não o IP nem o navegador. Citá-lo na página `/privacidade`.
- [x] Enviar `Cache-Control: private, no-store` nas respostas da API que dependem de login, para um cache no caminho não guardá-las. Feito em toda rota que exige login, inclusive nas respostas de erro. Só fica sem ele o pedido recusado antes de a API procurar a sessão, como o que vem de outro site, e essa resposta não tem dados da conta. Na tela, o Next.js já envia o mesmo nas páginas com dados da conta, e o `proxy.ts` envia nos redirecionamentos do login.
- [ ] Se houver um cache ou CDN na frente da tela, não guardar nele os caminhos do `matcher` de `frontend/src/proxy.ts`. Sem login, `/entrar` e `/criar-conta` são páginas prontas, que o Next.js libera para cache por um ano. Não têm dados da conta, mas quem já entrou receberia o formulário em vez de ir para os links.
- [x] Fixar as actions da CI e as imagens Docker pelo código exato (SHA), e não pela versão. Feito na CI, no `docker-compose.yml` e no `.githooks/pre-push`.
- [ ] Usar TLS na conexão com o banco, conferindo o certificado, e não abrir a porta dele para a internet.
- [ ] Fazer backup cifrado do banco, com prazo para apagar, e testar a restauração. A `RETIRED_CODES_KEY` fica guardada em outro lugar, como pede o [PRD 0015](0015-codigo-que-nao-volta.md).
- [ ] Exigir a `API_URL` do frontend em produção. Hoje, sem ela, a tela usa `localhost` sem avisar.
- [ ] Rodar o que foi compilado, com `NODE_ENV=production`: `start:prod` na API e `start` na tela, nunca `start:dev`, `start:debug` nem `dev`.
- [ ] Rever se vale conferir as URLs em uma lista de sites perigosos. O [PRD 0013](0013-controle-de-abuso.md) deixou isso de fora porque envia os endereços a outra empresa, mas um cadastro aberto atrai golpes.
- [ ] Fazer uma auditoria de segurança do projeto inteiro.
