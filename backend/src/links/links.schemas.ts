import { z } from 'zod';

export const createLinkSchema = z.object({
  // Só http e https: impede links como "javascript:..." no redirecionamento.
  url: z
    .url({
      protocol: /^https?$/,
      error: 'deve ser uma URL http ou https válida',
    })
    .max(2048, 'deve ter no máximo 2048 caracteres')
    // O PostgreSQL não guarda esse caractere em texto.
    .refine((url) => !url.includes('\0'), 'não pode ter caractere nulo'),
});

export type CreateLink = z.infer<typeof createLinkSchema>;

// Só dígitos: Number() também aceitaria "1e1" e "0x10".
// O limite é o maior valor que cabe na coluna integer do PostgreSQL.
export const linkIdSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.int().min(1).max(2_147_483_647));
