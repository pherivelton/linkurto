import { z } from 'zod';

// Os nomes são grupos de endereços que o Express já conhece.
const proxySchema = z.union(
  [
    z.enum(['loopback', 'linklocal', 'uniquelocal']),
    z.ipv4(),
    z.ipv6(),
    // Uma rede maior do que /8 confiaria em boa parte da internet.
    z.cidrv4().refine(isSmallNetwork),
    z.cidrv6().refine(isSmallNetwork),
  ],
  'deve ter só endereços ou redes, de /8 para menores, separados por vírgula',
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
});

export type Env = z.infer<typeof envSchema>;

function isSmallNetwork(network: string): boolean {
  return Number(network.split('/')[1]) >= 8;
}
