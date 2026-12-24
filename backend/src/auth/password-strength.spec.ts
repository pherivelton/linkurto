import { containsEmailPart, isEasyToGuess } from './password-strength.js';

describe('isEasyToGuess', () => {
  it.each([
    'Senha@123456',
    'Qwertyuiop1!',
    'Linkurto@2024',
    // Só o dicionário em português reconhece esta.
    'Desenvolvimento!',
  ])('reconhece uma senha muito comum: %s', (password) => {
    expect(isEasyToGuess(password)).toBe(true);
  });

  it.each(['Flamengo2024!', 'Praia verde mesa!', 'x7K!p2m#Qz9$'])(
    'aceita uma senha razoável: %s',
    (password) => {
      expect(isEasyToGuess(password)).toBe(false);
    },
  );
});

describe('containsEmailPart', () => {
  it.each(['Maria-verde-mesa', 'praia-SOUZA-mesa', 'Praia-1987-mesa'])(
    'reconhece uma parte do e-mail: %s',
    (password) => {
      expect(containsEmailPart(password, 'maria.souza1987@gmail.com')).toBe(
        true,
      );
    },
  );

  it.each([
    ['nome curto com números', 'Ze87-verde-mesa', 'ze87@gmail.com'],
    ['nome curto entre pontos', 'Ze87-verde-mesa', 'ze87.silva@gmail.com'],
    ['nome feito de partes curtas', 'Jo.li-verde-mesa', 'jo.li@gmail.com'],
    ['acento', 'José-verde-mesa', 'jose@gmail.com'],
  ])('reconhece %s', (_, password, email) => {
    expect(containsEmailPart(password, email)).toBe(true);
  });

  it.each([
    ['o que vem depois do @', 'Combinado-gmail!', 'maria.souza@gmail.com'],
    ['partes de 1 ou 2 letras', 'Praia-verde-mesa', 'a.ve@gmail.com'],
  ])('não conta %s', (_, password, email) => {
    expect(containsEmailPart(password, email)).toBe(false);
  });
});
