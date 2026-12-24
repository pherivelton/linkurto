type CountTableProps = {
  label: string;
  header: string;
  rows: { name: string; clicks: number }[];
};

export function CountTable({ label, header, rows }: CountTableProps) {
  return (
    <table aria-label={label} className="w-full text-sm">
      <thead>
        <tr className="text-zinc-600 dark:text-zinc-400">
          <th scope="col" className="py-2 text-left font-medium">
            {header}
          </th>
          <th scope="col" className="py-2 pl-4 text-right font-medium">
            Cliques
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, clicks }) => (
          <tr
            key={name}
            className="border-t border-zinc-200 dark:border-zinc-800"
          >
            <th scope="row" className="py-2 text-left font-normal break-all">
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
