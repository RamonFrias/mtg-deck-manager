using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using MtgDecks.Infrastructure.Persistence;

namespace MtgDecks.Infrastructure;

public static class DependencyInjection
{
    public const string ConnectionStringName = "MtgDecks";

    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString(ConnectionStringName)
            ?? throw new InvalidOperationException(
                $"Connection string '{ConnectionStringName}' não configurada. Rode " +
                $"dotnet user-secrets set \"ConnectionStrings:{ConnectionStringName}\" \"<connection string>\" " +
                "--project backend/src/MtgDecks.Api (passo a passo no README).");

        services.AddDbContext<AppDbContext>(options => options.UseMySQL(connectionString));
        return services;
    }
}
