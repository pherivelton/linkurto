import { RepeatedLog } from './repeated-log.js';

describe('RepeatedLog', () => {
  const lines: [string, number][] = [];
  let log: RepeatedLog;

  beforeEach(() => {
    vi.useFakeTimers();
    lines.length = 0;
    log = new RepeatedLog((what, count) => lines.push([what, count]));
  });

  afterEach(() => {
    log.stop();
    vi.useRealTimers();
  });

  it('escreve uma linha por minuto de cada coisa, com a quantidade', () => {
    for (let i = 0; i < 1000; i++) log.add('a');
    log.add('b');
    expect(lines).toEqual([]);

    vi.advanceTimersByTime(60_000);

    expect(lines).toEqual([
      ['a', 1000],
      ['b', 1],
    ]);
  });

  it('recomeça do zero a cada minuto, e não escreve nada sem motivo', () => {
    log.add('a');
    vi.advanceTimersByTime(180_000);
    log.add('a');
    vi.advanceTimersByTime(60_000);

    expect(lines).toEqual([
      ['a', 1],
      ['a', 1],
    ]);
  });

  it('ao parar, escreve o que estava somado, uma vez só', () => {
    log.add('a');

    log.stop();
    vi.advanceTimersByTime(60_000);

    expect(lines).toEqual([['a', 1]]);
  });
});
