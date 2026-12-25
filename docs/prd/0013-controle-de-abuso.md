# 0013 - Controle de abuso

**Status:** Aprovado em 25/12/2026. Depende dos PRDs [0010](0010-minha-conta.md), [0011](0011-editar-link.md) e [0012](0012-confirmar-email-e-recuperar-senha.md).

## Problema

Com o cadastro aberto, alguém vai usar o linkurto para esconder um link de golpe. Hoje não há como tirar esse link do ar sem apagá-lo, o que libera o código para ser usado de novo, nem como impedir a conta de criar outros. Quem recebe o link também não tem onde denunciar. E nada limita a criação: uma conta já criou 300 links em 5 segundos.

## Objetivo

Quem administra o linkurto tira do ar um link ou uma conta inteira com um comando, qualquer pessoa sabe como denunciar, e uma conta não consegue sobrecarregar o sistema.

## Requisitos

Limites:

- [ ] Uma conta cria no máximo 30 links por hora. O próximo responde 429, a tela explica e mantém o que foi digitado. Pedidos recusados por outro motivo não contam.
- [ ] Uma conta faz no máximo 60 consultas por minuto, somando as estatísticas e os aparelhos. A próxima responde 429, e a tela diz para esperar.
- [ ] Uma conta não gasta o limite da outra. Listar, editar, excluir e abrir links não são afetados.

Link desativado:

- [ ] `GET /:code` e `HEAD /:code` respondem 410, não redirecionam e não contam nem registram nada. O navegador mostra uma página dizendo que o link foi desativado, sem mostrar o destino.
- [ ] A pessoa dona o vê na lista como desativado, com o contato para contestar. Editar e excluir respondem 409.
- [ ] O código não pode ser usado de novo por ninguém.
- [ ] Excluir a conta mantém só o código, a URL e as datas do link desativado, sem dono. Os cliques e aparelhos dele são apagados.
- [ ] Reativar devolve o link como estava, com os números de antes.

Conta bloqueada:

- [ ] As sessões abertas deixam de funcionar no próximo pedido, e entrar com a senha certa responde 403, com o contato. Com a senha errada, a resposta é o mesmo 401 de sempre.
- [ ] Todos os links da conta respondem 410, como os desativados.
- [ ] Recuperar a senha não desbloqueia a conta. A resposta é a mesma de sempre, e nenhum e-mail é enviado.
- [ ] Confirmar o e-mail e um link de senha pedido antes do bloqueio também não dão acesso. A limpeza das contas não confirmadas não apaga uma conta bloqueada, para o e-mail não ficar livre.
- [ ] Desbloquear devolve o acesso e os links, menos os que foram desativados um a um.

Comandos, na pasta `backend`:

- [ ] `npm run moderate -- show-link <código>` mostra a URL, as datas de criação e de troca da URL, o total de cliques, o e-mail da conta e se algo está bloqueado.
- [ ] `disable-link`, `enable-link`, `disable-account` e `enable-account` fazem a mudança e dizem o resultado. Os de link recebem o código, e os de conta, o e-mail.
- [ ] Código ou e-mail que não existe, ou comando errado, mostra uma mensagem clara, não muda nada e termina com erro.
- [ ] Repetir um comando não dá erro nem muda a data do bloqueio.

Denúncia:

- [ ] A página pública `/denunciar` diz o que pode ser denunciado e o que enviar: o link curto, para onde ele levou e por quê. O contato é o mesmo e-mail de `/privacidade`.
- [ ] O rodapé de todas as páginas e a página de link desativado levam a ela ou mostram o contato.
- [ ] As telas novas ou alteradas funcionam em 360 px de largura, só com o teclado e com leitor de tela.
- [ ] `/privacidade` diz que um link desativado por abuso continua guardado, sem ligação com a conta excluída.

## Fora do escopo

- Tela de administração e contas com papel de administrador.
- Formulário de denúncia, com os dados guardados no banco.
- Conferir as URLs em uma lista de sites perigosos, como a do Google: envia os endereços a outra empresa.
- Página de aviso antes de cada redirecionamento.
- Limite do total de links por conta.
- Layout: as telas usam os componentes e o estilo de hoje. O visual é uma etapa própria, depois das funcionalidades.
- As pendências de servidor do [PRD 0007](0007-protecao-do-login.md#antes-de-publicar-na-internet), como HTTPS, domínio, senha do banco e blocos IPv6. Elas ficam para o PRD da publicação.

## Banco de dados

Uma migration acrescenta `disabledAt` (`timestamptz`, pode ficar vazia) às tabelas `links` e `users`. Vazia, nada muda.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Comandos no servidor, e não uma tela | uma tela de administração na internet é um alvo novo e exige papéis e permissões. No começo, as denúncias devem ser poucas |
| Desativar, e não excluir | excluir liberaria o código, e a mesma pessoa poderia recriar o link do golpe |
| Impedir a dona de excluir um link desativado | pelo mesmo motivo |
| Bloquear a conta sem marcar cada link | desbloquear não precisa adivinhar quais links já estavam desativados |
| 410 para o link desativado, como o expirado | os dois existiram e não abrem mais; o texto da página é que muda |
| Denúncia por e-mail | um formulário público seria mais uma porta para spam e mais dados pessoais para guardar |
| Limite por conta, e não por IP | as rotas exigem login, e uma empresa inteira pode usar o mesmo IP |
| 30 links por hora | sobra para quem cria à mão e barra um programa |
| Contagem na memória, com o `@nestjs/throttler` | já é usada no login e nos cliques |

Este PRD muda uma decisão do [PRD 0010](0010-minha-conta.md): a exclusão da conta deixa os links desativados, sem dono.

## Ameaças

Levantadas com a skill `security-and-hardening`.

| Ameaça | Resposta |
| --- | --- |
| Recriar o link do golpe com o mesmo código | o link desativado mantém o código, mesmo que a conta seja excluída |
| Reativar o link com uma edição | editar um link desativado responde 409 |
| Trocar a URL por uma inocente antes da análise | `show-link` mostra a data da troca, e a denúncia pede o endereço de destino |
| Criar outra conta depois do bloqueio | exige outro e-mail confirmado. Isso atrasa, mas não impede |
| Usar os comandos sem permissão | eles só rodam no servidor, com acesso ao banco. A API não tem nenhuma rota para isso |
| Denúncias falsas para derrubar o link de alguém | nada é automático: uma pessoa decide, e dá para reativar |
| O e-mail da conta aparecer onde não deve | só `show-link` o mostra, no terminal de quem administra |
| Descobrir pela entrada que uma conta está bloqueada | só quem acerta a senha vê o aviso |
| Consultas pesadas repetidas sem parar | limite de 60 por minuto em cada conta |

## Limites conhecidos

- Cada backend conta os limites na própria memória, e eles zeram ao reiniciar.
- Várias contas somam vários limites.
- Quem clica vai direto ao destino e não vê o linkurto, então pode não saber onde denunciar.
- Alguém precisa ler as denúncias. Não há prazo nem aviso automático.
- Não há registro de quem rodou cada comando. Com uma pessoa só administrando, a data basta.

## Testes

| O quê | Onde |
| --- | --- |
| Limites, link e conta bloqueados em cada rota, exclusão da conta e código preso | `backend/test/`, com banco de verdade |
| Os comandos, com argumentos certos e errados | `backend/test/` |
| Lista com link desativado, avisos, `/denunciar` e acessibilidade | `frontend/e2e/` |
