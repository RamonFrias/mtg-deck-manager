---
name: nova-entidade
description: Cria ou altera uma entidade de domínio com suas regras, a configuração do EF Core para MySQL e a migration. Use ao adicionar conceitos como Deck, DeckCard ou campos novos neles.
---

# Nova entidade

## 1. Domain primeiro, com teste

Local: `backend/src/MtgDecks.Domain/<Agregado>/` e os testes em `backend/tests/MtgDecks.Domain.Tests/<Agregado>/`.

- **Construtores e setters:** construtor privado, mais uma fábrica estática (`Deck.Criar(...)`) que valida tudo. Setters `private set`; quem muda o estado são métodos com nome de negócio (`TrocarCartas`, `Renomear`).
- **Invariantes dentro da entidade:** a entidade nunca existe em estado inválido. Exemplo: a soma das cartas do deck principal respeita o formato, e cada carta tem no máximo 4 cópias, salvo básicos.
- **Erros de domínio:** uma exceção própria (`DomainException`) ou um `Result`, com mensagem em português que possa ir para o usuário.
- **Coleções:** expostas como `IReadOnlyCollection<T>`, com lista privada por trás.
- **Ids:** `Guid` (gerado no Domain com `Guid.CreateVersion7()`, que é ordenável e bom para índice).
- **Sem dependências:** nenhuma referência a EF Core, ASP.NET ou outro pacote no Domain.

Escreva os testes antes ou junto. Cubra o caminho feliz e as bordas: 0, 1, o limite exato e o limite + 1.

## 2. Configuração do EF Core

Local: `backend/src/MtgDecks.Infrastructure/Persistence/Configurations/<Entidade>Configuration.cs`, implementando `IEntityTypeConfiguration<T>` (o `AppDbContext` aplica tudo por assembly).

- Nome da tabela no plural (`Decks`, `DeckCards`).
- `HasMaxLength` em toda string. MySQL com `utf8mb4` tem limite de índice: strings indexadas com no máximo 191 a 255 caracteres.
- Enum `[Flags]` (`DeckColors`) gravado como `int`. Os outros enums também como `int`, com valores explícitos no enum.
- Coleção privada: `builder.Navigation(x => x.Cartas).UsePropertyAccessMode(PropertyAccessMode.Field)`.
- Exclusão em cascata só de pai para filho do mesmo agregado (Deck → DeckCard).
- Índices para as buscas que o app faz (ex.: `OwnerId`, `(DeckId, NomeCarta, Zona)` único).
- Datas em UTC (`DateTime` com `DateTimeKind.Utc`, ou `DateTimeOffset`).

Adicione o `DbSet<T>` no `AppDbContext` só se a Application precisar consultar a entidade direto.

## 3. Migration

Siga a skill `nova-migration`.

## 4. Conferir

- `dotnet build backend/MtgDecks.slnx` e `dotnet test --solution backend/MtgDecks.slnx` verdes.
- Se a entidade mudou uma decisão de modelagem (ex.: como as cores são guardadas), registre um ADR (skill `adr`).
