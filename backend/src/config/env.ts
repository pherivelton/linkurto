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
export const envSchema = z
  .object({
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
    // Sem padrão: seria fácil publicar gravando os links de senha em arquivo.
    MAIL_TRANSPORT: z.enum(['file', 'smtp'], 'deve ser file ou smtp'),
    // Onde o file grava. Os testes da tela usam outra pasta, que eles esvaziam.
    MAIL_DIR: z.string().optional(),
    SMTP_URL: z
      .url({
        protocol: /^smtps?$/,
        error: 'deve ser uma URL como smtp://usuario:senha@servidor:587',
      })
      .optional(),
    MAIL_FROM: z.string().optional(),
    // Quantos e-mails a API envia em 24 horas: a cota do serviço de e-mail. Com
    // menos de 3, a parte da recuperação de senha seria zero.
    MAIL_DAILY_LIMIT: z.coerce.number().int().min(3).optional(),
    // O endereço da tela nos links dos e-mails. Nunca vem do pedido: alguém
    // poderia forjá-lo para receber o link de outra pessoa.
    WEB_URL: z.url({
      protocol: /^https?$/,
      error: 'deve ser o endereço da tela, como http://localhost:3000',
    }),
    // A chave das marcas dos códigos excluídos. Trocá-la libera todos eles.
    // Sem padrão: com uma chave conhecida, dá para descobrir quais eram.
    RETIRED_CODES_KEY: z
      .string('é obrigatória (veja o .env.example)')
      .min(32, 'deve ter pelo menos 32 caracteres (veja o .env.example)'),
  })
  .superRefine((env, context) => {
    if (env.MAIL_TRANSPORT !== 'smtp') return;
    for (const name of ['SMTP_URL', 'MAIL_FROM', 'MAIL_DAILY_LIMIT'] as const) {
      if (env[name]) continue;
      context.addIssue({
        code: 'custom',
        path: [name],
        message: 'é obrigatória quando MAIL_TRANSPORT é smtp',
      });
    }
    // Em http, quem controla a rede leria o link de senha.
    if (
      !/^(https:|http:\/\/(localhost|127\.0\.0\.1)(:|\/|$))/i.test(env.WEB_URL)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['WEB_URL'],
        message: 'deve usar https quando MAIL_TRANSPORT é smtp',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

function prefixOf(network: string): number {
  return Number(network.split('/')[1]);
}
