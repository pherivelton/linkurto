import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { envSchema } from '../config/env.js';
import { migrations } from './migrations/index.js';

// Usado só pela CLI do TypeORM (scripts migration:*), a partir de dist/.
// O app configura a própria conexão em app.module.ts.
export default new DataSource({
  type: 'postgres',
  url: envSchema.shape.DATABASE_URL.parse(process.env.DATABASE_URL),
  entities: [join(import.meta.dirname, '../**/*.entity.js')],
  migrations,
});
