import { referrerHost } from './referrer-host.js';

describe('referrerHost', () => {
  it.each([
    ['https://github.com/nestjs/nest?a=1#topo', 'github.com'],
    ['http://localhost:3000/', 'localhost'],
    // Nada além do domínio pode ser guardado: aqui há dados pessoais.
    [
      'https://ana:segredo@mail.exemplo.com/caixa?email=ana@x.com',
      'mail.exemplo.com',
    ],
    ['https://GitHub.com', 'github.com'],
    ['https://café.com/', 'xn--caf-dma.com'],
  ])('guarda só o domínio de %s', (referer, host) => {
    expect(referrerHost(referer)).toBe(host);
  });

  it.each([
    ['ausente', undefined],
    ['vazia', ''],
    ['que não é URL', 'github.com'],
    ['com script', 'javascript:alert(1)'],
    ['com HTML', '<script>alert(1)</script>'],
    ['de aplicativo', 'android-app://com.google.android.gm/'],
    ['de arquivo', 'file:///C:/Users/ana/pagina.html'],
    ['com domínio longo demais', `https://${'a'.repeat(254)}/`],
  ])('ignora uma origem %s', (_, referer) => {
    expect(referrerHost(referer)).toBeNull();
  });
});
