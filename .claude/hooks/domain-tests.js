'use strict';
// H7 · Stop (chamado pelo stop-checks.js)
// Se o Claude mexeu no Domain ou nos testes dele, roda os testes do Domain: são as regras de
// negócio (limites por formato, 4 cópias, cores) e rodam em segundos, sem banco.

const path = require('path');
const fs = require('fs');
const L = require('./lib');

const PROJECT = 'backend/tests/MtgDecks.Domain.Tests/MtgDecks.Domain.Tests.csproj';

function summarize(output) {
  const all = output.split(/\r?\n/).filter((l) => l.trim());
  const relevant = all.filter((l) => /\berror\b|\bfailed\b|Assert|Expected|Actual|falh/i.test(l));
  return [...new Set((relevant.length ? relevant : all).slice(-60))].join('\n');
}

/** @returns {{ ran: boolean, failures: string[], passed: string[], notes: string[] }} */
function check(evt) {
  const root = L.projectRoot(evt);
  const changed = L.readState(evt, 'pending-domain', []);
  const result = { ran: false, failures: [], passed: [], notes: [] };
  if (!changed.length) return result;
  if (!fs.existsSync(path.join(root, PROJECT))) {
    L.clearState(evt, 'pending-domain');
    return result;
  }
  result.ran = true;

  // Microsoft.Testing.Platform (global.json): usa --project e não aceita --nologo.
  const r = L.run('dotnet', ['test', '--project', PROJECT, '--no-progress'], { cwd: root, timeout: 240000 });
  if (r.error && r.error.code === 'ENOENT') { result.notes.push('dotnet não encontrado no PATH: testes do Domain não rodaram'); return result; }
  if (r.error && r.error.code === 'ETIMEDOUT') { result.notes.push('testes do Domain passaram do tempo limite'); return result; }
  if (r.ok) {
    result.passed.push('testes do Domain');
    L.clearState(evt, 'pending-domain');
  } else {
    result.failures.push(`### dotnet test ${PROJECT}\n${summarize(r.out) || 'sem saída'}`);
  }
  return result;
}

module.exports = { check };
