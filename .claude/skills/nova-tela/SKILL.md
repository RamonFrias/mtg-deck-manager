---
name: nova-tela
description: Cria uma página ou componente React no padrão do projeto (rota, hook do TanStack Query, formulário com React Hook Form + Zod, Tailwind, acessibilidade e teste). Use ao criar ou alterar telas em frontend/.
---

# Nova tela

## Estrutura de pastas

```
frontend/src/
  pages/<Nome>Page.tsx            uma página por rota (+ <Nome>Page.test.tsx)
  features/<recurso>/             código de um assunto (decks, auth, cards)
    api.ts                        chamadas à API + tipos de request/response
    queries.ts                    hooks do TanStack Query (useDecks, useCriarDeck...)
    schemas.ts                    schemas Zod dos formulários
    components/                   componentes só desse assunto
  components/                     componentes genéricos (Button, Input, Modal, ManaSymbol)
  lib/api.ts                      cliente HTTP (já existe: api.get/post/put/delete, ApiError)
  router.tsx                      rotas
```

## Passo a passo

1. **Tipos e chamadas** em `features/<recurso>/api.ts`, usando `api` de `@/lib/api`. Os tipos espelham os records da API.
2. **Hooks** em `queries.ts`:
   - `useQuery` com `queryKey` estável (`['decks']`, `['decks', id]`);
   - `useMutation` que invalida as queries afetadas no `onSuccess`.
3. **Formulário:**
   - `useForm` com `zodResolver(schema)`;
   - as mensagens de erro do Zod em português;
   - erros 400/422 da API (`ApiError.problem.errors`) mostrados nos campos certos com `setError`.
4. **Página** em `pages/`. Ela só monta: busca os dados com os hooks e passa para os componentes.
5. **Rota** em `router.tsx`. Rotas que exigem login ficam dentro do layout protegido (redireciona para `/login`).
6. **Teste** com Vitest + Testing Library (`renderWithProviders` de `@/test/render`). Mocke o `fetch` e teste o que o usuário vê e faz (texto, clique, envio), não detalhes internos.

## Visual e acessibilidade

- Tailwind, com as cores de mana do `@theme` em `index.css` (`bg-mana-blue` etc.). Funcionar no tema escuro (`dark:`).
- Mobile primeiro: o layout funciona a partir de 360px de largura.
- **Rótulos:** todo input tem `<label>` associado.
- **Botões só com ícone** têm `aria-label`.
- **Erros dos campos:**
  - ligados ao input com `aria-describedby`;
  - o input com erro recebe `aria-invalid`.
- **Feedback de carregamento e erro** sempre visível (`role="status"` / `role="alert"`).
- Ações destrutivas (excluir deck) pedem confirmação num modal com foco preso e o botão de cancelar focado.
- Contadores do editor de deck ("47/60") ficam em `aria-live="polite"`.

## Regras

- Regra de negócio fica no backend. O front pode repetir validações (limites do formato) só para dar feedback rápido, e sempre trata o erro que vem da API.
- Nada de `any`. Nada de `localStorage` para sessão (a sessão é o cookie HttpOnly).
- Ao terminar: `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` em `frontend/` verdes.
