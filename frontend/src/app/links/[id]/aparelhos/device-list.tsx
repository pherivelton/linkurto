import type { ReactNode } from "react";
import { LocalTime } from "@/app/local-time";
import type { Device } from "@/lib/api";

const TYPES: Record<string, string> = {
  mobile: "Celular",
  tablet: "Tablet",
  desktop: "Computador",
  smarttv: "TV",
  console: "Videogame",
  wearable: "Relógio",
};

export function DeviceList({ devices }: { devices: Device[] }) {
  return (
    // O Safari ignora a lista sem marcadores; o role a devolve ao VoiceOver.
    <ul role="list" className="divide-y divide-zinc-200 dark:divide-zinc-800">
      {devices.map((device) => (
        <li key={device.id} className="flex flex-col gap-3 py-5">
          <h2 className="font-semibold break-words">{deviceName(device)}</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
            <Detail name="Último acesso">
              <LocalTime date={device.lastSeenAt} />
            </Detail>
            <Detail name="Primeiro acesso">
              <LocalTime date={device.firstSeenAt} />
            </Detail>
            <Detail name="Cliques">
              {device.clicks.toLocaleString("pt-BR")}
            </Detail>
            <Detail name="IP">{device.ip}</Detail>
            <Detail name="Sistema">{device.os}</Detail>
            <Detail name="Navegador">{device.browser}</Detail>
            <Detail name="Cidade">{device.city}</Detail>
            <Detail name="Estado">{device.state}</Detail>
            <Detail name="Localização aproximada">{position(device)}</Detail>
          </dl>
        </li>
      ))}
    </ul>
  );
}

function Detail({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-zinc-600 dark:text-zinc-400">{name}</dt>
      <dd className="break-words">{children ?? "Desconhecido"}</dd>
    </div>
  );
}

/** Sem o modelo, o navegador ajuda a distinguir um aparelho do outro. */
function deviceName({ deviceType, deviceModel, browser }: Device): string {
  const type = TYPES[deviceType ?? ""];
  return (
    [type, deviceModel ?? browser].filter(Boolean).join(" · ") ||
    "Dispositivo desconhecido"
  );
}

/** Duas casas são cerca de 1 km, mais do que a estimativa consegue acertar. */
function position({ latitude, longitude }: Device): string | null {
  if (latitude === null || longitude === null) return null;
  return [
    `${degrees(latitude)} ${latitude < 0 ? "S" : "N"}`,
    `${degrees(longitude)} ${longitude < 0 ? "O" : "L"}`,
  ].join(", ");
}

function degrees(value: number): string {
  return `${Math.abs(value).toFixed(2).replace(".", ",")}°`;
}
