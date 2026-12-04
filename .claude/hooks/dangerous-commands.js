'use strict';
// H3 · PreToolUse (Bash|PowerShell)
// Bloqueia comandos que apagam trabalho ou dados sem volta:
// - git: reset --hard, clean -f, checkout/restore de tudo, stash clear;
// - remoção recursiva de pastas raiz do projeto;
// - banco: DROP DATABASE/SCHEMA/TABLE, TRUNCATE, `dotnet ef database drop` e `database update 0`;
// - Docker: system prune, remoção de volumes, compose down -v.
// Também limita os comandos que o agent qa pode rodar.

const L = require('./lib');

const isShortFlagWith = (arg, letter) => /^-[a-zA-Z]+$/.test(arg) && arg.includes(letter);

function checkGit(tokens) {
  const { sub, args } = L.gitCommand(tokens, '.');
  const has = (...flags) => args.some((a) => flags.includes(a));
  const all = (a) => a === '.' || a === '*' || a === ':/';
  if (sub === 'reset' && has('--hard')) return 'git reset --hard descarta alterações sem volta. Use git stash ou peça ao usuário.';
  if (sub === 'clean' && (has('--force') || args.some((a) => isShortFlagWith(a, 'f')))) return 'git clean -f apaga arquivos não versionados sem volta.';
  if (sub === 'checkout' && !args.some((a) => ['-b', '-B', '-c'].includes(a)) && args.some(all)) return 'esse comando descarta todas as alterações locais sem volta.';
  if (sub === 'restore' && !has('--staged', '-S') && args.some(all)) return 'esse comando descarta todas as alterações locais sem volta.';
  if (sub === 'stash' && (args[0] === 'clear' || args[0] === 'drop')) return `git stash ${args[0]} apaga stashes sem volta.`;
  return null;
}

const ROOT_TARGETS = new Set(['.', '..', '/', '*', '~', 'backend', 'frontend', 'docs', 'src', 'tests', '.git', '.claude', '.github']);

function checkRecursiveDelete(tokens) {
  const cmd = tokens[0].toLowerCase();
  const recursiveRm = cmd === 'rm' && tokens.some((t) => /^-[a-zA-Z]*r/i.test(t) || t === '--recursive');
  const recursiveWin = ['remove-item', 'ri', 'rmdir', 'rd', 'del', 'erase'].includes(cmd) &&
    tokens.some((t) => /^-r(ecurse)?$/i.test(t) || /^\/s$/i.test(t));
  if (!recursiveRm && !recursiveWin) return null;
  const targets = tokens.slice(1).filter((t) => !t.startsWith('-') && !/^\/[a-z]$/i.test(t));
  const hit = targets.find((t) => {
    const clean = L.toPosix(t).replace(/^\.\//, '').replace(/\/+$/, '').replace(/^(backend|frontend)\/(src|tests)$/, '$1');
    return ROOT_TARGETS.has(clean || t);
  });
  return hit ? `remoção recursiva de "${hit}", uma pasta raiz do projeto.` : null;
}

function checkDocker(tokens) {
  const words = tokens.slice(1).filter((t) => !t.startsWith('-'));
  const flags = tokens.slice(1).filter((t) => t.startsWith('-'));
  if (words[0] === 'system' && words[1] === 'prune') return 'docker system prune apaga imagens, containers e (com --volumes) os dados do MySQL.';
  if (words[0] === 'volume' && ['rm', 'remove', 'prune'].includes(words[1])) return 'remover volumes apaga os dados do MySQL do docker-compose.';
  if (words[0] === 'compose' && words.includes('down') && flags.some((f) => f === '-v' || f === '--volumes')) return 'docker compose down -v apaga o volume com os dados do MySQL.';
  return null;
}

// dotnet ef ... | dotnet tool run dotnet-ef ... | dotnet-ef ...
function checkEf(tokens) {
  const lower = tokens.map((t) => t.toLowerCase());
  let i = lower.findIndex((t, idx) => (t === 'ef' && /^dotnet(\.exe)?$/.test(lower[idx - 1] || '')) || t === 'dotnet-ef');
  if (i < 0) return null;
  const words = lower.slice(i + 1).filter((t) => !t.startsWith('-'));
  if (words[0] === 'database' && words[1] === 'drop') return 'dotnet ef database drop apaga o banco inteiro.';
  if (words[0] === 'database' && words[1] === 'update' && words[2] === '0') return 'dotnet ef database update 0 desfaz todas as migrations e apaga as tabelas.';
  return null;
}

const SQL_DESTRUCTIVE = /\b(drop\s+(database|schema|table)|truncate\s+(table\s+)?[`"\w])/i;
const SQL_CLIENTS = /^(mysql|mysqlsh|mariadb|sqlcmd|psql)(\.exe)?$/i;

// O agent qa (único do projeto com Bash) só roda comandos de leitura e de build/teste.
const GIT_READ = /^git\s+(log|diff|show|status|ls-files|blame|rev-parse|branch\s+--show-current)\b/;
const AGENT_COMMANDS = {
  qa: [
    GIT_READ,
    /^dotnet\s+(build|test|restore)\b/,
    /^npm\s+(test|run\s+(test|lint|typecheck|build))\b/,
    /^npx\s+vitest\b/,
    /^cd\s+\S+$/,
  ],
};

function checkAgentCommand(agent, command) {
  const allowed = AGENT_COMMANDS[agent];
  if (!allowed) return null;
  const text = String(command);
  const withoutStderr = text.replace(/\d?>&\d|2>\s*(\$null|\/dev\/null|nul)/gi, '');
  if (/[<>`]|\$\(/.test(withoutStderr)) return `o agent ${agent} não pode usar redirecionamento (>, <) nem substituição de comando.`;
  for (const segment of L.segments(text)) {
    if (!allowed.some((re) => re.test(segment))) {
      return `o agent ${agent} só pode rodar leitura do git, dotnet build/test e os testes do front. Recusado: \`${segment}\`.`;
    }
  }
  return null;
}

L.main((evt) => {
  const command = (evt.tool_input || {}).command;
  if (!command) return;

  const agentReason = checkAgentCommand(evt.agent_type, command);
  if (agentReason) return L.deny(`[dangerous-commands] ${agentReason}`);

  // Só vale quando há um cliente de banco na linha; assim "drop table" numa mensagem de commit ou num grep passa.
  // O texto inteiro é testado porque o SQL entre aspas pode ter ";" e seria quebrado pelos segmentos.
  const sqlClient = L.segments(command).some((s) => L.tokenize(s).some((t) => SQL_CLIENTS.test(t)));
  if (sqlClient && SQL_DESTRUCTIVE.test(command)) {
    return L.deny('[dangerous-commands] Bloqueado: o comando apaga tabelas ou o banco (DROP/TRUNCATE). Se for mesmo necessário, peça ao usuário para rodar.');
  }
  for (const segment of L.segments(command)) {
    const tokens = L.tokenize(segment);
    if (!tokens.length) continue;
    const head = tokens[0].toLowerCase();
    let reason = null;
    if (L.isGit(tokens)) reason = checkGit(tokens);
    else if (head === 'docker' || head === 'docker.exe') reason = checkDocker(tokens);
    else reason = checkEf(tokens) || checkRecursiveDelete(tokens);
    if (reason) return L.deny(`[dangerous-commands] Bloqueado: \`${segment}\`. Motivo: ${reason}`);
  }
}, { guard: true });
