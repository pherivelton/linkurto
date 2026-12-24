# 0008 - Validação no cadastro enquanto a pessoa digita

**Status:** Entregue ([PR #24](https://github.com/pherivelton/linkurto/pull/24))

## Problema

Na tela de criar conta, a pessoa só descobre que o e-mail ou a senha não servem depois de enviar. O campo da senha volta vazio, e ela precisa digitar tudo de novo.

## Objetivo

Mostrar, durante a digitação, o que já está certo e o que falta, com as mesmas regras da API. A senha também passa a exigir um número, na tela e na API. A pessoa pode ver a senha e a digita duas vezes, para não criar a conta com um erro de digitação. O botão "Criar conta" só é liberado quando tudo isso está certo.

## Requisitos

E-mail:

- [x] Ao digitar um e-mail válido, a tela mostra na hora, em verde, que ele é válido.
- [x] O aviso de e-mail inválido só aparece quando a pessoa sai do campo ou tenta enviar, e some assim que ela corrige ou apaga o campo. É a mesma regra da API: precisa de algo antes do `@` e de um domínio com ponto, então `ana@exemplo` não serve.

Senha:

- [x] A tela lista as regras abaixo do campo. Cada uma fica verde quando é cumprida e volta ao normal se deixar de ser:
  - Pelo menos 12 caracteres
  - Pelo menos uma letra maiúscula
  - Pelo menos uma letra minúscula
  - Pelo menos um número
  - Pelo menos um caractere especial, como ! ou @
  - Não ter partes do seu e-mail
- [x] A regra do e-mail só fica verde com o e-mail válido e a senha preenchida. Mudar o e-mail confere a senha de novo.

Repetir e mostrar a senha:

- [x] O campo "Repetir senha" mostra em verde quando as duas são iguais. O aviso de que são diferentes só aparece ao sair de um dos campos ou ao tentar enviar, e some assim que a pessoa corrige.
- [x] Mudar a primeira senha depois confere a igualdade de novo.
- [x] "Mostrar senha" começa desligado, vale para os dois campos e funciona pelo teclado. Ele desliga sozinho no envio.
- [x] Sair da página apaga as senhas digitadas e volta a escondê-las. Quem apertar "voltar" não vê a senha.

Botão:

- [x] "Criar conta" começa bloqueado e é liberado quando o e-mail e as seis regras estão certos e as duas senhas são iguais. Se algo deixar de estar, ele bloqueia de novo.
- [x] Com o botão bloqueado, nem o clique nem o Enter enviam o formulário, mesmo antes de a página terminar de carregar.
- [x] Tentar enviar com o botão bloqueado mostra o que falta e leva o foco ao primeiro campo que precisa de atenção.
- [x] Vale também para o texto colado, preenchido pelo gerenciador de senhas ou digitado antes de a página terminar de carregar.

API:

- [x] Senha sem número é recusada no cadastro (400), com o motivo. Contas antigas continuam entrando.
- [x] A API continua conferindo tudo. O que só ela sabe, como senha muito comum e e-mail já cadastrado, aparece depois do envio, como hoje. O aviso some quando a pessoa muda o campo recusado.
- [x] Um e-mail gigante no cadastro é recusado na hora, sem travar a API.
- [x] Um teste passa os mesmos exemplos de e-mail e senha pela tela e pela API, e falha se as duas discordarem.

Acessibilidade:

- [x] A cor não é o único sinal: cada regra também tem um ícone e um texto para leitor de tela, como "cumprida".
- [x] O leitor de tela avisa quantas regras já foram cumpridas e quais faltam quando isso muda, sem ler a lista inteira a cada letra.
- [x] O botão bloqueado continua acessível pelo teclado e é anunciado como indisponível.

## Fora do escopo

- A tela de entrar. Contas antigas podem ter senhas fora das regras de hoje e precisam continuar entrando.
- Avisar durante a digitação que o e-mail já tem conta.
- Repetir a senha na API: quem confere a digitação é a tela.

## Ameaças

| Ameaça | Resposta |
| --- | --- |
| Alguém pula a tela e chama a API direto | a tela só orienta; a API confere todas as regras de novo |
| Descobrir quem tem conta digitando e-mails | nada é consultado durante a digitação; o aviso só vem depois do envio, com o limite de tentativas |
| A senha vazar durante a conferência | ela é conferida no navegador, sem envio nem log, e a tela guarda só quais regras passaram |
| Alguém ver a senha na tela | ela começa escondida, e mostrar é escolha da pessoa |
| O navegador guardar ou enviar a senha visível | com a senha visível, o corretor ortográfico e o preenchimento automático ficam desligados, e ela volta a ficar escondida no envio |
| Outra pessoa no mesmo computador voltar à página e ver a senha | sair da página apaga as senhas digitadas |
| Um texto feito para travar a página | as regras são simples; a do e-mail levou menos de 1 ms com 5.000 caracteres, e a API recusa e-mails com mais de 254 antes das outras conferências |

## Decisões

| Decisão | Motivo |
| --- | --- |
| A regra das partes do e-mail também aparece na lista | sem ela, o botão seria liberado, e a API recusaria a senha por um motivo que a tela não mostrou |
| Senha muito comum é conferida só na API | a lista de senhas acrescentaria cerca de 530 KB comprimidos à página |
| Uma opção "Mostrar senha" só, para os dois campos | é uma caixa de seleção comum, que o teclado e o leitor de tela já entendem |
| A senha repetida não sai do navegador | a API não precisa dela, e assim há uma cópia a menos da senha |
| O limite de 128 caracteres fica fora da lista | quase ninguém chega nele; se acontecer, a API avisa |
| Copiar as regras para a tela, sem pacote novo | são poucas linhas, e o teste com os mesmos exemplos avisa se as cópias se separarem |
| Sem JavaScript, não dá para criar conta | sem ele, a tela não confere a senha repetida, e um erro de digitação faria a pessoa perder a conta |
| O erro de e-mail espera a pessoa sair do campo | na primeira letra, todo e-mail ainda está incompleto |

Este PRD muda uma decisão anterior, a de que só a API valida e a tela apenas mostra a mensagem dela. Isso continua valendo nas outras telas.
