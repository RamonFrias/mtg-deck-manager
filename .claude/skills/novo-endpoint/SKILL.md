---
name: novo-endpoint
description: Cria um endpoint HTTP na API seguindo o padrão do projeto (Minimal API + caso de uso + validação + autorização + teste de integração). Use ao adicionar ou alterar uma rota em /api.
---

# Novo endpoint

## Antes de começar

1. Confirme a rota, o verbo, quem pode chamar (anônimo, logado, só o dono) e o formato de entrada e saída.
2. Se a regra de negócio for nova, ela vai no Domain primeiro (skill `nova-entidade` ou `novo-formato`), com teste.

## Onde cada coisa fica

| Peça | Local |
|---|---|
| Rota (Minimal API) | `src/MtgDecks.Api/Endpoints/<Recurso>Endpoints.cs`, num `MapGroup("/api/<recurso>")` |
| Contratos (request/response) | `record`s no próprio arquivo de endpoints ou em `Endpoints/Contracts/` se crescerem |
| Caso de uso | `src/MtgDecks.Application/<Recurso>/<Acao><Recurso>.cs` (ex.: `Decks/CriarDeck.cs`) |
| Acesso a dados | interface na Application, implementação na Infrastructure |
| Teste | `tests/MtgDecks.Api.Tests/Endpoints/<Recurso>EndpointsTests.cs` |

## Regras

- **O endpoint é fino:** ele valida o formato da entrada, chama o caso de uso e traduz o resultado para HTTP. Regra de negócio fica no Domain.
- **Validação:** a de formato (campo obrigatório, tamanho) usa a validação nativa do .NET 10 (`builder.Services.AddValidation()` + DataAnnotations nos records). A regra de negócio vem do Domain como erro de domínio.
- **Erros** sempre em ProblemDetails:
  - 400: entrada inválida (`TypedResults.ValidationProblem`);
  - 401: não logado;
  - 403: logado, mas não é o dono;
  - 404: não existe. Deck privado de outra pessoa também responde 404, para não revelar que ele existe;
  - 409: conflito de regra;
  - 422: regra de negócio violada (ex.: 61 cartas num formato de no máximo 60).
- Use `TypedResults` e `Results<Ok<T>, NotFound, ...>` no retorno, para o OpenAPI documentar todas as respostas.
- Documente com `.WithName()`, `.WithTags()` e `.WithSummary()` em português.
- **Autorização:**
  - grupo logado: `.RequireAuthorization()`;
  - dono do recurso: confira com o id do usuário logado (`ClaimTypes.NameIdentifier`), dentro do caso de uso ou numa policy de recurso. Nunca confie num `userId` que vem no corpo ou na rota.
- `CancellationToken` em todo endpoint assíncrono, repassado até o EF Core.
- Nunca devolva entidade do EF direto: sempre um record de resposta.

## Teste de integração (obrigatório)

Use a `ApiFactory` (`WebApplicationFactory<Program>`). Para rotas que tocam no banco, use MySQL no Testcontainers. Cubra no mínimo:

1. o caminho feliz;
2. a entrada inválida (400);
3. a chamada sem login (401), se a rota for protegida;
4. outro usuário tentando mexer no recurso (403/404), se a rota for do dono.

## Ao terminar

- `dotnet build MtgDecks.slnx` e `dotnet test --solution MtgDecks.slnx` verdes.
- Se a rota muda o contrato, diga no PR se é compatível ou se quebra clientes; quebra exige PR correspondente no [mtg-deck-manager-web](https://github.com/RamonFrias/mtg-deck-manager-web) (ADR 0006).
