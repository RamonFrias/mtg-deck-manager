using Microsoft.EntityFrameworkCore;

namespace MtgDecks.Infrastructure.Persistence;

/// <summary>Contexto do EF Core. As tabelas entram nos próximos PRs (Identity no PR 2, decks no PR 3).</summary>
public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
