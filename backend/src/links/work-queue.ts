type Waiting = { key: string; start: () => void };

/**
 * Roda até `max` trabalhos ao mesmo tempo, um de cada chave. Até `maxWaiting` outros
 * esperam a vez, por no máximo `maxWait` ms.
 */
export class WorkQueue {
  private readonly running = new Set<string>();
  private readonly waiting = new Set<Waiting>();

  constructor(
    private readonly max: number,
    private readonly maxWaiting: number,
    private readonly maxWait: number,
  ) {}

  /** Devolve false, sem rodar, se a vez não chegar no prazo ou houver gente demais. */
  async run(key: string, work: () => Promise<void>): Promise<boolean> {
    if (this.canRun(key)) this.running.add(key);
    else if (!(await this.waitTurn(key))) return false;
    try {
      await work();
      return true;
    } finally {
      this.running.delete(key);
      this.startNext();
    }
  }

  private canRun(key: string): boolean {
    return this.running.size < this.max && !this.running.has(key);
  }

  /** O lugar que vagou serve a um só: quem espera há mais tempo e pode rodar. */
  private startNext(): void {
    for (const { key, start } of this.waiting) {
      if (!this.canRun(key)) continue;
      this.running.add(key);
      start();
      return;
    }
  }

  private waitTurn(key: string): Promise<boolean> {
    if (this.waiting.size >= this.maxWaiting) return Promise.resolve(false);
    return new Promise((resolve) => {
      const leave = (hasTurn: boolean) => {
        clearTimeout(timer);
        this.waiting.delete(place);
        resolve(hasTurn);
      };
      const place = { key, start: () => leave(true) };
      const timer = setTimeout(() => leave(false), this.maxWait);
      this.waiting.add(place);
    });
  }
}
