import { z } from 'zod';

export const createLinkSchema = z.object({
  // Só http e https: impede links como "javascript:..." no redirecionamento.
  url: z
    .url({
      protocol: /^https?$/,
      error: 'deve ser uma URL http ou https válida',
    })
    .max(2048, 'deve ter no máximo 2048 caracteres'),
});

export type CreateLink = z.infer<typeof createLinkSchema>;

// O limite é o maior valor que cabe na coluna integer do PostgreSQL.
export const linkIdSchema = z.coerce.number().int().min(1).max(2_147_483_647);
