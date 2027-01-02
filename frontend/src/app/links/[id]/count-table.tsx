type CountTableProps = {
  label: string;
  header: string;
  rows: { name: string; clicks: number }[];
};

export function CountTable({ label, header, rows }: CountTableProps) {
  return (
    <table aria-label={label} className="w-full text-sm">
      <thead>
        <tr className="text-muted">
          <th scope="col" className="py-2 text-left font-semibold">
            {header}
          </th>
          <th scope="col" className="py-2 pl-4 text-right font-semibold">
            Cliques
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, clicks }) => (
          <tr key={name} className="border-t border-line">
            <th scope="row" className="py-2 text-left font-normal wrap-anywhere">
              {name}
            </th>
            <td className="py-2 pl-4 text-right tabular-nums">
              {clicks.toLocaleString("pt-BR")}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
