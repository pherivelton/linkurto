#!/usr/bin/env node
// Cobra testes nas linhas do backend que a branch mudou (CONSTRAINTS.md).
// Uso: npm run test:cov, no backend, que gera antes o coverage/lcov.info.
// Saída: 0 dentro da meta, 1 abaixo dela, 2 não deu para conferir.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const MINIMUM = 80; // % das linhas executáveis novas ou alteradas
const root = join(import.meta.dirname, '..');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe' });

try {
  const base = git('merge-base', 'origin/main', 'HEAD').trim();

  // Linhas novas ou alteradas, por arquivo. O git diff não vê arquivos sem "git add".
  const changed = new Map();
  let file;
  for (const line of git('diff', '--unified=0', base, '--', 'backend/src').split('\n')) {
    if (line.startsWith('+++ ')) changed.set((file = line.slice(6)), new Set());
    const hunk = /^@@ \S+ \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (hunk) for (let i = 0; i < Number(hunk[2] ?? 1); i++) changed.get(file).add(Number(hunk[1]) + i);
  }
  const untracked = git('ls-files', '--others', '--exclude-standard', '--', 'backend/src').split('\n');

  let total = 0;
  const missing = [];
  const report = readFileSync(join(root, 'backend/coverage/lcov.info'), 'utf8');
  if (!report.includes('DA:')) throw new Error('coverage/lcov.info está vazio');
  for (const line of report.split('\n')) {
    if (line.startsWith('SF:')) file = `backend/${line.slice(3).trim().replaceAll('\\', '/')}`;
    const hits = /^DA:(\d+),(\d+)/.exec(line);
    if (!hits || !(untracked.includes(file) || changed.get(file)?.has(Number(hits[1])))) continue;
    total++;
    if (hits[2] === '0') missing.push(`${file}:${hits[1]}`);
  }

  const covered = total ? (100 * (total - missing.length)) / total : 100;
  console.log(`Linhas mudadas no backend: ${total}, testadas: ${covered.toFixed(1)}% (mínimo: ${MINIMUM}%).`);
  if (missing.length) console.log(`Sem teste:\n  ${missing.join('\n  ')}`);
  process.exitCode = covered < MINIMUM ? 1 : 0;
} catch (error) {
  console.error(`Não foi possível conferir a cobertura: ${error.message}`);
  process.exitCode = 2;
}
