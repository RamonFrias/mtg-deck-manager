'use strict';
// H4 · PreToolUse (Write|Edit|MultiEdit)
// Migration que já está na main foi (ou será) aplicada em algum banco: alterá-la deixa os bancos
// fora de sincronia. A regra é criar uma migration nova. O ModelSnapshot é gerado pelo dotnet ef
// e nunca é editado à mão. Migrations ainda não mescladas (da branch atual) podem ser editadas.

const L = require('./lib');

const MIGRATION = /^backend\/src\/[^/]+\/(?:.+\/)?Migrations\/[^/]+\.cs$/;

function existsOnMain(root, rel) {
  for (const ref of ['main', 'origin/main']) {
    const hasRef = L.run('git', ['-C', root, 'rev-parse', '--verify', '-q', ref], { timeout: 5000 });
    if (hasRef.error) throw new Error(`git indisponível (${hasRef.error.code || hasRef.error.message})`);
    if (!hasRef.ok) continue;
    const file = L.run('git', ['-C', root, 'cat-file', '-e', `${ref}:${rel}`], { timeout: 5000 });
    if (file.ok) return ref;
  }
  return null;
}

L.main((evt) => {
  const rel = L.relPath(evt, L.filePath(evt));
  if (!rel || !MIGRATION.test(rel)) return;

  if (/ModelSnapshot\.cs$/.test(rel)) {
    return L.deny(`[protect-migrations] ${rel} é gerado pelo dotnet ef. Não edite à mão: use "migrations add" (ou "migrations remove" para a última migration ainda não mesclada).`);
  }
  const ref = existsOnMain(L.projectRoot(evt), rel);
  if (ref) {
    return L.deny(`[protect-migrations] ${rel} já está na ${ref} e pode ter sido aplicada em algum banco. Não altere: crie uma migration nova com a correção (skill nova-migration).`);
  }
}, { guard: true });
