/**
 * Um arquivo de cidades (.mmdb) com uma rede IPv4 só, para os testes não
 * precisarem do verdadeiro, que tem 120 MB e muda todo mês.
 * Formato: https://maxmind.github.io/MaxMind-DB/
 */
export function cityFile(network: string, record: object): Buffer {
  const [address, prefix] = network.split('/');
  const bits = address
    .split('.')
    .map((byte) => Number(byte).toString(2).padStart(8, '0'))
    .join('')
    .slice(0, Number(prefix));
  // Em uma árvore IPv6, os endereços IPv4 ficam depois de 96 zeros.
  const path = `${'0'.repeat(96)}${bits}`.split('');

  // Cada nó tem dois destinos: o do bit 0 e o do bit 1.
  const tree = path.flatMap((bit, index) => {
    const isLast = index === path.length - 1;
    const next = isLast ? path.length + 16 : index + 1;
    const nothing = path.length;
    return bit === '0' ? [next, nothing] : [nothing, next];
  });

  return Buffer.concat([
    ...tree.map((target) => Buffer.from([0, target >> 8, target & 0xff])),
    Buffer.alloc(16),
    encode(record),
    Buffer.from('\xab\xcd\xefMaxMind.com', 'latin1'),
    encode({
      node_count: path.length,
      record_size: 24,
      ip_version: 6,
      binary_format_major_version: 2,
      binary_format_minor_version: 0,
      build_epoch: 0,
      database_type: 'teste',
      languages: ['en'],
      description: {},
    }),
  ]);
}

function encode(value: unknown): Buffer {
  if (typeof value === 'string') {
    const text = Buffer.from(value);
    return Buffer.concat([header(2, text.length), text]);
  }
  if (typeof value === 'number') {
    const number = Buffer.alloc(8);
    number.writeDoubleBE(value);
    return Buffer.concat([header(3, 8), number]);
  }
  if (Array.isArray(value)) {
    return Buffer.concat([
      Buffer.from([value.length, 4]),
      ...value.map(encode),
    ]);
  }
  const entries = Object.entries(value as object);
  return Buffer.concat([
    header(7, entries.length),
    ...entries.flat().map(encode),
  ]);
}

function header(type: number, size: number): Buffer {
  return size < 29
    ? Buffer.from([(type << 5) | size])
    : Buffer.from([(type << 5) | 29, size - 29]);
}
