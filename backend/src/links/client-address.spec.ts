import { clientAddress } from './client-address.js';

describe('clientAddress', () => {
  it.each([
    ['203.0.113.7', '203.0.113.7'],
    ['2001:db8::1', '2001:db8::1'],
    // O mesmo endereço não pode aparecer de duas formas.
    ['::ffff:203.0.113.7', '203.0.113.7'],
    ['::FFFF:203.0.113.7', '203.0.113.7'],
    // O PostgreSQL não aceita a interface de rede junto do endereço.
    ['fe80::1%eth0', 'fe80::1'],
  ])('%s vira %s', (ip, address) => {
    expect(clientAddress(ip)).toBe(address);
  });

  it.each([
    undefined,
    '',
    'desconhecido',
    '203.0.113.7:50000',
    '203.0.113',
    "1.1.1.1'; DROP TABLE links;--",
  ])('ignora o que não é um IP: %s', (ip) => {
    expect(clientAddress(ip)).toBeNull();
  });
});
