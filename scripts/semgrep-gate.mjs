#!/usr/bin/env node
// O semgrep pode terminar com sucesso mesmo com achados; quem decide é este script.
// Uso: node scripts/semgrep-gate.mjs <relatorio.json>
// Saída: 0 sem falha grave, 1 com falha grave, 2 relatório incompleto.
// Adaptado de scripts/quality-gate.mjs, da skill constraint-driven-development.
import { readFileSync } from 'node:fs';

const BLOCKING = ['ERROR', 'HIGH', 'CRITICAL'];
const KNOWN = ['INFO', 'WARNING', 'LOW', 'MEDIUM', ...BLOCKING];

try {
  const { results, errors, paths } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  if (errors.length) throw new Error(`${errors.length} erro(s) na análise`);
  if (!paths.scanned.length) throw new Error('nenhum arquivo analisado');
  for (const { check_id, path, start, extra } of results) {
    if (!KNOWN.includes(extra.severity)) throw new Error(`gravidade desconhecida: ${extra.severity}`);
    console.log(`[${extra.severity}] ${path}:${start.line} ${check_id}`);
  }
  const blocking = results.filter(({ extra }) => BLOCKING.includes(extra.severity)).length;
  console.log(`Semgrep: ${paths.scanned.length} arquivos, ${results.length} achado(s), ${blocking} grave(s).`);
  process.exitCode = blocking ? 1 : 0;
} catch (error) {
  console.error(`Relatório do Semgrep inutilizável: ${error.message}`);
  process.exitCode = 2;
}
