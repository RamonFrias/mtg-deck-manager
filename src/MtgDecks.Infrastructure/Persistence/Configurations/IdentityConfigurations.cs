using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MtgDecks.Infrastructure.Identity;
using MySql.EntityFrameworkCore.Extensions;

namespace MtgDecks.Infrastructure.Persistence.Configurations;

// Ajustes sobre o modelo padrão do Identity: nomes de tabela no padrão do projeto (plural, sem o prefixo AspNet)
// e e-mail único também no banco.

internal sealed class AppUserConfiguration : IEntityTypeConfiguration<AppUser>
{
    public void Configure(EntityTypeBuilder<AppUser> builder)
    {
        builder.ToTable("Users");

        // O Identity cria esse índice sem unicidade e confere o e-mail duplicado só no código; com o índice único,
        // dois cadastros simultâneos com o mesmo e-mail não passam (ADR 0007).
        builder.HasIndex(u => u.NormalizedEmail).HasDatabaseName("EmailIndex").IsUnique();

        // A collation padrão do MySQL 8 (utf8mb4_0900_ai_ci) ignora acentos: "JOSE" e "JOSÉ" seriam o mesmo nome.
        // ForMySQLHasCollation é do provider da Oracle, que ignora o UseCollation genérico do EF na hora de gerar o SQL.
        // Nas colunas normalizadas a comparação é binária; quem ignora maiúsculas é o Identity, que já grava
        // esses valores em maiúsculas (ADR 0007).
        builder.Property(u => u.NormalizedUserName).ForMySQLHasCollation(BinaryCollation);
        builder.Property(u => u.NormalizedEmail).ForMySQLHasCollation(BinaryCollation);
    }

    private const string BinaryCollation = "utf8mb4_0900_bin";
}

internal sealed class UserClaimConfiguration : IEntityTypeConfiguration<IdentityUserClaim<Guid>>
{
    public void Configure(EntityTypeBuilder<IdentityUserClaim<Guid>> builder) => builder.ToTable("UserClaims");
}

internal sealed class UserLoginConfiguration : IEntityTypeConfiguration<IdentityUserLogin<Guid>>
{
    public void Configure(EntityTypeBuilder<IdentityUserLogin<Guid>> builder) => builder.ToTable("UserLogins");
}

internal sealed class UserTokenConfiguration : IEntityTypeConfiguration<IdentityUserToken<Guid>>
{
    public void Configure(EntityTypeBuilder<IdentityUserToken<Guid>> builder) => builder.ToTable("UserTokens");
}
