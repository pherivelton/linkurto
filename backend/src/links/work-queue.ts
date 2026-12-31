/** Roda até `max` trabalhos ao mesmo tempo. Os outros esperam a vez, até `maxWait` ms. */
export class WorkQueue {
  private running = 0;
  private readonly waiting = new Set<() => void>();

  constructor(
    private readonly max: number,
    private readonly maxWait: number,
  ) {}

  /** Devolve false, sem rodar, se a vez não chegar no prazo. */
  async run(work: () => Promise<void>): Promise<boolean> {
    if (this.running < this.max) this.running++;
    else if (!(await this.waitTurn())) return false;
    try {
      await work();
      return true;
    } finally {
      // Quem espera há mais tempo fica com o lugar.
      const [next] = this.waiting;
      if (next) next();
      else this.running--;
    }
  }

  private waitTurn(): Promise<boolean> {
    return new Promise((resolve) => {
      const leave = (hasTurn: boolean) => {
        clearTimeout(timer);
        this.waiting.delete(start);
        resolve(hasTurn);
      };
      const start = () => leave(true);
      const timer = setTimeout(() => leave(false), this.maxWait);
      this.waiting.add(start);
    });
  }
}
