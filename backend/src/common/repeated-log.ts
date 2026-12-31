const ONE_MINUTE = 60 * 1000;

/**
 * Soma o que pode se repetir sem parar, como em um ataque, e escreve uma linha por
 * minuto com a quantidade. Chame `add` só com textos de uma lista fixa, nunca com
 * algo do pedido: cada um ocupa memória e vira uma linha.
 */
export class RepeatedLog {
  private readonly counts = new Map<string, number>();
  // Criado fora de um pedido, para a linha não sair com o `traceId` de um deles.
  private readonly timer = setInterval(() => this.write(), ONE_MINUTE).unref();

  constructor(
    private readonly writeLine: (what: string, count: number) => void,
  ) {}

  add(what: string): void {
    this.counts.set(what, (this.counts.get(what) ?? 0) + 1);
  }

  /** Escreve o que falta. Chame em `onApplicationShutdown`. */
  stop(): void {
    clearInterval(this.timer);
    this.write();
  }

  private write(): void {
    for (const [what, count] of this.counts) this.writeLine(what, count);
    this.counts.clear();
  }
}
