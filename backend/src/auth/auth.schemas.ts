import { z } from 'zod';

const email = z
  .string('deve ser um e-mail válido')
  .trim()
  .pipe(
    z
      .email('deve ser um e-mail válido')
      .max(254, 'deve ter no máximo 254 caracteres'),
  );

export const signUpSchema = z.object({
  email,
  password: z
    .string('deve ter de 8 a 128 caracteres')
    .min(8, 'deve ter de 8 a 128 caracteres')
    .max(128, 'deve ter de 8 a 128 caracteres'),
});

// Sem as regras do cadastro: aqui, uma senha fora da regra é só uma senha errada.
export const signInSchema = z.object({
  email,
  password: z.string('é obrigatória').min(1, 'é obrigatória'),
});

export type SignUp = z.infer<typeof signUpSchema>;
export type SignIn = z.infer<typeof signInSchema>;
