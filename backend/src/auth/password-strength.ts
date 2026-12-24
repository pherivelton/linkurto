import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as common from '@zxcvbn-ts/language-common';
import * as portuguese from '@zxcvbn-ts/language-pt-br';

// Tudo roda aqui: a senha não é enviada a nenhum serviço.
const estimator = new ZxcvbnFactory({
  graphs: common.adjacencyGraphs,
  dictionary: { ...common.dictionary, ...portuguese.dictionary },
});

/** As senhas mais comuns, mesmo cumprindo as outras regras: "Senha@123456". */
export function isEasyToGuess(password: string): boolean {
  return estimator.check(password, ['linkurto']).score < 3;
}

/** Olha o que vem antes do @: em "maria.souza@", "maria" e "souza". */
export function containsEmailPart(password: string, email: string): boolean {
  const [name] = email.toLowerCase().split('@');
  const parts = [
    name,
    ...name.split(/[^a-z0-9]+/),
    ...name.split(/[^a-z]+/),
    ...name.split(/\D+/),
  ];
  // O e-mail não tem acento, mas a senha pode ter: "José" também é "jose".
  const plain = password.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  // Partes de 1 ou 2 letras apareceriam em quase toda senha.
  return parts.some((part) => part.length >= 3 && plain.includes(part));
}
