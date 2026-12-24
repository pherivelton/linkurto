/** "1 clique", "1.234 cliques". */
export function clicksLabel(clicks: number): string {
  return `${clicks.toLocaleString("pt-BR")} ${clicks === 1 ? "clique" : "cliques"}`;
}
