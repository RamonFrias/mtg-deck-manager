# Hooks do Claude Code

Scripts em Node que o Claude Code roda sozinho em certos momentos (configurados em `.claude/settings.json`). Não dependem de pacotes: só Node 24.

| # | Hook | Evento | O que faz |
|---|---|---|---|
| H1 | `protect-secrets.js` | antes de editar arquivo e antes de comando | Bloqueia senha, token e chave privada em arquivos e em `git commit` (varre staged, alterações e arquivos novos). Bloqueia `.env` real, `.git/`, `bin/`, `obj/`, `node_modules/`, `dist/`. Limita o agent `qa` a arquivos de teste. |
| H2 | `git-guard.js` | antes de comando | Bloqueia commit e push na `main`, push forçado, apagar a `main`, `gh pr merge` (inclusive `--auto`) e merge pela API. |
| H3 | `dangerous-commands.js` | antes de comando | Bloqueia `git reset --hard`, `git clean -f`, `rm -rf` de pastas raiz, `DROP`/`TRUNCATE`, `dotnet ef database drop`, `database update 0`, `docker compose down -v`. Limita os comandos do agent `qa`. |
| H4 | `protect-migrations.js` | antes de editar arquivo | Bloqueia edição de migration que já está na `main` e do `ModelSnapshot`. |
| H5 | `format-on-edit.js` | depois de editar arquivo | `.cs` → `dotnet format whitespace`; frontend → Prettier e `oxlint --fix`. |
| H6 | `build-check.js` | ao encerrar (via `stop-checks.js`) | `dotnet build` se mexeu no backend; `tsc -b` e oxlint se mexeu no frontend. |
| H7 | `domain-tests.js` | ao encerrar (via `stop-checks.js`) | Testes do Domain se mexeu nas regras de negócio. |
| H8 | `commit-message.js` | antes de comando | Exige Conventional Commits na primeira linha (até 100 caracteres). |
| H9 | `session-context.js` | início da sessão | Branch, alterações pendentes, PRs abertos, ferramentas, MySQL e migrations pendentes. |

Apoio:

- `track-changes.js`: anota o que foi alterado na sessão, para o H6/H7 rodarem só o necessário.
- `stop-checks.js`: roda H6 e depois H7 num processo só. Em paralelo, os dois compilariam os mesmos projetos e brigariam pelos arquivos de `obj/`. Com falha, devolve `block` e o Claude continua corrigindo (até 3 vezes seguidas).
- `lib.js`: funções comuns.

## Falhas nunca são silenciosas

- Violação de regra → exit 2 e o motivo no stderr: a ação é bloqueada e o Claude recebe o porquê.
- Erro interno num hook de guarda (H1–H4, H8) → exit 2: na dúvida, bloqueia.
- Erro interno num hook de aviso (H5–H7, H9) → exit 1 com mensagem: aparece como erro, mas não bloqueia.

Para ver o stack trace de um erro interno, defina `MTG_HOOKS_DEBUG=1`.

## Testes

```bash
node --test .claude/hooks/tests/hooks.test.js
```

Cada hook roda como processo separado, recebendo o JSON no stdin, dentro de um projeto temporário. O CI roda esses testes em todo PR.
