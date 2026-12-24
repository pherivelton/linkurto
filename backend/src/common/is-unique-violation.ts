import { QueryFailedError } from 'typeorm';

const UNIQUE_VIOLATION = '23505'; // código de erro do PostgreSQL

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
  );
}
