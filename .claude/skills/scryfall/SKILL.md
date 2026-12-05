---
name: scryfall
description: Guia de uso da API pública da Scryfall no projeto (autocomplete de cartas, busca por nome, legalidade, identidade de cor, imagens), com limites de requisição, cabeçalhos obrigatórios e cache. Use ao mexer em qualquer coisa que consulte dados de cartas.
---

# Scryfall

Documentação oficial: https://scryfall.com/docs/api. Leia a página do endpoint antes de usar um campo novo, porque o formato pode mudar.

## Regras de uso (obrigatórias)

- **Cabeçalhos:** toda requisição manda `User-Agent` identificando o app (`MtgDeckManager/<versão>`) e `Accept: application/json`. Requisição sem esses cabeçalhos pode ser recusada.
- **Limite:** no máximo cerca de 10 requisições por segundo. A Scryfall pede de 50 a 100 ms entre chamadas. Respeite o `429 Too Many Requests` (espere e tente de novo, sem martelar).
- **Cache:** dados de carta mudam pouco. Guarde as respostas em cache (no mínimo algumas horas) em vez de chamar de novo.
- **Atribuição:** os dados vêm da Scryfall e as imagens são da Wizards of the Coast. O README já tem o aviso legal; não remova.

## Arquitetura no projeto

Os clientes (web, futuro mobile) **não** chamam a Scryfall direto. A API faz de intermediária:

```
Cliente web/mobile (debounce 300 ms, mínimo 2 letras)
  → GET /api/cards/autocomplete?q=...      (MtgDecks.Api)
    → ICardCatalog (Application)
      → ScryfallCardCatalog (Infrastructure): HttpClient tipado + IMemoryCache + limitador de taxa
        → https://api.scryfall.com
```

Por que passar pela API:

- o navegador não deixa definir `User-Agent`;
- o cache e o limite de taxa ficam num lugar só, para todos os usuários;
- a validação de legalidade precisa rodar no servidor.

Configuração na Infrastructure:

- `services.AddHttpClient<ScryfallCardCatalog>(c => { c.BaseAddress = new("https://api.scryfall.com/"); ... })`;
- `AddStandardResilienceHandler()` para retry com backoff;
- um `RateLimiter` (`System.Threading.RateLimiting`) para manter de 50 a 100 ms entre chamadas.

## Endpoints úteis

| Uso | Endpoint | Observação |
|---|---|---|
| Autocomplete | `GET /cards/autocomplete?q=<texto>` | Até 20 nomes em `data`. Leve: ideal para o campo de busca. |
| Carta por nome | `GET /cards/named?exact=<nome>` ou `?fuzzy=<nome>` | `fuzzy` tolera erro de digitação. 404 se não achar. |
| Várias cartas | `POST /cards/collection` | Até 75 identificadores por chamada. Use ao validar um deck inteiro. |
| Busca avançada | `GET /cards/search?q=<consulta>` | Sintaxe da Scryfall (ex.: `t:creature c:g`). Paginada (`has_more`, `next_page`). |
| Dados em massa | `GET /bulk-data` | Arquivo com todas as cartas. Use se um dia precisar de catálogo local. |

## Campos do objeto Card que o projeto usa

- `id`: o ScryfallId (guarde no `DeckCard` para não depender do nome).
- `name`: em cartas de duas faces vem como `"Frente // Verso"`.
- `type_line`: contém `Basic` nos terrenos básicos; contém `Legendary Creature` em comandantes possíveis.
- `mana_cost`, `cmc`, `colors`, `color_identity` (array com `W`, `U`, `B`, `R`, `G`).
- `rarity`: `common`, `uncommon`, `rare`, `mythic`. O Pauper aceita só cartas que tiveram impressão comum; confira por `legalities.pauper`, não pela raridade da impressão retornada.
- `legalities`: objeto `{ formato: "legal" | "not_legal" | "restricted" | "banned" }`.
- `image_uris`: ausente em cartas de duas faces. Nesse caso use `card_faces[0].image_uris`.
- `oracle_text`: contém "A deck can have any number of cards named" nas exceções ao limite de cópias.

## Testes

- Nunca chame a Scryfall de verdade nos testes. Use um `HttpMessageHandler` falso que devolve JSONs gravados de exemplo, em `tests/.../Fixtures/scryfall/`.
- Teste os casos de 404, 429 (com nova tentativa) e de carta de duas faces.
