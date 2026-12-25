import { describeUserAgent } from './describe-user-agent.js';

const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)';
const SAFARI = 'AppleWebKit/605.1.15 (KHTML, like Gecko)';
const UNKNOWN = {
  deviceType: null,
  deviceModel: null,
  os: null,
  browser: null,
};

describe('describeUserAgent', () => {
  it.each([
    [
      `Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) ${SAFARI} Version/18.5 Mobile/15E148 Safari/604.1`,
      ['mobile', 'Apple iPhone', 'iOS 18.5', 'Safari 18'],
    ],
    [
      `Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) ${SAFARI} Version/16.6 Mobile/15E148 Safari/604.1`,
      ['tablet', 'Apple iPad', 'iOS 16.6', 'Safari 16'],
    ],
    [
      `Mozilla/5.0 (Linux; Android 14; SM-S918B) ${WEBKIT} SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36`,
      ['mobile', 'Samsung SM-S918B', 'Android 14', 'Samsung Internet 25'],
    ],
    // O Chrome no Android esconde o modelo e a versão: é sempre "10; K".
    [
      `Mozilla/5.0 (Linux; Android 10; K) ${WEBKIT} Chrome/138.0.0.0 Mobile Safari/537.36`,
      ['mobile', null, 'Android', 'Chrome 138'],
    ],
    // O 11 se apresenta como 10.
    [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/138.0.0.0 Safari/537.36 Edg/138.0.0.0`,
      ['desktop', null, 'Windows 10 ou 11', 'Edge 138'],
    ],
    [
      `Mozilla/5.0 (Windows NT 6.1; Win64; x64) ${WEBKIT} Chrome/109.0.0.0 Safari/537.36`,
      ['desktop', null, 'Windows 7', 'Chrome 109'],
    ],
    // A versão é a mesma em qualquer Mac atual.
    [
      `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${SAFARI} Version/18.5 Safari/605.1.15`,
      ['desktop', 'Apple Macintosh', 'macOS', 'Safari 18'],
    ],
    [
      'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0',
      ['desktop', null, 'Linux', 'Firefox 140'],
    ],
    // Um app que busca o link sem abrir um navegador não diz o tipo.
    [
      'Dalvik/2.1.0 (Linux; U; Android 14; Foo Build/X)',
      [null, 'Generic Foo', 'Android 14', null],
    ],
  ])('%s', (userAgent, expected) => {
    expect(Object.values(describeUserAgent(userAgent))).toEqual(expected);
  });

  it.each([undefined, '', 'curl/8.9.1', '<script>alert(1)</script>', '🙂'])(
    'o que não é reconhecido fica vazio: %s',
    (userAgent) => {
      expect(describeUserAgent(userAgent)).toEqual(UNKNOWN);
    },
  );

  it('ignora o que passa de 500 caracteres', () => {
    const browser = 'Firefox/140.0';

    expect(describeUserAgent(' '.repeat(480) + browser).browser).toBe(
      'Firefox 140',
    );
    expect(describeUserAgent(' '.repeat(500) + browser)).toEqual(UNKNOWN);
  });

  it('corta cada valor no tamanho da coluna', () => {
    const { deviceModel, browser } = describeUserAgent(
      `Mozilla/5.0 (Linux; Android 14; SM-${'9'.repeat(200)}) Firefox/${'1'.repeat(200)}`,
    );

    expect(deviceModel).toHaveLength(100);
    expect(browser).toHaveLength(50);
  });
});
