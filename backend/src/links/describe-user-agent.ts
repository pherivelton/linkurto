import UAParser from 'ua-parser-js';
import type { LinkDevice } from './link-device.entity.js';

// O texto vem de quem acessa. O de um navegador comum tem menos de 300.
const MAX_LENGTH = 500;

/** O aparelho, o sistema e o navegador. O que não for reconhecido vira null. */
export function describeUserAgent(
  userAgent = '',
): Pick<LinkDevice, 'deviceType' | 'deviceModel' | 'os' | 'browser'> {
  const parser = new UAParser(userAgent.slice(0, MAX_LENGTH));
  const { vendor, model, type } = parser.getDevice();
  const os = parser.getOS();
  const browser = parser.getBrowser();
  // O Chrome no Android troca o modelo por K, e a versão é sempre 10.
  const isHidden = model === 'K';

  return {
    // Um computador não diz o tipo; alguns apps do Android também não.
    deviceType: join(
      20,
      type ?? (os.name && os.name !== 'Android' ? 'desktop' : undefined),
    ),
    deviceModel: isHidden ? null : join(100, vendor, model),
    os: join(50, ...describeOs(os.name, isHidden ? undefined : os.version)),
    browser: join(50, browser.name?.replace(/^Mobile /, ''), browser.major),
  };
}

/** Sem a versão, quando o navegador informa sempre a mesma. */
function describeOs(name?: string, version?: string): (string | undefined)[] {
  if (name === 'Mac OS') return ['macOS'];
  if (name === 'Chromium OS') return ['ChromeOS'];
  if (name === 'Windows' && version === '10') return ['Windows 10 ou 11'];
  return [name, version];
}

function join(maxLength: number, ...parts: (string | undefined)[]) {
  return parts.filter(Boolean).join(' ').slice(0, maxLength) || null;
}
