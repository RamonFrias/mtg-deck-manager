---
name: entregar
description: Entrega uma mudança pelo fluxo do projeto - branch, commits em Conventional Commits, checks locais, push da branch e PR com checklist de revisão - e para até o Ramon revisar e fazer o merge no GitHub. Use quando a tarefa estiver pronta para subir.
---

# Entregar

O merge é sempre do Ramon, no GitHub. Esta skill termina com o PR aberto e o link entregue, nunca com merge.

## 1. Checks locais (todos verdes antes do push)

```bash
dotnet build backend/MtgDecks.slnx
dotnet test --solution backend/MtgDecks.slnx
cd frontend && npm run format:check && npm run lint && npm run typecheck && npm test && npm run build
node --test .claude/hooks/tests/hooks.test.js
```

Rode só o lado que mudou, mas se tocou em ambos rode tudo. Se algo falhar, corrija antes; não suba com o CI vermelho conhecido.

## 2. Branch

- Nome: `feat/<assunto>`, `fix/<assunto>`, `chore/<assunto>`, `docs/<assunto>` (kebab-case, curto).
- Se ainda estiver na `main`: `git switch -c <branch>`.

## 3. Commits

- Conventional Commits em português: `feat(decks): ...`, `fix(auth): ...`, `test(formatos): ...` (o hook `commit-message` confere).
- Um commit por passo lógico (ex.: domínio, migration, endpoint, tela), não um commitzão.
- Antes de cada commit, `git status` e `git diff --cached` para conferir o que vai. Nada de `.env`, `bin/`, `obj/`, `node_modules/` ou `dist/` (o hook `protect-secrets` varre segredos).
- Finalize a mensagem com a linha de coautoria indicada pelo sistema, quando houver.

## 4. Push e PR

```bash
git push -u origin HEAD
gh pr create --base main --title "<tipo>(<escopo>): <resumo>" --body-file <arquivo>
```

Corpo do PR, em português:

```markdown
## O que muda
- ...

## Por quê
...

## Como revisar
1. Comece por <arquivo/pasta> ...
2. ...

## Como testar localmente
...

## Checklist
- [ ] Build e testes verdes localmente
- [ ] Sem segredos ou dados pessoais
- [ ] Migration revisada (se houver)
- [ ] ADR atualizado (se mudou decisão)
```

## 5. Parar

- Mande ao usuário o link do PR e um resumo curto do que revisar.
- **Não** faça merge, não ative auto-merge e não faça push na `main` (o hook `git-guard` bloqueia).
- Acompanhe o CI só se o usuário pedir. Se o CI falhar, corrija na mesma branch com novos commits.
