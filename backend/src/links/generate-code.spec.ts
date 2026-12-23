import { generateCode } from './generate-code.js';

describe('generateCode', () => {
  it('gera 6 letras ou números', () => {
    expect(generateCode()).toMatch(/^[A-Za-z0-9]{6}$/);
  });

  it('gera códigos diferentes a cada chamada', () => {
    const codes = Array.from({ length: 100 }, generateCode);
    expect(new Set(codes).size).toBe(100);
  });
});
