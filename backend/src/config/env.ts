import { z } from 'zod';

// Validado ao iniciar: se algo estiver faltando ou inválido, o app não sobe.
export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: 'deve ser uma URL do PostgreSQL (veja o .env.example)',
  }),
});

export type Env = z.infer<typeof envSchema>;
