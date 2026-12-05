'use strict';
// H9 · SessionStart
// Passa ao Claude o estado do projeto: branch, alterações sem commit, PRs abertos, ferramentas,
// MySQL e migrations ainda não aplicadas no banco local.

const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const L = require('./lib');

function exec(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    cp.execFile(cmd, args, { timeout: opts.timeout || 8000, windowsHide: true, cwd: opts.cwd, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ ok: !err, out: String(stdout || ''), err: String(stderr || '') });
    });
  });
}

async function version(cmd) {
  const r = await exec(cmd, ['--version']);
  return r.ok ? r.out.trim().split(/\r?\n/)[0].replace(/^Docker version\s*/i, '').replace(/,.*$/, '') : null;
}

function gitLines(root) {
  const inside = L.run('git', ['-C', root, 'rev-parse', '--is-inside-work-tree'], { timeout: 5000 });
  if (!inside.ok) return ['- Git: a pasta ainda não é um repositório git.'];
  const branch = L.run('git', ['-C', root, 'symbolic-ref', '--short', '-q', 'HEAD'], { timeout: 5000 });
  const status = L.run('git', ['-C', root, 'status', '--porcelain'], { timeout: 8000 });
  const pending = status.ok ? status.out.split(/\r?\n/).filter(Boolean).length : 0;
  const changes = pending ? `${pending} arquivo(s) alterado(s) sem commit` : 'sem alterações pendentes';
  if (!branch.ok) return [`- Git: HEAD destacado, fora de qualquer branch (${changes}).`];
  const name = branch.out.trim();
  const lines = [`- Branch: ${name} (${changes})`];
  if (name === 'main') lines.push('  Crie uma branch antes de commitar (git switch -c feat/<nome>); nada entra na main sem PR.');
  return lines;
}

async function prLines(root) {
  const r = await exec('gh', ['pr', 'list', '--state', 'open', '--limit', '10', '--json', 'number,title,headRefName,url'], { cwd: root, timeout: 10000 });
  if (!r.ok) return ['- PRs abertos: não consegui consultar (gh ausente, sem login ou sem remoto).'];
  const prs = JSON.parse(r.out || '[]');
  if (!prs.length) return ['- PRs abertos: nenhum.'];
  return ['- PRs abertos (aguardando revisão do Ramon):', ...prs.map((p) => `  #${p.number} ${p.title} [${p.headRefName}] ${p.url}`)];
}

async function mysqlLine() {
  if (process.platform !== 'win32') return null;
  const r = await exec('sc', ['query', 'MySQL80']);
  if (!r.ok) return '- MySQL local: serviço MySQL80 não encontrado (use o docker-compose, porta 3307).';
  return /RUNNING/.test(r.out) ? '- MySQL local: serviço MySQL80 rodando (porta 3306).' : '- MySQL local: serviço MySQL80 PARADO. Avise o usuário antes de tarefas que usem o banco.';
}

async function migrationLines(root) {
  const migrations = path.join(root, 'backend', 'src', 'MtgDecks.Infrastructure', 'Persistence', 'Migrations');
  if (!fs.existsSync(migrations)) return [];
  const r = await exec('dotnet', [
    'tool', 'run', 'dotnet-ef', 'migrations', 'list', '--json', '--no-build',
    '--project', 'backend/src/MtgDecks.Infrastructure', '--startup-project', 'backend/src/MtgDecks.Api',
  ], { cwd: root, timeout: 30000 });
  const start = r.out.search(/^\s*\[/m);
  if (!r.ok || start < 0) return ['- Migrations: não consegui verificar (projeto sem build, banco fora do ar ou dotnet tool restore pendente).'];
  const pending = JSON.parse(r.out.slice(start)).filter((m) => m.applied === false).map((m) => m.name);
  return pending.length
    ? [`- Migrations pendentes no banco local: ${pending.join(', ')} (aplique com dotnet ef database update; skill rodar-local).`]
    : ['- Migrations: banco local em dia.'];
}

L.main(async (evt) => {
  const root = L.projectRoot(evt);
  const [versions, prs, mysql, migrations] = await Promise.all([
    Promise.all(['dotnet', 'node', 'docker'].map(async (cmd) => ({ cmd, v: await version(cmd) }))),
    prLines(root),
    mysqlLine(),
    migrationLines(root),
  ]);

  const lines = ['[mtg-deck-manager] Contexto da sessão', ...gitLines(root), ...prs];
  lines.push(`- Ferramentas: ${versions.map(({ cmd, v }) => `${cmd} ${v || 'NÃO ENCONTRADO'}`).join(' · ')}`);
  if (mysql) lines.push(mysql);
  lines.push(...migrations);
  lines.push('- Regras e comandos do projeto: CLAUDE.md; decisões: docs/adr.');
  L.addContext('SessionStart', lines.join('\n'));
});
