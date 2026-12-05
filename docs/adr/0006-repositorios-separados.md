# 0006 · API e web em repositórios separados

**Status:** aceito · 2026-12-05

## Contexto

O projeto começou num repositório só, com `backend/` e `frontend/`. O Ramon quer ter um app mobile no futuro, consumindo a mesma API. Por isso decidiu tratar a API como um produto próprio, com clientes independentes: web agora, mobile depois.

## Decisão

- **[mtg-deck-manager-api](https://github.com/RamonFrias/mtg-deck-manager-api)** (este repositório): solução .NET na raiz, ADRs do produto (regras de negócio, autenticação, dados) e o `docker-compose` do MySQL.
- **[mtg-deck-manager-web](https://github.com/RamonFrias/mtg-deck-manager-web)**: app React na raiz e os ADRs específicos do front.
- **O contrato** entre eles é o OpenAPI da API (`/openapi/v1.json`). O web gera ou atualiza os seus tipos a partir dele.
- **Mudanças de contrato:**
  - de preferência compatíveis: campo opcional novo, rota nova;
  - mudança que quebra clientes exige aviso no PR da API e PR correspondente no web;
  - quando houver um cliente publicado (o mobile), a API passa a versionar as rotas (`/api/v1`).
- **Em desenvolvimento,** o web continua usando o proxy do Vite (`/api` → `http://localhost:5080`). Com isso o navegador enxerga uma origem só, e o cookie do ADR 0003 continua valendo sem CORS.
- **Em produção,** web e API ficam atrás do mesmo domínio: o web em `/`, a API em `/api`, via proxy reverso.

## Alternativas

- **Manter um repositório só (monorepo):** mudanças que tocam API e tela entram num PR só, e o contrato não se desalinha. Foi a primeira escolha. Perdeu para a visão de a API ter vida própria, com mais de um cliente.
- **Três repositórios desde já (API, web, mobile):** o mobile ainda não existe; o repositório dele nasce quando o projeto começar.

## Consequências

- Uma funcionalidade que mexe na API e na tela vira dois PRs. Primeiro entra a API, com mudança compatível; depois o web.
- A configuração do Claude Code (hooks, skills, agents) e o CI ficam duplicados, cada repositório só com o que usa.
- O app mobile não lida bem com cookie. Quando ele começar, a API ganha autenticação por token (JWT com refresh token) ao lado do cookie, como já previsto no ADR 0003. Isso vai precisar de um ADR próprio.
- O ADR 0004 (React + Vite) passou para o repositório web.
