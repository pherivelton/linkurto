import { z } from 'zod';

// Os nomes são grupos de endereços que o Express já conhece.
const proxySchema = z.union(
  [
    z.enum(['loopback', 'linklocal', 'uniquelocal']),
    z.ipv4(),
    z.ipv6(),
    // Uma rede maior do que estas confiaria em boa parte da internet.
    z.cidrv4().refine((network) => prefixOf(network) >= 8),
    // As que começam com zero podem incluir todo o IPv4, como ::ffff:0:0/96.
    z
      .cidrv6()
      .refine(
        (network) => prefixOf(network) >= 32 && parseInt(network, 16) > 0,
      ),
  ],
  'deve ter só endereços ou redes pequenas, separados por vírgula',
);

// Validado ao iniciar: se algo estiver faltando ou inválido, o app não sobe.
export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: 'deve ser uma URL do PostgreSQL (veja o .env.example)',
  }),
  // De quem a API aceita o endereço de quem acessa, em X-Forwarded-For.
  TRUST_PROXY: z
    .string()
    .default('loopback')
    .transform((list) => list.split(',').map((proxy) => proxy.trim()))
    .pipe(z.array(proxySchema)),
  // O arquivo de cidades. Sem ele, o local dos aparelhos fica vazio.
  GEOIP_DB: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

function prefixOf(network: string): number {
  return Number(network.split('/')[1]);
}
