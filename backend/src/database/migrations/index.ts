import type { MixedList } from 'typeorm';

// Adicione aqui cada migration gerada, em ordem. A lista explícita funciona
// igual no build (dist/), nos testes e na CLI do TypeORM.
export const migrations: MixedList<Function> = [];
