import { WorkQueue } from './work-queue.js';

describe('WorkQueue', () => {
  /** Um trabalho que só acaba quando o teste manda. */
  const pending = () => {
    let finish = () => {};
    let fail = (_error: Error) => {};
    const promise = new Promise<void>((resolve, reject) => {
      finish = resolve;
      fail = reject;
    });
    return { run: vi.fn(() => promise), finish, fail };
  };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('roda até o máximo ao mesmo tempo, e os outros na ordem em que chegaram', async () => {
    const queue = new WorkQueue(2, 10, 1000);
    const jobs = [pending(), pending(), pending(), pending()];
    const results = jobs.map(({ run }, i) => queue.run(`${i}`, run));
    const started = () => jobs.map(({ run }) => run.mock.calls.length);

    await vi.advanceTimersByTimeAsync(0);
    expect(started()).toEqual([1, 1, 0, 0]);

    jobs[1].finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(started()).toEqual([1, 1, 1, 0]);

    for (const { finish } of jobs) finish();
    expect(await Promise.all(results)).toEqual([true, true, true, true]);
  });

  it('quem não teve a vez no prazo desiste sem rodar e não ocupa lugar', async () => {
    const queue = new WorkQueue(1, 10, 1000);
    const [first, late, next] = [pending(), pending(), pending()];
    const running = queue.run('a', first.run);
    const gaveUp = queue.run('b', late.run);

    await vi.advanceTimersByTimeAsync(1000);
    expect(await gaveUp).toBe(false);

    first.finish();
    next.finish();
    expect(await running).toBe(true);
    expect(await queue.run('b', next.run)).toBe(true);
    expect(late.run).not.toHaveBeenCalled();
  });

  it('um trabalho que falha passa a vez para o próximo', async () => {
    const queue = new WorkQueue(1, 10, 1000);
    const [first, next] = [pending(), pending()];
    const failed = expect(queue.run('a', first.run)).rejects.toThrow('falhou');
    const waiting = queue.run('b', next.run);

    first.fail(new Error('falhou'));
    next.finish();

    await failed;
    expect(await waiting).toBe(true);
  });

  it('a mesma chave roda um de cada vez, sem segurar as outras', async () => {
    const queue = new WorkQueue(2, 10, 1000);
    const [first, second, other] = [pending(), pending(), pending()];
    const running = queue.run('a', first.run);
    const waiting = queue.run('a', second.run);
    const free = queue.run('b', other.run);

    expect(other.run).toHaveBeenCalled();
    expect(second.run).not.toHaveBeenCalled();

    first.finish();
    second.finish();
    other.finish();
    expect(await Promise.all([running, waiting, free])).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('com a espera cheia, desiste na hora', async () => {
    const queue = new WorkQueue(1, 1, 1000);
    const job = pending();
    const accepted = [queue.run('a', job.run), queue.run('b', job.run)];

    expect(await queue.run('c', job.run)).toBe(false);

    job.finish();
    expect(await Promise.all(accepted)).toEqual([true, true]);
  });
});
