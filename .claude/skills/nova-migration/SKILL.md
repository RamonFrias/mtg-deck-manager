---
name: nova-migration
description: Gera e revisa uma migration do EF Core para o MySQL (nome, SQL gerado, reversão e perda de dados). Use sempre que o modelo do EF mudar.
---

# Nova migration

## Gerar

```bash
dotnet tool restore
dotnet tool run dotnet-ef migrations add <NomeEmPascalCase> \
  --project backend/src/MtgDecks.Infrastructure \
  --startup-project backend/src/MtgDecks.Api \
  --output-dir Persistence/Migrations
```

- **Nome:** diga o que muda, não quando. Ex.: `CriaDecks`, `AdicionaFormatoAoDeck`, `IndiceNomeCarta`.
- **Uma migration por mudança lógica.** Não junte assuntos diferentes.
- O `dotnet ef` precisa da connection string em user-secrets (veja o README). Para gerar o arquivo ele não conecta no banco; para aplicar, conecta.

## Revisar (obrigatório antes de commitar)

1. Leia o `Up` e o `Down` gerados. Confira:
   - nomes de tabela e coluna;
   - tamanhos das strings;
   - nulabilidade;
   - índices;
   - FKs e cascata.
2. Veja o SQL que vai rodar:
   ```bash
   dotnet tool run dotnet-ef migrations script <MigrationAnterior> <NovaMigration> --project backend/src/MtgDecks.Infrastructure --startup-project backend/src/MtgDecks.Api
   ```
3. **Perda de dados:** `DropColumn`, `DropTable`, `AlterColumn` que diminui tamanho ou troca tipo, e `RenameColumn` que o EF interpretou como drop + add. Se aparecer algum, avise o usuário e proponha uma migração em etapas: cria a coluna nova, copia os dados, remove a antiga numa migration futura.
4. **Coluna nova obrigatória em tabela com dados:** precisa de `defaultValue` ou de um preenchimento antes do `NOT NULL`.
5. O `Down` deve desfazer o `Up`.

## Aplicar no banco local

```bash
dotnet tool run dotnet-ef database update --project backend/src/MtgDecks.Infrastructure --startup-project backend/src/MtgDecks.Api
```

## Regras que os hooks garantem

- Migration que já está na `main` não é editada: crie outra com a correção (hook `protect-migrations`).
- O `AppDbContextModelSnapshot.cs` nunca é editado à mão.
- `database drop` e `database update 0` são bloqueados (hook `dangerous-commands`).
- Para desfazer a última migration ainda não mesclada: `dotnet tool run dotnet-ef migrations remove ...` (se ela já foi aplicada no banco local, rode antes `database update <MigrationAnterior>`).
