'use strict';
// Testes dos hooks: cada hook roda como processo separado, com o JSON de entrada no stdin,
// dentro de um projeto temporário (CLAUDE_PROJECT_DIR). Rodar: node --test .claude/hooks/tests/hooks.test.js

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const L = require('../lib');

const HOOKS = path.resolve(__dirname, '..');
const GIT_ENV = {
  GIT_AUTHOR_NAME: 'Teste', GIT_AUTHOR_EMAIL: 'teste@example.com',
  GIT_COMMITTER_NAME: 'Teste', GIT_COMMITTER_EMAIL: 'teste@example.com',
};
let counter = 0;

// Valores "secretos" montados em partes: assim este arquivo não dispara o próprio protect-secrets
// quando é gravado ou commitado.
const PASS = ['Pass', 'word'].join('');
const PWD = ['P', 'wd'].join('');
const PRIVATE_KEY = ['-----BEGIN RSA', 'PRIVATE KEY-----'].join(' ');

function tempDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'mtg-hooks-test-')); }
function write(root, rel, content) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
  return abs;
}
function git(root, ...args) {
  const r = cp.spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', env: { ...process.env, ...GIT_ENV } });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout;
}
function gitRepo() {
  const root = tempDir();
  git(root, 'init', '-q', '-b', 'main');
  write(root, 'README.md', '# teste\n');
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'chore: inicio');
  return root;
}
function runHook(name, root, input, env = {}) {
  const session = input.session_id || `test-${process.pid}-${++counter}`;
  const r = cp.spawnSync(process.execPath, [path.join(HOOKS, name)], {
    input: JSON.stringify({ session_id: session, cwd: root, ...input }),
    encoding: 'utf8',
    env: { ...process.env, ...GIT_ENV, CLAUDE_PROJECT_DIR: root, ...env },
    timeout: 120000,
  });
  let json = null;
  try { json = r.stdout ? JSON.parse(r.stdout) : null; } catch { json = { raw: r.stdout }; }
  return { code: r.status, json, stderr: r.stderr, session };
}
function runRaw(name, raw) {
  return cp.spawnSync(process.execPath, [path.join(HOOKS, name)], {
    input: raw, encoding: 'utf8', timeout: 60000, env: { ...process.env, CLAUDE_PROJECT_DIR: os.tmpdir() },
  });
}
// Bloqueio = exit 2 (motivo no stderr). Outro código diferente de 0 quebra o teste com a mensagem.
const verdict = (res) => (res.code === 2 ? 'deny' : res.code === 0 ? 'allow' : `exit ${res.code}: ${res.stderr}`);
const writeTool = (root, rel, content, extra = {}) => ({ tool_name: 'Write', tool_input: { file_path: path.join(root, rel), content }, ...extra });
const editTool = (root, rel, oldS, newS) => ({ tool_name: 'Edit', tool_input: { file_path: path.join(root, rel), old_string: oldS, new_string: newS } });
const bash = (command, extra = {}) => ({ tool_name: 'Bash', tool_input: { command }, ...extra });

const plain = tempDir();
const repo = gitRepo();
test.after(() => {
  for (const d of [plain, repo]) fs.rmSync(d, { recursive: true, force: true });
});

// ---------- falhas nunca silenciosas ----------
const GUARDS = ['protect-secrets.js', 'git-guard.js', 'dangerous-commands.js', 'protect-migrations.js', 'commit-message.js'];
const ADVISORY = ['format-on-edit.js', 'track-changes.js', 'stop-checks.js', 'session-context.js'];

test('hook de guarda com erro interno bloqueia (exit 2) e diz o motivo', () => {
  for (const hook of GUARDS) {
    for (const raw of ['{ isso nao e json', '', 'null']) {
      const r = runRaw(hook, raw);
      assert.equal(r.status, 2, `${hook} com entrada ${JSON.stringify(raw)}`);
      assert.match(r.stderr, /falha interna/, hook);
      assert.match(r.stderr, /bloqueada/, hook);
    }
  }
});

test('hook de aviso com erro interno sai com exit 1 e mensagem, sem bloquear', () => {
  for (const hook of ADVISORY) {
    const r = runRaw(hook, '{ isso nao e json');
    assert.equal(r.status, 1, hook);
    assert.match(r.stderr, /falha interna/, hook);
  }
});

// ---------- H1 protect-secrets ----------
test('protect-secrets bloqueia senha em connection string de arquivo de configuração', () => {
  const r = runHook('protect-secrets.js', plain, writeTool(plain, 'backend/src/MtgDecks.Api/appsettings.json',
    `{ "ConnectionStrings": { "MtgDecks": "Server=localhost;User=root;${PASS}=SenhaForte123" } }`));
  assert.equal(verdict(r), 'deny');
  assert.match(r.stderr, /senha em connection string/);
});

test('protect-secrets aceita placeholders, inclusive com espaço', () => {
  for (const value of ['<sua senha>', '${MYSQL_PASSWORD}', 'changeme', '<senha>']) {
    const r = runHook('protect-secrets.js', plain, writeTool(plain, 'backend/src/MtgDecks.Api/appsettings.json',
      `{ "ConnectionStrings": { "MtgDecks": "Server=localhost;${PASS}=${value}" } }`));
    assert.equal(verdict(r), 'allow', value);
  }
  const readme = runHook('protect-secrets.js', plain, writeTool(plain, 'README.md',
    'dotnet user-secrets set "ConnectionStrings:MtgDecks" "Server=localhost;Password=<sua senha>"'));
  assert.equal(verdict(readme), 'allow');
});

test('protect-secrets olha só literais de string no código', () => {
  const ok = runHook('protect-secrets.js', plain, writeTool(plain, 'backend/src/MtgDecks.Domain/Users/User.cs',
    `public class User { public void Set(string senha) { ${PASS} = senha; } public string ${PASS} { get; set; } = ""; }`));
  assert.equal(verdict(ok), 'allow');
  const bad = runHook('protect-secrets.js', plain, writeTool(plain, 'backend/src/MtgDecks.Api/Program.cs',
    `var cs = "Server=localhost;${PWD}=abc123";`));
  assert.equal(verdict(bad), 'deny');
  const ts = runHook('protect-secrets.js', plain, writeTool(plain, 'frontend/src/lib/db.ts',
    `const cs = 'Server=x;${PASS}=abc123'`));
  assert.equal(verdict(ts), 'deny');
});

test('protect-secrets bloqueia segredo em JSON, token do GitHub e chave privada', () => {
  const json = runHook('protect-secrets.js', plain, writeTool(plain, 'frontend/config.json', '{ "apiKey": "abc123def" }'));
  assert.equal(verdict(json), 'deny');
  const token = runHook('protect-secrets.js', plain, writeTool(plain, 'docs/notas.md', `token: gho_${'a'.repeat(36)}`));
  assert.equal(verdict(token), 'deny');
  const key = runHook('protect-secrets.js', plain, writeTool(plain, 'docs/key.md', PRIVATE_KEY));
  assert.equal(verdict(key), 'deny');
  const edit = runHook('protect-secrets.js', plain, editTool(plain, 'backend/src/MtgDecks.Api/appsettings.json', '"x"', `"${PASS}=Real123"`));
  assert.equal(verdict(edit), 'deny');
});

test('protect-secrets bloqueia .env real, .git e pastas geradas; libera .env.example', () => {
  assert.equal(verdict(runHook('protect-secrets.js', plain, writeTool(plain, '.env', 'A=1'))), 'deny');
  assert.equal(verdict(runHook('protect-secrets.js', plain, writeTool(plain, '.env.local', 'A=1'))), 'deny');
  assert.equal(verdict(runHook('protect-secrets.js', plain, writeTool(plain, '.env.example', 'A=<valor>'))), 'allow');
  for (const rel of ['.git/config', 'backend/src/MtgDecks.Api/bin/x.json', 'frontend/node_modules/x/index.js', 'frontend/dist/index.html']) {
    assert.equal(verdict(runHook('protect-secrets.js', plain, writeTool(plain, rel, 'x'))), 'deny', rel);
  }
  assert.equal(verdict(runHook('protect-secrets.js', plain, writeTool(plain, 'backend/src/MtgDecks.Domain/Deck.cs', 'class Deck {}'))), 'allow');
});

test('protect-secrets limita o agent qa a arquivos de teste', () => {
  const qa = { agent_type: 'qa' };
  assert.equal(verdict(runHook('protect-secrets.js', plain, writeTool(plain, 'backend/src/MtgDecks.Domain/Deck.cs', 'x', qa))), 'deny');
  assert.equal(verdict(runHook('protect-secrets.js', plain, writeTool(plain, 'backend/tests/MtgDecks.Domain.Tests/DeckTests.cs', 'x', qa))), 'allow');
  assert.equal(verdict(runHook('protect-secrets.js', plain, writeTool(plain, 'frontend/src/pages/HomePage.test.tsx', 'x', qa))), 'allow');
  assert.equal(verdict(runHook('protect-secrets.js', plain, writeTool(plain, 'frontend/src/pages/HomePage.tsx', 'x', qa))), 'deny');
});

test('protect-secrets varre o que pode entrar no commit', () => {
  const root = gitRepo();
  try {
    write(root, 'notas.md', 'nada demais');
    assert.equal(verdict(runHook('protect-secrets.js', root, bash('git add -A && git commit -m "docs: notas"'))), 'allow');

    write(root, 'appsettings.json', `{ "ConnectionStrings": { "Db": "Server=x;${PASS}=SenhaReal1" } }`);
    const r = runHook('protect-secrets.js', root, bash('git add -A && git commit -m "chore: config"'));
    assert.equal(verdict(r), 'deny');
    assert.match(r.stderr, /appsettings\.json/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('protect-secrets deixa commitar os arquivos do próprio repositório', () => {
  const project = path.resolve(HOOKS, '..', '..');
  const root = tempDir();
  try {
    fs.cpSync(project, root, {
      recursive: true,
      filter: (src) => !path.relative(project, src).split(path.sep).some((p) => L.SKIP_DIRS.has(p) || /^\.env$/.test(p)),
    });
    git(root, 'init', '-q', '-b', 'main');
    const r = runHook('protect-secrets.js', root, bash('git add -A && git commit -m "chore: inicio"'));
    assert.equal(verdict(r), 'allow', r.stderr);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('protect-secrets bloqueia git add de .env', () => {
  assert.equal(verdict(runHook('protect-secrets.js', repo, bash('git add .env'))), 'deny');
  assert.equal(verdict(runHook('protect-secrets.js', repo, bash('git add .env.example'))), 'allow');
  assert.equal(verdict(runHook('protect-secrets.js', repo, bash('git status'))), 'allow');
});

// ---------- H2 git-guard ----------
test('git-guard bloqueia commit na main e libera em branch nova', () => {
  assert.equal(verdict(runHook('git-guard.js', repo, bash('git commit -m "feat: x"'))), 'deny');
  assert.equal(verdict(runHook('git-guard.js', repo, bash('git switch -c feat/x && git commit -m "feat: x"'))), 'allow');
  // checkout de arquivo não troca de branch: o commit continua sendo na main
  assert.equal(verdict(runHook('git-guard.js', repo, bash('git checkout README.md && git commit -m "feat: x"'))), 'deny');
});

test('git-guard bloqueia push na main, push forçado e apagar a main', () => {
  for (const cmd of ['git push origin main', 'git push', 'git push -u origin HEAD', 'git push --force origin feat/x',
    'git push -f', 'git push origin +feat/x', 'git push origin --delete main', 'git push --all', 'git branch -D main']) {
    assert.equal(verdict(runHook('git-guard.js', repo, bash(cmd))), 'deny', cmd);
  }
});

test('git-guard libera push da própria branch e --force-with-lease', () => {
  for (const cmd of ['git push -u origin feat/x', 'git switch -c feat/y && git push -u origin HEAD', 'git push --force-with-lease origin feat/x']) {
    assert.equal(verdict(runHook('git-guard.js', repo, bash(cmd))), 'allow', cmd);
  }
});

test('git-guard bloqueia merge de PR pelo gh e pela API', () => {
  for (const cmd of ['gh pr merge 1', 'gh pr merge --auto --squash', 'gh api -X PUT repos/o/r/pulls/1/merge', 'gh repo delete o/r']) {
    assert.equal(verdict(runHook('git-guard.js', repo, bash(cmd))), 'deny', cmd);
  }
  assert.equal(verdict(runHook('git-guard.js', repo, bash('gh pr create --title "feat: x" --body "y"'))), 'allow');
  assert.equal(verdict(runHook('git-guard.js', repo, bash('git merge feat/x'))), 'deny');
});

// ---------- H3 dangerous-commands ----------
test('dangerous-commands bloqueia comandos destrutivos', () => {
  for (const cmd of [
    'git reset --hard HEAD~1', 'git clean -fd', 'git checkout .', 'git restore .', 'git stash clear',
    'rm -rf backend', 'rm -rf ./frontend/', 'Remove-Item -Recurse -Force .claude', 'rm -rf backend/src',
    'docker compose down -v', 'docker volume rm mtgdecks-mysql', 'docker system prune -a',
    'mysql -u root -e "DROP DATABASE mtgdecks"', 'mysql -e "truncate table Decks"',
    'dotnet ef database drop --force', 'dotnet tool run dotnet-ef database update 0',
  ]) {
    assert.equal(verdict(runHook('dangerous-commands.js', plain, bash(cmd))), 'deny', cmd);
  }
});

test('dangerous-commands libera comandos do dia a dia', () => {
  for (const cmd of [
    'git status', 'git checkout -b feat/x', 'git restore --staged .', 'rm -rf backend/src/MtgDecks.Api/bin',
    'rm -rf frontend/node_modules', 'docker compose down', 'dotnet tool run dotnet-ef database update',
    'dotnet ef migrations add CriaDecks', 'npm run build',
    'git commit -m "feat: truncate name to 50"', 'git commit -m "docs: explica drop table"', 'grep -rn "drop table" docs',
  ]) {
    assert.equal(verdict(runHook('dangerous-commands.js', plain, bash(cmd))), 'allow', cmd);
  }
});

test('dangerous-commands limita os comandos do agent qa', () => {
  const qa = { agent_type: 'qa' };
  for (const cmd of ['dotnet test --solution backend/MtgDecks.slnx', 'git diff', 'cd frontend && npm test', 'npx vitest run']) {
    assert.equal(verdict(runHook('dangerous-commands.js', plain, bash(cmd, qa))), 'allow', cmd);
  }
  for (const cmd of ['rm arquivo.txt', 'echo x > a.cs', 'git commit -m "test: x"', 'sed -i s/a/b/ x.cs']) {
    assert.equal(verdict(runHook('dangerous-commands.js', plain, bash(cmd, qa))), 'deny', cmd);
  }
});

// ---------- H4 protect-migrations ----------
test('protect-migrations bloqueia ModelSnapshot e migration que já está na main', () => {
  const root = gitRepo();
  const dir = 'backend/src/MtgDecks.Infrastructure/Persistence/Migrations';
  try {
    write(root, `${dir}/20261204_CriaDecks.cs`, 'class A {}');
    git(root, 'add', '.');
    git(root, 'commit', '-q', '-m', 'feat: migration');
    git(root, 'switch', '-q', '-c', 'feat/outra');

    assert.equal(verdict(runHook('protect-migrations.js', root, editTool(root, `${dir}/20261204_CriaDecks.cs`, 'A', 'B'))), 'deny');
    assert.equal(verdict(runHook('protect-migrations.js', root, writeTool(root, `${dir}/AppDbContextModelSnapshot.cs`, 'x'))), 'deny');
    assert.equal(verdict(runHook('protect-migrations.js', root, writeTool(root, `${dir}/20261205_NovaColuna.cs`, 'x'))), 'allow');
    assert.equal(verdict(runHook('protect-migrations.js', root, writeTool(root, 'backend/src/MtgDecks.Domain/Deck.cs', 'x'))), 'allow');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------- H8 commit-message ----------
test('commit-message exige Conventional Commits', () => {
  for (const cmd of [
    'git commit -m "feat(decks): adiciona formato Pauper"',
    "git commit -m 'fix: corrige contador'",
    'git add . && git commit -m "chore!: troca provider"',
    'git commit -m "$(cat <<\'EOF\'\nfeat(auth): login por usuário\n\nDetalhes.\nEOF\n)"',
    "git commit -m @'\ndocs: atualiza README\n'@",
    'git commit -am "fix: corrige contador"',
    'git commit --amend --no-edit',
    'git status',
  ]) {
    assert.equal(verdict(runHook('commit-message.js', plain, bash(cmd))), 'allow', cmd);
  }
  for (const cmd of [
    'git commit -m "ajustes"',
    'git commit -am "bad msg"',
    'git commit -qm "bad msg"',
    'git commit -m "Feat: maiúsculo"',
    'git commit -m "feat:sem espaço"',
    'git commit -m "$(cat <<\'EOF\'\nmudanças várias\nEOF\n)"',
    `git commit -m "feat: ${'x'.repeat(101)}"`,
  ]) {
    assert.equal(verdict(runHook('commit-message.js', plain, bash(cmd))), 'deny', cmd);
  }
});

// ---------- H5 format-on-edit ----------
test('format-on-edit ignora arquivos fora do backend/frontend e avisa sem Prettier instalado', () => {
  const ignored = runHook('format-on-edit.js', plain, writeTool(plain, 'docs/adr/0001.md', '# x'));
  assert.equal(ignored.code, 0);
  assert.equal(ignored.json, null);

  write(plain, 'frontend/src/a.ts', 'const a=1');
  const r = runHook('format-on-edit.js', plain, writeTool(plain, 'frontend/src/a.ts', 'const a=1'));
  assert.equal(r.code, 0);
  assert.match(r.json.systemMessage, /Prettier não instalado/);
});

// ---------- H6/H7 track-changes + stop-checks ----------
test('track-changes anota alterações do backend, frontend e Domain', () => {
  const session = `track-${process.pid}`;
  const evt = { session_id: session };
  try {
    runHook('track-changes.js', plain, { ...writeTool(plain, 'backend/src/MtgDecks.Domain/Decks/Deck.cs', 'x'), session_id: session });
    runHook('track-changes.js', plain, { ...writeTool(plain, 'frontend/src/pages/X.tsx', 'x'), session_id: session });
    runHook('track-changes.js', plain, { ...writeTool(plain, 'docs/x.md', 'x'), session_id: session });
    runHook('track-changes.js', plain, { ...writeTool(plain, 'backend/src/MtgDecks.Api/obj/x.cs', 'x'), session_id: session });

    assert.deepEqual(L.readState(evt, 'pending-build', []), ['backend/src/MtgDecks.Domain/Decks/Deck.cs', 'frontend/src/pages/X.tsx']);
    assert.deepEqual(L.readState(evt, 'pending-domain', []), ['backend/src/MtgDecks.Domain/Decks/Deck.cs']);
  } finally {
    L.clearState(evt, 'pending-build');
    L.clearState(evt, 'pending-domain');
  }
});

test('stop-checks sem alterações não faz nada', () => {
  const r = runHook('stop-checks.js', plain, { hook_event_name: 'Stop' });
  assert.equal(r.code, 0);
  assert.equal(r.json, null);
});

test('stop-checks avisa quando o frontend não tem dependências instaladas', () => {
  const session = `stop-${process.pid}`;
  const evt = { session_id: session };
  try {
    L.writeState(evt, 'pending-build', ['frontend/src/x.ts']);
    const r = runHook('stop-checks.js', plain, { hook_event_name: 'Stop', session_id: session });
    assert.equal(r.code, 0);
    assert.notEqual(r.json.decision, 'block');
    assert.match(r.json.systemMessage, /npm install/);
    // a etapa não rodou: a alteração continua pendente para o próximo Stop
    assert.deepEqual(L.readState(evt, 'pending-build', []), ['frontend/src/x.ts']);
  } finally {
    L.clearState(evt, 'pending-build');
  }
});

// ---------- H9 session-context ----------
test('session-context devolve o contexto da sessão', () => {
  const r = runHook('session-context.js', repo, { hook_event_name: 'SessionStart' });
  assert.equal(r.code, 0, r.stderr);
  const ctx = r.json.hookSpecificOutput.additionalContext;
  assert.match(ctx, /\[mtg-deck-manager\]/);
  assert.match(ctx, /Branch: main/);
  assert.match(ctx, /Ferramentas:/);
});
