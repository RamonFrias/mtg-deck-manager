'use strict';
// Apoio aos hooks H6 e H7 · PostToolUse (Write|Edit|MultiEdit)
// Anota o que o Claude alterou nesta sessão, para os checks do Stop rodarem só o necessário:
// - "pending-build": código e configuração de build do .NET (build-check);
// - "pending-domain": Domain e seus testes (domain-tests).

const L = require('./lib');

const BUILD = /^((src|tests)\/.+\.(cs|csproj|json)|MtgDecks\.slnx|Directory\.(Build|Packages)\.props|global\.json)$/;
const DOMAIN = /^(src\/MtgDecks\.Domain|tests\/MtgDecks\.Domain\.Tests)\/.+\.cs$/;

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
  if (BUILD.test(rel)) add(evt, 'pending-build', rel);
  if (DOMAIN.test(rel)) add(evt, 'pending-domain', rel);
});
