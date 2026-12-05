'use strict';
// H5 · PostToolUse (Write|Edit|MultiEdit)
// Formata só o .cs alterado com `dotnet format whitespace` (modo pasta, sem precisar de build),
// seguindo o .editorconfig. Problema na formatação vira aviso (systemMessage); nunca bloqueia.

const L = require('./lib');

function warn(text) { L.emit({ systemMessage: `[format-on-edit] ${text}` }); }

L.main((evt) => {
  const rel = L.relPath(evt, L.filePath(evt));
  if (!rel || !rel.endsWith('.cs') || !/^(src|tests)\//.test(rel) || rel.split('/').some((p) => L.SKIP_DIRS.has(p))) return;

  const r = L.run('dotnet', ['format', 'whitespace', '.', '--folder', '--include', rel, '--verbosity', 'quiet'], {
    cwd: L.projectRoot(evt),
    timeout: 35000,
  });
  if (r.error && r.error.code === 'ENOENT') return warn(`dotnet não encontrado no PATH: ${rel} não foi formatado.`);
  if (!r.ok) warn(`dotnet format falhou em ${rel}: ${r.error ? r.error.code || r.error.message : r.out.trim().slice(0, 300)}`);
});
