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

## Fora do escopo

- Captcha e aviso por e-mail quando houver muitas tentativas.
- Limite para criar links e para abrir links curtos.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Pacote oficial `@nestjs/throttler` | já traz a contagem, o bloqueio e a limpeza da memória |
| Limitar por e-mail | não depende do endereço, que pode ser falsificado |
| Limitar também por endereço | barra quem testa muitos e-mails e evita sobrecarga |
| A mesma resposta para e-mail que não existe | o bloqueio não revela quem tem conta |
| Entrar com sucesso também conta | é mais simples, e ninguém entra 10 vezes em 15 minutos |
| Contagem na memória | há um backend só; ela zera quando ele reinicia |
| Cabeçalhos escritos à mão, sem o pacote `helmet` | são poucas linhas |
| `'unsafe-inline'` nos scripts das telas | o Next.js põe scripts nas páginas prontas; tirar exigiria montar cada página a cada visita |

## Limites conhecidos

- Alguém pode errar a senha de outra pessoa de propósito e impedir que ela entre por 15 minutos. Quem já está logado continua.
- Sem um servidor na frente do Next.js, dá para falsificar o endereço no cabeçalho `X-Forwarded-For`. O limite por e-mail continua valendo.

## Antes de publicar na internet

- [ ] **O cadastro revela quem tem conta:** ele responde "Já existe uma conta com este e-mail". Para esconder isso, é preciso confirmar o cadastro por e-mail.
- [ ] Colocar um servidor na frente do Next.js que informe o endereço verdadeiro em `X-Forwarded-For`.
- [ ] Usar HTTPS e enviar o cabeçalho `Strict-Transport-Security`.
- [ ] Com mais de um backend, guardar a contagem em um lugar comum, como o Redis.
- [ ] Rever a senha do banco, que hoje é a do exemplo.
- [ ] Limitar a criação de links. Uma conta criou 300 em 5 segundos, e poderia ocupar todos os códigos bons.
- [ ] Limitar os cliques que viram registro e decidir por quanto tempo guardá-los. Cada acesso grava uma linha, sem exigir login.
