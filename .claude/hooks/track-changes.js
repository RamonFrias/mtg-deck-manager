'use strict';
// Apoio aos hooks H6 e H7 · PostToolUse (Write|Edit|MultiEdit)
// Anota o que o Claude alterou nesta sessão, para os checks do Stop rodarem só o necessário:
// - "pending-build": código do backend ou do frontend (build-check);
// - "pending-domain": Domain e seus testes (domain-tests).

const L = require('./lib');

const BACKEND = /^backend\/.+\.(cs|csproj|props|targets|json|slnx)$/;
const FRONTEND = /^frontend\/(src\/.+|[^/]+\.(json|ts|mjs|cjs))$/;
const DOMAIN = /^backend\/(src\/MtgDecks\.Domain|tests\/MtgDecks\.Domain\.Tests)\//;

function add(evt, name, rel) {
  const list = L.readState(evt, name, []);
  if (!list.includes(rel)) {
    list.push(rel);
    L.writeState(evt, name, list);
  }
}

L.main((evt) => {
  const rel = L.relPath(evt, L.filePath(evt));
  if (!rel || rel.split('/').some((p) => L.SKIP_DIRS.has(p))) return;
  if (BACKEND.test(rel) || FRONTEND.test(rel)) add(evt, 'pending-build', rel);
  if (DOMAIN.test(rel) && rel.endsWith('.cs')) add(evt, 'pending-domain', rel);
});
