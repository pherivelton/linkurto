type RingProps = {
  x: number;
  width: number;
  /** Metade da altura. As pontas são meios círculos com este raio. */
  half: number;
  stroke: number;
  /** A largura com o contorno da cor do fundo, que separa um elo do outro. */
  outline: number;
  color: string;
  /** Só a metade de cima, para passar por cima do elo vizinho. */
  top?: boolean;
  className?: string;
};

/** Sem clipPath: o "id" dele se repetiria nas páginas que o Next.js esconde. */
function Ring({
  x,
  width,
  half,
  stroke,
  outline,
  color,
  top = false,
  className,
}: RingProps) {
  const end = x + width;
  const arch = `A${half} ${half} 0 0 1 ${x + half} ${-half}H${end - half}A${half} ${half} 0 0 1 ${end} 0`;
  const rest = `A${half} ${half} 0 0 1 ${end - half} ${half}H${x + half}A${half} ${half} 0 0 1 ${x} 0Z`;
  const d = `M${x} 0${arch}${top ? "" : rest}`;
  return (
    <g className={className}>
      <path d={d} strokeWidth={outline} className="stroke-background" />
      <path
        // A cor desce um pouco mais, para não deixar uma fresta na emenda.
        d={top ? `M${x} 8V0${arch}V8` : d}
        strokeWidth={stroke}
        className={color}
      />
    </g>
  );
}

const symbol = { half: 105, stroke: 64, outline: 96 };
const symbolFront = { ...symbol, x: -130, width: 330, color: "stroke-brand" };

/** O símbolo do linkurto: dois elos. O nome vem escrito ao lado. */
export function LogoSymbol() {
  return (
    <svg
      viewBox="0 0 200 110"
      aria-hidden="true"
      fill="none"
      className="h-5.5 w-10 shrink-0"
    >
      <g transform="translate(62 55) scale(.36)">
        <Ring {...symbolFront} />
        <Ring {...symbol} x={65} width={280} color="stroke-brand-soft" />
        <Ring {...symbolFront} top />
      </g>
    </svg>
  );
}

const rings = [
  { x: -520, color: "stroke-brand-soft", className: "chain-left" },
  { x: -190, color: "stroke-brand", className: "chain-middle" },
  { x: 140, color: "stroke-brand-soft", className: "chain-right" },
].map((ring) => ({ ...ring, width: 460, half: 120, stroke: 68, outline: 92 }));

type ChainProps = {
  className: string;
  /** Uma URL comprida encolhe e vira o elo do meio. Os passos ficam no globals.css. */
  animated?: boolean;
};

/** Enfeite. */
export function Chain({ className, animated = false }: ChainProps) {
  const parts = animated
    ? rings
    : rings.map((ring) => ({ ...ring, className: undefined }));
  return (
    <svg
      viewBox="0 0 640 134"
      aria-hidden="true"
      fill="none"
      className={`chain overflow-visible select-none ${className}`}
    >
      <g transform="translate(233 67) scale(.42)">
        {parts.map((ring) => (
          <Ring key={ring.x} {...ring} />
        ))}
        {parts.toReversed().map((ring) => (
          <Ring key={ring.x} {...ring} top />
        ))}
      </g>
      {animated && (
        <g transform="translate(0 67)">
          <g className="chain-capsule fill-foreground">
            <rect fill="none" className="stroke-brand" />
            <text x="30" className="chain-long-url">
              https://exemplo.com/cursos/2027/turma-de-janeiro?origem=email
            </text>
            <text x="40" className="chain-short-url">
              linkurto/meu-curso
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}
