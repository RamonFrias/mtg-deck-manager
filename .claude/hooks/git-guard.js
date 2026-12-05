'use strict';
// H2 · PreToolUse (Bash|PowerShell)
// Garante o fluxo combinado: nada entra na main sem PR, e quem faz o merge é o Ramon no GitHub.
// Bloqueia: commit e push na main, push forçado, apagar a main, `gh pr merge` (inclusive --auto)
// e merge pela API do GitHub. Permitido: git push --force-with-lease na própria branch.

const path = require('path');
const L = require('./lib');

const PROTECTED = new Set(['main', 'master']);
const CREATE_FLAGS = new Set(['-c', '-C', '-b', '-B', '--create', '--force-create', '--orphan']);
const isShortFlagWith = (arg, letter) => /^-[a-zA-Z]+$/.test(arg) && arg.includes(letter);

// Status 0 = resposta; status 1 = "não há" (HEAD destacado / repositório sem commits).
// Qualquer outra coisa é falha: por ser de guarda, o hook bloqueia em vez de deixar passar.
function gitQuery(dir, args) {
  const r = L.run('git', ['-C', dir, ...args], { timeout: 5000 });
  if (r.error || (r.code !== 0 && r.code !== 1)) {
    const why = r.error ? (r.error.code || r.error.message) : `status ${r.code}: ${r.out.trim().slice(0, 200)}`;
    throw new Error(`não foi possível consultar o git em ${dir} (${why})`);
  }
  return r;
}
function gitInfo(dir) {
  const branch = gitQuery(dir, ['symbolic-ref', '--short', '-q', 'HEAD']);
  const head = gitQuery(dir, ['rev-parse', '--verify', '-q', 'HEAD']);
  return { branch: branch.ok ? branch.out.trim() : null, hasHead: head.ok };
}

// ctx.branch guarda a branch para a qual um comando anterior da mesma linha trocou
// (ex.: `git switch -c feat/x && git commit`), já que o hook roda antes de tudo.
function checkGit(tokens, cwd, ctx) {
  const { sub, args, dir } = L.gitCommand(tokens, cwd);
  const has = (...flags) => args.some((a) => flags.includes(a));
  const currentBranch = () => (ctx.branch !== undefined ? ctx.branch : gitInfo(dir).branch);

  if (sub === 'switch' || sub === 'checkout') {
    const createAt = args.findIndex((a) => CREATE_FLAGS.has(a));
    if (args.includes('--') && createAt < 0) return null; // restaura arquivos, não troca de branch
    const target = createAt >= 0 ? args[createAt + 1] : args.find((a) => !a.startsWith('-'));
    if (!target) return null;
    // `git checkout <arquivo>` restaura um arquivo e não troca de branch: só conta se a branch existir.
    const isBranch = createAt >= 0 || sub === 'switch' ||
      gitQuery(dir, ['rev-parse', '--verify', '-q', `refs/heads/${target}`]).ok;
    if (isBranch) ctx.branch = target;
    return null;
  }
  if (sub === 'push') {
    if (has('--force', '--force-if-includes') || args.some((a) => isShortFlagWith(a, 'f')) || args.some((a) => a.startsWith('+'))) {
      return 'push forçado reescreve o histórico remoto. Use --force-with-lease na sua branch ou peça ao usuário.';
    }
    if (has('--delete', '-d') && args.some((a) => PROTECTED.has(a.replace(/^:/, '')))) {
      return 'a main remota não pode ser apagada.';
    }
    if (has('--all', '--mirror')) return 'push de todas as branches pode levar commits direto para a main. Faça push só da sua branch.';
    const refspecs = args.filter((a) => !a.startsWith('-')).slice(1);
    const dest = (r) => {
      const d = (r.includes(':') ? r.split(':').pop() : r).replace(/^refs\/heads\//, '');
      return d === 'HEAD' || d === '@' ? currentBranch() : d;
    };
    const targetsMain = refspecs.length ? refspecs.some((r) => PROTECTED.has(dest(r))) : PROTECTED.has(currentBranch());
    if (targetsMain) {
      return 'push direto na main não é permitido. Faça push da sua branch e abra um PR; o merge é do Ramon, no GitHub. ' +
        'Se for o primeiro push do repositório, peça ao usuário para rodar no terminal dele.';
    }
  }
  if (sub === 'commit') {
    const { hasHead } = gitInfo(dir);
    const branch = currentBranch();
    if (hasHead && PROTECTED.has(branch)) {
      return `commit direto na ${branch} não é permitido. Crie uma branch antes: git switch -c feat/<nome>.`;
    }
  }
  if (sub === 'merge' || sub === 'rebase') {
    const branch = currentBranch();
    if (PROTECTED.has(branch)) return `${sub} na ${branch} local leva mudanças para a main sem PR. Faça isso na sua branch.`;
  }
  if (sub === 'branch' && has('-D', '-d', '--delete', '-M', '-m', '--move') && args.some((a) => PROTECTED.has(a))) {
    return 'a branch main não pode ser apagada nem renomeada.';
  }
  return null;
}

function checkGh(tokens) {
  const words = tokens.slice(1);
  if (words[0] === 'pr' && words[1] === 'merge') {
    return 'quem faz o merge do PR é o Ramon, no GitHub (inclusive auto-merge). Mande o link do PR e pare.';
  }
  if (words[0] === 'api' && words.some((w) => /\/pulls\/\d+\/merge\b|\/merges\b|enablePullRequestAutoMerge|mergePullRequest/i.test(w))) {
    return 'merge pela API do GitHub não é permitido: o merge é do Ramon.';
  }
  if (words[0] === 'repo' && words[1] === 'delete') return 'apagar o repositório não é permitido.';
  return null;
}

L.main((evt) => {
  const command = (evt.tool_input || {}).command;
  if (!command) return;
  let dir = path.resolve(evt.cwd || L.projectRoot(evt));
  const ctx = { branch: undefined };

  for (const segment of L.segments(command)) {
    const tokens = L.tokenize(segment);
    const head = (tokens[0] || '').toLowerCase();
    if (['cd', 'set-location', 'sl', 'pushd'].includes(head)) {
      if (tokens[1]) { dir = path.resolve(dir, tokens[1]); ctx.branch = undefined; }
      continue;
    }
    let reason = null;
    if (L.isGit(tokens)) reason = checkGit(tokens, dir, ctx);
    else if (/^gh(\.exe)?$/.test(head)) reason = checkGh(tokens);
    if (reason) return L.deny(`[git-guard] Bloqueado: \`${segment}\`. Motivo: ${reason}`);
  }
}, { guard: true });
