# MTG Deck Manager · instruções para o Claude

App para cadastrar decks de Magic (.NET 10 + MySQL + React). Repositório **público**: nada de segredo, dado pessoal ou nome de cliente no código, em commit ou em PR.

## Fluxo de trabalho

- Nada entra na `main` sem PR. Fluxo: branch → commits → push da branch → PR → o Ramon revisa e faz o merge no GitHub. Nunca fazer merge, nunca ativar auto-merge, nunca push direto na `main`.
- Commits em Conventional Commits, em português: `feat(decks): ...`, `fix(auth): ...`, `chore: ...`.
- Decisão de arquitetura nova ou alterada → ADR em `docs/adr` (skill `adr`).
- Antes de criar hooks, skills ou agents novos: listar a proposta numerada e esperar o Ramon escolher.

## Arquitetura

Clean Architecture enxuta, monólito (ADR 0001):

- `MtgDecks.Domain`: entidades e regras (limites por formato, 4 cópias, cores). Não referencia nenhum outro projeto nem pacote de framework.
- `MtgDecks.Application`: casos de uso. Referencia só o Domain. Acesso a dados por interfaces.
- `MtgDecks.Infrastructure`: EF Core + MySQL (`MySql.EntityFrameworkCore`, ADR 0002), Identity, cliente da Scryfall.
- `MtgDecks.Api`: Minimal APIs agrupadas em `Endpoints/*Endpoints.cs`, erros em ProblemDetails.

Regra de negócio sempre no Domain, nunca no endpoint nem no front. O front pode repetir validações só para dar feedback rápido.

## Regras do domínio já decididas

- Cores: Branco, Azul, Preto, Vermelho, Verde (enum `[Flags]` `DeckColors`); nenhuma cor = incolor.
- Cada deck tem um formato, e cada formato tem suas regras de limite (deck principal, sideboard, cópias).
- Máximo de 4 cópias por carta; terrenos básicos ilimitados (salvo formato singleton).
- Zonas: deck principal e sideboard.
- Deck público ou privado; só o dono edita ou exclui.
- Nome da carta com autocomplete da Scryfall (skill `scryfall`).

## Comandos

```bash
dotnet build backend/MtgDecks.slnx
dotnet test --solution backend/MtgDecks.slnx           # Microsoft.Testing.Platform (global.json)
dotnet tool run dotnet-ef migrations add <Nome> --project backend/src/MtgDecks.Infrastructure --startup-project backend/src/MtgDecks.Api --output-dir Persistence/Migrations
cd frontend && npm run lint && npm run typecheck && npm test && npm run build
node --test .claude/hooks/tests/hooks.test.js                     # testes dos hooks
```

Gotchas:

- `dotnet test` usa o Microsoft.Testing.Platform: passe `--solution`/`--project` e não use `--nologo`.
- Connection string só via `dotnet user-secrets` (chave `ConnectionStrings:MtgDecks`). O MySQL local roda na 3306; o do docker-compose, na 3307.
- Frontend usa oxlint (não ESLint) e TypeScript 7.

## Configuração do Claude Code neste repositório

- Hooks em `.claude/hooks` (descritos no README de lá). Bloqueiam segredos, push/commit na `main`, comandos destrutivos e edição de migration já mesclada; formatam ao editar; compilam e testam ao encerrar.
- Skills em `.claude/skills`: novo-endpoint, nova-entidade, nova-migration, nova-tela, novo-formato, scryfall, rodar-local, entregar, adr.
- Agents em `.claude/agents`: arquiteto, qa, seguranca, frontend-ux.
