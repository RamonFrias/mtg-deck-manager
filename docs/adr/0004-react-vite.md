# 0004 · Frontend em React + Vite

**Status:** aceito · 2026-12-04

## Contexto

A interface tem poucas telas (login, cadastro, lista de decks, editor de deck) e um editor com bastante interação (contadores ao vivo, autocomplete). As opções consideradas foram React e Angular.

## Decisão

React 19 com Vite e TypeScript. Bibliotecas: React Router (rotas), TanStack Query (dados do servidor), React Hook Form + Zod (formulários), Tailwind (estilo), Vitest + Testing Library (testes), oxlint e Prettier.

## Alternativas

- **Angular:** completo e opinativo (injeção de dependência, services, formulários reativos), parecido com a organização do C#. Para poucas telas, traz mais código e conceitos do que o necessário.
- **Next.js:** renderização no servidor não é necessária; o backend já é .NET.

## Consequências

- App leve e rápido de desenvolver; o React tem mais vagas no mercado.
- As escolhas de arquitetura do front (pastas, padrões) ficam com o projeto, porque o React não as impõe. A skill `nova-tela` registra o padrão.
