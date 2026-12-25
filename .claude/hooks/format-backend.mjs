// Formata com o Prettier o arquivo do backend que o Claude acabou de editar.
// Cobre os mesmos arquivos do `npm run format`. O lint fica de fora: leva mais de 10 s.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const backend = resolve(import.meta.dirname, '../../backend');
const file = JSON.parse(readFileSync(0, 'utf8')).tool_input.file_path;

if (/^(src|test)[\\/].*\.ts$/.test(relative(backend, file))) {
  try {
    execFileSync(process.execPath, [join(backend, 'node_modules/prettier/bin/prettier.cjs'), '--write', file], {
      cwd: backend,
      stdio: ['ignore', 'ignore', 'inherit'],
    });
  } catch {
    process.exit(2); // com 2, o Claude lê o erro do Prettier
  }
}
