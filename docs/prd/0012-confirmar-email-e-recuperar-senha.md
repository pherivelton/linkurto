# 0012 - Confirmar o e-mail e recuperar a senha

**Status:** Aprovado em 25/12/2026

## Problema

Quem esquece a senha perde a conta e os links. Além disso, dá para criar conta com o e-mail de outra pessoa, e o cadastro revela quem já tem conta, porque responde "Já existe uma conta com este e-mail". Com o cadastro aberto na internet, os três precisam ser resolvidos antes de publicar.

## Objetivo

Uma conta só funciona depois que a pessoa prova que o e-mail é dela, e quem esquece a senha cria outra por um link enviado ao e-mail. Nenhuma tela revela quem tem conta.

## Como o e-mail é enviado

| Onde | Como | Custo |
| --- | --- | --- |
| Neste computador e nos testes | cada e-mail vira um arquivo em `backend/var/mail`, e nada é enviado | nenhum |
| Na internet, mais tarde | por SMTP, com um serviço como o Brevo ou o Resend | os dois têm plano gratuito; em 25/12/2026, 300 e 100 e-mails por dia |

Tudo pode ser feito e testado agora, sem domínio nem conta em um serviço. A escolha do serviço fica para a publicação, e a troca é só de configuração.

## Requisitos

Cadastro:

- [ ] `POST /auth/sign-up` com dados válidos responde sempre 202, sem corpo e sem entrar na conta. A resposta é a mesma, e no mesmo tempo, com ou sem conta naquele e-mail.
- [ ] E-mail novo: a conta é criada sem confirmação, e chega um link que vale 24 horas e uma vez só.
- [ ] E-mail de uma conta já confirmada: nada muda na conta, e chega um aviso de que ela já existe, com os caminhos para entrar e recuperar a senha.
- [ ] E-mail de uma conta ainda não confirmada: a senha passa a ser a do último cadastro, e chega um link novo.
- [ ] Senha ou e-mail fora das regras continuam respondendo 400.

Confirmação:

- [ ] O link abre `/confirmar-email`, que pede o e-mail e a senha. `POST /auth/confirm-email` confirma a conta e já entra.
- [ ] Link inválido, usado ou vencido responde 400. Senha errada responde 401, e o link continua valendo.
- [ ] O link só confirma a conta para a qual foi enviado, mesmo com o e-mail e a senha certos de outra conta.
- [ ] Confirmar tem os mesmos limites de tentativas da entrada, por e-mail e por IP. Gravar a senha nova tem o limite por IP.
- [ ] Só abrir o link não confirma nada.
- [ ] Entrar em uma conta não confirmada, com a senha certa, responde 403, diz o que falta e envia outro link. Com a senha errada, a resposta é o mesmo 401 de sempre.
- [ ] Contas sem confirmação há mais de 7 dias são apagadas pela limpeza diária.
- [ ] As contas que já existem no banco passam a valer como confirmadas e continuam entrando.

Recuperar a senha:

- [ ] `/entrar` leva a `/esqueci-a-senha`. `POST /auth/forgot-password` responde sempre 202, com ou sem conta, no mesmo tempo.
- [ ] Se a conta existir, chega um link que vale 1 hora e uma vez só.
- [ ] O link abre `/nova-senha`, com a mesma lista de regras do cadastro e a repetição da senha. `POST /auth/reset-password` grava a senha nova e responde 204.
- [ ] A senha nova segue as regras do cadastro. Se for recusada, responde 400, e o link continua valendo.
- [ ] Link inválido, usado ou vencido responde 400, e a tela oferece pedir outro. Trocar a senha por qualquer caminho invalida os links pedidos antes.
- [ ] A troca encerra todas as sessões e também confirma o e-mail. Depois, a pessoa entra com a senha nova.

Envio:

- [ ] A resposta não espera o envio. Se ele falhar, o motivo sai no log, sem o e-mail da pessoa nem o link.
- [ ] Cada e-mail recebe no máximo 3 mensagens por hora, somando todos os tipos. Cada endereço IP provoca no máximo 10 por hora.
- [ ] No cadastro e em `forgot-password`, passar do limite responde 429, igual com ou sem conta. Na entrada em uma conta não confirmada, o link só deixa de ser reenviado.
- [ ] Os e-mails são em português, têm versão em texto e em HTML e não mostram nada digitado por quem fez o pedido.
- [ ] `MAIL_TRANSPORT` aceita `file` ou `smtp` e é obrigatória, sem valor padrão. Com `smtp`, `SMTP_URL` e `MAIL_FROM` também são. Se algo faltar, a API não inicia e diz o quê.
- [ ] Uma variável `WEB_URL` diz o endereço da tela usado nos links. Ele nunca vem do pedido.

Tela:

- [ ] Depois do cadastro e do pedido de recuperação, a tela diz para olhar o e-mail e o spam, sem revelar se a conta existe.
- [ ] As três páginas novas funcionam em 360 px de largura, só com o teclado e com leitor de tela.
- [ ] `/privacidade` passa a citar o envio de e-mails e o prazo das contas não confirmadas.
- [ ] Os nomes das páginas novas não podem ser códigos de link.

## Fora do escopo

- Escolher e contratar o serviço de e-mail, e configurar o domínio: fica para a publicação.
- Trocar o e-mail da conta.
- Avisar por e-mail que a senha foi trocada ou que houve uma entrada nova.
- Entrar só com um link, sem senha, segundo fator, e entrar com Google ou GitHub.
- Captcha.
- Layout das páginas e dos e-mails: eles saem simples, e o visual é uma etapa própria, depois das funcionalidades.

## Banco de dados

- `users` ganha `emailVerifiedAt` (`timestamptz`, pode ficar vazia). A migration preenche as contas existentes.
- Uma tabela nova, `email_tokens`, guarda os links pendentes. Do código de cada link fica só o hash. Os vencidos são apagados pela limpeza diária, e os de uma conta, junto com ela.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Usar `EmailVerificationService` e `PasswordResetService`, do `@nestjs/authentication` | já estão instalados e resolvem uso único, validade, hash e a resposta igual para todos |
| Pedir a senha ao confirmar | sem isso, alguém cadastraria o e-mail da vítima com a própria senha, esperaria ela clicar no link e entraria na conta |
| O cadastro deixa de entrar na conta na hora | é o que permite responder igual para todo mundo. Muda o [PRD 0004](0004-login.md) |
| O código vai depois de `#` no link | essa parte do endereço não é enviada ao servidor, então não fica em logs nem vai para outro site |
| Páginas que enviam o código por `POST` | antivírus e prévias de link abrem os endereços dos e-mails e gastariam um link que funcionasse só de abrir |
| `MAIL_TRANSPORT` sem valor padrão | com `file` como padrão, seria fácil publicar gravando links de senha em arquivo sem perceber |
| SMTP, e não a integração de um serviço | funciona com qualquer serviço, e a escolha fica para depois |
| Sem fila de envio | com o volume do plano gratuito, as 3 tentativas do pacote bastam; se falhar, a pessoa pede outro |

### Dependência nova

Aprovada junto com este PRD, no backend:

| Pacote | Para quê | Por que não fazer à mão |
| --- | --- | --- |
| `@nestjs/mail` (MIT, 1.0.1 em 25/12/2026, sem outras dependências) | montar e enviar os e-mails | codificação de acentos, anexos de texto e HTML, TLS e novas tentativas são fáceis de errar. O que está instalado não envia e-mail |

O pacote aceita o NestJS 12, que usamos, mas ainda não foi testado aqui. A primeira tarefa precisa provar que ele grava e envia um e-mail.

## Ameaças

Levantadas com a skill `security-and-hardening`. Quem controla um link destes controla a conta.

| Ameaça | Resposta |
| --- | --- |
| Descobrir quem tem conta pelo cadastro ou pela recuperação | mesma resposta e mesmo tempo, e o limite conta antes de procurar a conta |
| Cadastrar o e-mail de outra pessoa e esperar que ela confirme | a confirmação exige também a senha do cadastro, e recuperar a senha a substitui |
| Usar a confirmação para adivinhar a senha de alguém | os mesmos limites de tentativas da entrada |
| Adivinhar ou reaproveitar um link | código aleatório de 256 bits, com validade e uso único, garantido pelo banco |
| Ler o banco e usar os links pendentes | só o hash é guardado |
| Fazer o link apontar para outro site, forjando o endereço do pedido | o endereço vem de `WEB_URL` |
| Encher a caixa de entrada de alguém | 3 mensagens por hora para cada e-mail |
| Gastar a cota diária do serviço com e-mails inventados | 10 por hora para cada IP. Com muitos IPs, o risco permanece |
| O invasor continuar conectado depois da recuperação | todas as sessões acabam |
| Links nos logs ou no git | o log não os mostra, e `backend/var/` fica fora do git |
| A senha do SMTP vazar | fica só no `.env`, e o gitleaks já procura segredos |

## Limites conhecidos

- Alguém pode gastar as 3 mensagens por hora de um e-mail. A pessoa recebe esses e-mails e pode usar o último link.
- Os limites ficam na memória, como os do login, e zeram quando a API reinicia.
- Se a API parar no meio de um envio, o e-mail se perde, e a pessoa precisa pedir outro.
- Contas criadas antes deste PRD valem como confirmadas sem prova. Por isso, a publicação deve começar com o banco vazio.

## Riscos

- Quase todos os testes criam conta e já entram. Eles passam a precisar confirmar a conta, e a mudança precisa ficar em um lugar só: `createAccount` e `signIn`, em `frontend/e2e/api.ts`, e o equivalente no backend.
- Como hoje os testes criam uma conta por vez a partir de IPs diferentes, o limite por IP não deve atrapalhar. Isso precisa ser conferido na primeira tarefa.

## Testes

| O quê | Onde |
| --- | --- |
| Variáveis de e-mail e `WEB_URL` | `backend/src/config/env.spec.ts` |
| Cadastro, confirmação, recuperação, limites, limpeza, uso único simultâneo e respostas iguais | `backend/test/`, com banco de verdade e os e-mails na memória |
| Os fluxos inteiros, lendo o link no arquivo do e-mail, e acessibilidade | `frontend/e2e/` |
