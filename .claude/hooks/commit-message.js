'use strict';
// H8 · PreToolUse (Bash|PowerShell)
// Exige Conventional Commits na primeira linha da mensagem: tipo(escopo opcional): descrição.
// Ex.: "feat(decks): limita o sideboard a 15 cartas". Commit sem -m (editor, --no-edit) passa.

const L = require('./lib');

const TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'];
const PATTERN = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9-]+\\))?!?: \\S.*$`);
const MAX_LENGTH = 100;
// -m, --message e flags curtas combinadas que terminam em m (-am, -qm, -sm...).
const FLAG = String.raw`(?:^|\s)(?:--message|-[a-zA-Z]*m)(?:=|\s+)`;
const MESSAGE_PATTERNS = [
  new RegExp(`${FLAG}"\\$\\(cat\\s+<<-?\\s*'?(\\w+)'?\\s*\\r?\\n([^\\r\\n]*)`), // heredoc do bash (2 grupos)
  new RegExp(`${FLAG}@['"]\\s*\\r?\\n([^\\r\\n]*)`), // here-string do PowerShell
  new RegExp(`${FLAG}"((?:[^"\\\\]|\\\\.)*)"`),
  new RegExp(`${FLAG}'([^']*)'`),
  new RegExp(`${FLAG}(\\S+)`),
];

// Primeira linha da mensagem de cada `git commit -m` da linha de comando (null se não houver -m).
function firstLines(command) {
  const out = [];
  const re = /\bgit\b[^\n;&|]*?\bcommit\b/g;
  let m;
  while ((m = re.exec(command))) {
    const rest = command.slice(m.index + m[0].length);
    const stop = rest.search(/&&|\|\||;(?![^"']*["'])/);
    const tail = stop >= 0 ? rest.slice(0, stop) : rest;
    let msg = null;
    for (const re of MESSAGE_PATTERNS) {
      msg = tail.match(re);
      if (msg) break;
    }
    if (!msg) continue;
    const text = msg.length === 3 ? msg[2] : msg[1];
    out.push(String(text).split(/\r?\n/)[0].trim());
  }
  return out;
}

L.main((evt) => {
  const command = (evt.tool_input || {}).command;
  if (!command || !/\bcommit\b/.test(command)) return;
  for (const line of firstLines(String(command))) {
    if (/^(Merge|Revert) /.test(line)) continue;
    if (!PATTERN.test(line)) {
      return L.deny(
        `[commit-message] "${line}" não segue Conventional Commits. Use tipo(escopo): descrição, ` +
        `com tipo entre ${TYPES.join(', ')}. Ex.: feat(decks): adiciona formato Pauper`
      );
    }
    if (line.length > MAX_LENGTH) {
      return L.deny(`[commit-message] A primeira linha tem ${line.length} caracteres (máximo ${MAX_LENGTH}). Resuma e detalhe no corpo.`);
    }
  }
}, { guard: true });
