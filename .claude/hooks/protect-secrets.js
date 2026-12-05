'use strict';
// H1 · PreToolUse (Write|Edit|MultiEdit|NotebookEdit e Bash|PowerShell)
// O repositório é público: nenhum segredo pode ser gravado nem commitado.
// - Na edição de arquivos: bloqueia senha em connection string, segredo em JSON, chave privada e tokens
//   conhecidos; bloqueia .env real, .git/, bin/, obj/, node_modules/ e dist/.
// - No `git commit`: varre tudo o que pode entrar no commit (staged, alterações e arquivos novos).
// - Também limita onde o agent qa pode escrever (só testes).

const fs = require('fs');
const path = require('path');
const L = require('./lib');

// Em arquivo de configuração as regras valem no texto todo; em código, só dentro de literais de string,
// para não confundir a atribuição de uma propriedade chamada Password com uma senha de verdade.
const CONNECTION_RULES = [
  [/\b(?:password|pwd)\s*=\s*([^;"'\r\n]+)/gi, 'uma senha em connection string'],
];
const JSON_RULE = [
  /"[\w.:-]*(?:secret|password|passwd|apikey|api_key|accesskey|signingkey|jwtkey|privatekey|token)"\s*:\s*"([^"]*)"/gi,
  'um segredo em JSON',
];
const TOKEN_RULES = [
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b/, 'um token do GitHub'],
  [/\bgithub_pat_[A-Za-z0-9_]{40,}\b/, 'um token do GitHub'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'uma chave de acesso da AWS'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'uma chave privada'],
];
const CONFIG_FILE = /(\.(json|config|ya?ml|env|props|targets|xml|ini)$)|(^|\/)\.env(\.|$)/i;

function isPlaceholder(value) {
  const v = String(value).trim().replace(/^["']|["']$/g, '');
  if (!v) return true;
  return /^(<.*>|\$\{.*\}|\{.*\}|\{\{.*\}\}|__.*__|%.*%|\$\(.*\)|\$[A-Z_]+|changeme|change-me|your[-_].*|x{3,}|\*+)$/i.test(v);
}

function stringLiterals(code) {
  const out = [];
  const re = /@?\$?"((?:[^"\\]|\\.|"")*)"|'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g;
  let m;
  while ((m = re.exec(code))) out.push(m[1] ?? m[2] ?? m[3] ?? '');
  return out;
}

function firstHit(text, rules) {
  for (const [re, label] of rules) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      if (!isPlaceholder(m[1])) return label;
    }
  }
  return null;
}

function findSecret(text, rel) {
  if (!text) return null;
  for (const [re, label] of TOKEN_RULES) if (re.test(text)) return label;
  const haystacks = CONFIG_FILE.test(rel) ? [text] : stringLiterals(text);
  for (const h of haystacks) {
    const hit = firstHit(h, CONNECTION_RULES);
    if (hit) return hit;
  }
  return /\.json$/i.test(rel) ? firstHit(text, [JSON_RULE]) : null;
}

const isRealEnv = (base) => (base === '.env' || base.startsWith('.env.')) && !/\.(example|sample|template)$/.test(base);

const ADVICE =
  'Segredo não entra no repositório (ele é público): use dotnet user-secrets, variável de ambiente ou o .env ' +
  '(que fica fora do Git). Valores de exemplo como <senha>, ${VAR} e changeme são aceitos.';

// Escopo de escrita dos agents do projeto (.claude/agents). Quem não está aqui não tem restrição extra.
const AGENT_SCOPES = {
  qa: {
    allowed: (rel) =>
      rel.startsWith('backend/tests/') ||
      rel.startsWith('frontend/src/test/') ||
      /^frontend\/src\/.+\.test\.tsx?$/.test(rel),
    why: 'o agent qa só escreve testes (backend/tests/, frontend/src/**/*.test.ts(x) e frontend/src/test/). Reporte o bug no código de produção em vez de corrigi-lo.',
  },
};

function checkFile(evt) {
  const rel = L.relPath(evt, L.filePath(evt));

  const scope = AGENT_SCOPES[evt.agent_type];
  if (scope && (!rel || !scope.allowed(rel))) {
    return L.deny(`[protect-secrets] ${rel || L.filePath(evt) || '(sem caminho)'}: ${scope.why}`);
  }
  if (!rel) return; // fora do projeto: não é responsabilidade deste hook

  const parts = rel.toLowerCase().split('/');
  const base = parts[parts.length - 1];

  if (parts.includes('.git')) {
    return L.deny(`[protect-secrets] ${rel} fica dentro de .git/. Não edite esses arquivos à mão; use comandos git.`);
  }
  const generated = ['bin', 'obj', 'node_modules', 'dist'].find((d) => parts.includes(d));
  if (generated) {
    return L.deny(`[protect-secrets] ${rel} fica em ${generated}/, que é gerado (build ou npm install). Altere o código-fonte.`);
  }
  if (isRealEnv(base)) {
    return L.deny(`[protect-secrets] ${rel} guarda segredos e não vai para o Git. Edite o .env.example com valores de exemplo e peça ao usuário para preencher o .env real.`);
  }
  const secret = findSecret(L.newContent(evt), rel);
  if (secret) {
    return L.deny(`[protect-secrets] Encontrei ${secret} no que seria gravado em ${rel}. ${ADVICE}`);
  }
}

// Linhas adicionadas por arquivo num diff unificado (git diff -U0).
function addedLinesByFile(diff) {
  const files = new Map();
  let current = null;
  for (const line of diff.split(/\r?\n/)) {
    const header = line.match(/^\+\+\+ b\/(.+)$/);
    if (header) { current = header[1]; files.set(current, []); continue; }
    if (current && line.startsWith('+') && !line.startsWith('+++')) files.get(current).push(line.slice(1));
  }
  return files;
}

function git(dir, args) {
  const r = L.run('git', ['-C', dir, ...args], { timeout: 15000 });
  if (r.error || !r.ok) {
    throw new Error(`git ${args.join(' ')} falhou (${r.error ? r.error.code || r.error.message : r.out.trim().slice(0, 200)})`);
  }
  return r.out;
}

function checkCommit(dir) {
  const candidates = new Map();
  for (const diffArgs of [['diff', '--cached', '-U0', '--no-color', '--no-ext-diff'], ['diff', '-U0', '--no-color', '--no-ext-diff']]) {
    for (const [file, lines] of addedLinesByFile(git(dir, diffArgs))) {
      candidates.set(file, `${candidates.get(file) || ''}\n${lines.join('\n')}`);
    }
  }
  for (const file of git(dir, ['ls-files', '--others', '--exclude-standard']).split(/\r?\n/).filter(Boolean)) {
    try {
      const abs = path.join(dir, file);
      if (fs.statSync(abs).size <= 512 * 1024) candidates.set(file, fs.readFileSync(abs, 'utf8'));
    } catch { /* arquivo sumiu entre o ls-files e a leitura */ }
  }
  for (const file of git(dir, ['diff', '--cached', '--name-only']).split(/\r?\n/).filter(Boolean)) {
    if (isRealEnv(file.split('/').pop().toLowerCase())) {
      return `o arquivo ${file} está no stage e guarda segredos. Tire-o com git restore --staged ${file}.`;
    }
  }
  for (const [file, text] of candidates) {
    const secret = findSecret(text, file);
    if (secret) return `encontrei ${secret} em ${file}, que pode entrar neste commit. ${ADVICE}`;
  }
  return null;
}

function checkCommand(evt) {
  const command = (evt.tool_input || {}).command;
  if (!command) return;
  let dir = path.resolve(evt.cwd || L.projectRoot(evt));

  for (const segment of L.segments(command)) {
    const tokens = L.tokenize(segment);
    const head = (tokens[0] || '').toLowerCase();
    if (['cd', 'set-location', 'sl', 'pushd'].includes(head)) {
      if (tokens[1]) dir = path.resolve(dir, tokens[1]);
      continue;
    }
    if (!L.isGit(tokens)) continue;
    const { sub, args, dir: gitDir } = L.gitCommand(tokens, dir);
    if (sub === 'add') {
      const env = args.find((a) => !a.startsWith('-') && isRealEnv(a.split(/[\\/]/).pop().toLowerCase()));
      if (env) return L.deny(`[protect-secrets] Bloqueado: \`${segment}\`. ${env} guarda segredos e não vai para o Git.`);
    }
    if (sub === 'commit') {
      const reason = checkCommit(gitDir);
      if (reason) return L.deny(`[protect-secrets] Commit bloqueado: ${reason}`);
    }
  }
}

L.main((evt) => {
  if (/^(Bash|PowerShell)$/.test(evt.tool_name || '') || (evt.tool_input && typeof evt.tool_input.command === 'string')) {
    return checkCommand(evt);
  }
  return checkFile(evt);
}, { guard: true });
