'use strict';
// H6 · Stop (chamado pelo stop-checks.js)
// Ao fim do turno, compila o que o Claude alterou: `dotnet build` da solution se mexeu no backend;
// `tsc -b` e oxlint se mexeu no frontend. Devolve as falhas para o stop-checks decidir.

const fs = require('fs');
const path = require('path');
const L = require('./lib');

const STEP_TIMEOUT_MS = 240000;

function summarize(output) {
  const all = output.split(/\r?\n/).filter((l) => l.trim());
  const relevant = all.filter((l) => /\berror\b|\bfailed\b|falh|erro|×|✗/i.test(l));
  return [...new Set((relevant.length ? relevant : all).slice(-60))].join('\n');
}

function steps(root, changed) {
  const out = [];
  if (changed.some((r) => r.startsWith('backend/'))) {
    out.push({ name: 'dotnet build backend/MtgDecks.slnx', cmd: 'dotnet', args: ['build', 'backend/MtgDecks.slnx', '--nologo', '-v', 'q', '-clp:ErrorsOnly'], cwd: root });
  }
  if (changed.some((r) => r.startsWith('frontend/'))) {
    const front = path.join(root, 'frontend');
    const tsc = path.join(front, 'node_modules', 'typescript', 'bin', 'tsc');
    const oxlint = path.join(front, 'node_modules', 'oxlint', 'bin', 'oxlint');
    if (!fs.existsSync(tsc)) {
      out.push({ name: 'frontend', missing: 'dependências do frontend não instaladas (rode npm install em frontend/)' });
    } else {
      out.push({ name: 'tsc -b (frontend)', cmd: process.execPath, args: [tsc, '-b'], cwd: front });
      if (fs.existsSync(oxlint)) out.push({ name: 'oxlint (frontend)', cmd: process.execPath, args: [oxlint], cwd: front });
    }
  }
  return out;
}

/** @returns {{ ran: boolean, failures: string[], passed: string[], notes: string[] }} */
function check(evt) {
  const root = L.projectRoot(evt);
  const changed = L.readState(evt, 'pending-build', []);
  const result = { ran: false, failures: [], passed: [], notes: [] };
  if (!changed.length) return result;
  result.ran = true;

  const planned = steps(root, changed);
  for (const step of planned) {
    if (step.missing) { result.notes.push(step.missing); continue; }
    const r = L.run(step.cmd, step.args, { cwd: step.cwd, timeout: STEP_TIMEOUT_MS });
    if (r.error && r.error.code === 'ENOENT') { result.notes.push(`${step.cmd} não encontrado no PATH: ${step.name} não rodou`); continue; }
    if (r.error && r.error.code === 'ETIMEDOUT') { result.notes.push(`${step.name} passou do tempo limite`); continue; }
    if (r.ok) result.passed.push(step.name);
    else result.failures.push(`### ${step.name}\n${summarize(r.out) || 'sem saída'}`);
  }
  // Só esquece as alterações se todas as etapas rodaram e passaram; etapa que não rodou (timeout,
  // ferramenta ausente) é refeita no próximo Stop.
  if (result.passed.length === planned.length) L.clearState(evt, 'pending-build');
  return result;
}

module.exports = { check };
