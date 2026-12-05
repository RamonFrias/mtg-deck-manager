'use strict';
// Funções comuns dos hooks do mtg-deck-manager.
// Nenhuma falha é silenciosa:
//   - violação de regra (deny)            → exit 2 + motivo no stderr: a ação é bloqueada.
//   - erro interno num hook de guarda     → exit 2 (fail-closed): na dúvida, bloqueia.
//   - erro interno num hook de aviso      → exit 1 + mensagem no stderr: aparece como erro, não bloqueia.
// Hooks de guarda chamam main(fn, { guard: true }).

const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');

const SKIP_DIRS = new Set(['bin', 'obj', '.git', '.vs', '.idea', 'node_modules', 'dist', 'TestResults']);

function readInput() {
  return new Promise((resolve, reject) => {
    let raw = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => { raw += c; });
    process.stdin.on('end', () => {
      try {
        const evt = JSON.parse(raw);
        if (!evt || typeof evt !== 'object') throw new Error('o JSON de entrada não é um objeto');
        resolve(evt);
      } catch (e) {
        reject(new Error(`entrada do hook inválida (${e.message})`));
      }
    });
    process.stdin.on('error', reject);
  });
}

const scriptName = () => path.basename(process.argv[1] || 'hook');

function main(fn, { guard = false } = {}) {
  readInput()
    .then((evt) => fn(evt))
    .catch((e) => {
      const effect = guard
        ? 'Ação bloqueada por segurança: o hook de guarda não conseguiu verificar a regra.'
        : 'A ação seguiu, mas o hook não rodou.';
      process.stderr.write(`[${scriptName()}] falha interna: ${e && e.message ? e.message : e}. ${effect}\n`);
      if (process.env.MTG_HOOKS_DEBUG && e && e.stack) process.stderr.write(`${e.stack}\n`);
      process.exitCode = guard ? 2 : 1;
    });
}

const toPosix = (p) => String(p || '').replace(/\\/g, '/');

function projectRoot(evt) {
  return path.resolve(process.env.CLAUDE_PROJECT_DIR || (evt && evt.cwd) || process.cwd());
}

// Caminho relativo à raiz do projeto, com "/". null quando o arquivo está fora do projeto.
function relPath(evt, file) {
  if (!file) return null;
  const root = projectRoot(evt);
  const rel = path.relative(root, path.resolve(root, file));
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return toPosix(rel);
}

function filePath(evt) {
  const i = (evt && evt.tool_input) || {};
  return i.file_path || i.notebook_path || null;
}

// Texto que a ferramenta vai gravar (Write: arquivo inteiro; Edit/MultiEdit: só os trechos novos).
function newContent(evt) {
  const i = (evt && evt.tool_input) || {};
  if (typeof i.content === 'string') return i.content;
  if (typeof i.new_string === 'string') return i.new_string;
  if (Array.isArray(i.edits)) return i.edits.map((e) => e.new_string || '').join('\n');
  if (typeof i.new_source === 'string') return i.new_source;
  return '';
}

function emit(obj) { process.stdout.write(JSON.stringify(obj)); }

// Bloqueio por exit 2 + stderr: a forma mais garantida de barrar a ferramenta (o motivo volta para o Claude).
function deny(reason) {
  process.stderr.write(`${reason}\n`);
  process.exitCode = 2;
}

function addContext(eventName, text) {
  emit({ hookSpecificOutput: { hookEventName: eventName, additionalContext: text } });
}

// Estado por sessão, guardado na pasta temporária do sistema (nada vai para o repositório).
function stateFile(evt, name) {
  const dir = path.join(os.tmpdir(), 'mtg-deck-manager-hooks');
  fs.mkdirSync(dir, { recursive: true });
  const sid = String((evt && evt.session_id) || 'sem-sessao').replace(/[^\w-]/g, '_');
  return path.join(dir, `${sid}.${name}.json`);
}
function readState(evt, name, fallback) {
  try { return JSON.parse(fs.readFileSync(stateFile(evt, name), 'utf8')); } catch { return fallback; }
}
function writeState(evt, name, value) {
  fs.writeFileSync(stateFile(evt, name), JSON.stringify(value));
}
function clearState(evt, name) {
  try {
    fs.unlinkSync(stateFile(evt, name));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e; // só "já não existe" é esperado
  }
}

function run(cmd, args = [], opts = {}) {
  const r = cp.spawnSync(cmd, args, {
    encoding: 'utf8', windowsHide: true, timeout: opts.timeout || 20000, cwd: opts.cwd,
    maxBuffer: 16 * 1024 * 1024, env: opts.env ? { ...process.env, ...opts.env } : undefined,
  });
  return { ok: r.status === 0, code: r.status, out: `${r.stdout || ''}${r.stderr || ''}`, error: r.error };
}

// Divide uma linha de comando em segmentos (&&, ||, ;, |, quebra de linha) e cada segmento em palavras.
function segments(command) {
  return String(command || '').split(/&&|\|\||;|\||\r?\n/).map((s) => s.trim()).filter(Boolean);
}
function tokenize(segment) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(segment))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

// Localiza o subcomando do git pulando opções globais (-C <dir>, -c chave=valor).
function gitCommand(tokens, cwd) {
  let i = 1;
  let dir = cwd;
  while (i < tokens.length && tokens[i].startsWith('-')) {
    if (tokens[i] === '-C') { dir = path.resolve(cwd, tokens[i + 1] || '.'); i += 2; }
    else if (tokens[i] === '-c') i += 2;
    else i += 1;
  }
  return { sub: tokens[i], args: tokens.slice(i + 1), dir };
}

const isGit = (tokens) => /^git(\.exe)?$/i.test(tokens[0] || '');

module.exports = {
  SKIP_DIRS, main, toPosix, projectRoot, relPath, filePath, newContent,
  emit, deny, addContext, readState, writeState, clearState, run,
  segments, tokenize, gitCommand, isGit,
};
