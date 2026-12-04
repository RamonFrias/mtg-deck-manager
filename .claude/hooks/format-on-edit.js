'use strict';
// H5 · PostToolUse (Write|Edit|MultiEdit)
// Formata só o arquivo alterado:
// - .cs do backend → dotnet format whitespace (modo pasta, sem precisar de build), seguindo o .editorconfig;
// - arquivos do frontend → Prettier e, para .ts/.tsx, oxlint --fix.
// Problema na formatação vira aviso (systemMessage); nunca bloqueia.

const fs = require('fs');
const path = require('path');
const L = require('./lib');

const FRONT_PRETTIER = /\.(tsx?|jsx?|mjs|cjs|css|html|json|md)$/;
const FRONT_LINT = /\.(tsx?|jsx?)$/;

function warn(text) { L.emit({ systemMessage: `[format-on-edit] ${text}` }); }

function formatCs(root, rel) {
  const r = L.run('dotnet', ['format', 'whitespace', '.', '--folder', '--include', rel, '--verbosity', 'quiet'], { cwd: root, timeout: 35000 });
  if (r.error && r.error.code === 'ENOENT') return warn(`dotnet não encontrado no PATH: ${rel} não foi formatado.`);
  if (!r.ok) warn(`dotnet format falhou em ${rel}: ${r.error ? r.error.code || r.error.message : r.out.trim().slice(0, 300)}`);
}

function formatFront(root, rel) {
  const front = path.join(root, 'frontend');
  const file = path.relative(front, path.join(root, rel));
  const prettier = path.join(front, 'node_modules', 'prettier', 'bin', 'prettier.cjs');
  if (!fs.existsSync(prettier)) return warn(`Prettier não instalado: rode npm install em frontend/. ${rel} não foi formatado.`);

  const p = L.run(process.execPath, [prettier, '--write', '--log-level', 'warn', file], { cwd: front, timeout: 30000 });
  if (!p.ok) return warn(`Prettier falhou em ${rel}: ${p.out.trim().slice(0, 300)}`);

  if (!FRONT_LINT.test(rel)) return;
  const oxlint = path.join(front, 'node_modules', 'oxlint', 'bin', 'oxlint');
  if (!fs.existsSync(oxlint)) return;
  const o = L.run(process.execPath, [oxlint, '--fix', file], { cwd: front, timeout: 30000 });
  if (!o.ok) warn(`oxlint encontrou problemas em ${rel}:\n${o.out.trim().slice(0, 800)}`);
}

L.main((evt) => {
  const rel = L.relPath(evt, L.filePath(evt));
  if (!rel || rel.split('/').some((p) => L.SKIP_DIRS.has(p))) return;
  const root = L.projectRoot(evt);
  if (rel.startsWith('backend/') && rel.endsWith('.cs')) return formatCs(root, rel);
  if (rel.startsWith('frontend/') && FRONT_PRETTIER.test(rel) && !rel.endsWith('package-lock.json')) return formatFront(root, rel);
});
