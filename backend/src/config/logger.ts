import { ConsoleLogger } from '@nestjs/common';

// O que um erro do banco traz da consulta e da linha recusada, como o e-mail.
const PERSONAL_DATA = ['parameters', 'detail', 'where', 'driverError'];

/** Em produção, uma linha de JSON; fora dela, texto, mais fácil de ler no terminal. */
export const createLogger = (
  isProduction = process.env.NODE_ENV === 'production',
) => new ConsoleLogger({ json: isProduction, redact: PERSONAL_DATA });
