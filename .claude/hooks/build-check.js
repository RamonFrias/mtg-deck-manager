'use strict';
// H6 · Stop (chamado pelo stop-checks.js)
// Ao fim do turno, se o Claude alterou código ou configuração de build, compila a solution.
// Devolve as falhas para o stop-checks decidir.

const L = require('./lib');

const STEP_TIMEOUT_MS = 240000;
const STEP = 'dotnet build MtgDecks.slnx';

function summarize(output) {
  const all = output.split(/\r?\n/).filter((l) => l.trim());
  const relevant = all.filter((l) => /\berror\b|\bfailed\b|falh|erro/i.test(l));
  return [...new Set((relevant.length ? relevant : all).slice(-60))].join('\n');
}

/** @returns {{ ran: boolean, failures: string[], passed: string[], notes: string[] }} */
function check(evt) {
  const changed = L.readState(evt, 'pending-build', []);
  const result = { ran: false, failures: [], passed: [], notes: [] };
  if (!changed.length) return result;
  result.ran = true;

  const r = L.run('dotnet', ['build', 'MtgDecks.slnx', '--nologo', '-v', 'q', '-clp:ErrorsOnly'], {
    cwd: L.projectRoot(evt),
    timeout: STEP_TIMEOUT_MS,
  });
  // Etapa que não rodou (dotnet ausente, timeout) não limpa o estado: é refeita no próximo Stop.
  if (r.error && r.error.code === 'ENOENT') result.notes.push(`dotnet não encontrado no PATH: ${STEP} não rodou`);
  else if (r.error && r.error.code === 'ETIMEDOUT') result.notes.push(`${STEP} passou do tempo limite`);
  else if (r.ok) {
    result.passed.push(STEP);
    L.clearState(evt, 'pending-build');
  } else {
    result.failures.push(`### ${STEP}\n${summarize(r.out) || 'sem saída'}`);
  }
  return result;
}

module.exports = { check };
