using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using MtgDecks.Infrastructure.Identity;
using MtgDecks.Infrastructure.Persistence;

namespace MtgDecks.Infrastructure;

public static class DependencyInjection
{
    public const string ConnectionStringName = "MtgDecks";
    public const string AuthCookieName = "mtgdecks.auth";

    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString(ConnectionStringName)
            ?? throw new InvalidOperationException(
                $"Connection string '{ConnectionStringName}' não configurada. Rode " +
                $"dotnet user-secrets set \"ConnectionStrings:{ConnectionStringName}\" \"<connection string>\" " +
                "--project src/MtgDecks.Api (passo a passo no README).");

        services.AddDbContext<AppDbContext>(options => options.UseMySQL(connectionString));
        services.AddAccounts();
        return services;
    }

    /// <summary>Identity com login por nome de usuário e cookie HttpOnly (ADR 0003), com as regras do ADR 0007.</summary>
    private static void AddAccounts(this IServiceCollection services)
    {
        services.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies();
        services.AddAuthorization();

        services
            .AddIdentityCore<AppUser>(options =>
            {
                // Qualquer caractere no nome (string vazia = sem restrição); tamanho e espaços: AccountRulesUserValidator.
                options.User.AllowedUserNameCharacters = string.Empty;
                options.User.RequireUniqueEmail = true;

                // Padrão do Identity, explícito porque é regra decidida (ADR 0007).
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
                options.Lockout.AllowedForNewUsers = true;

                options.SignIn.RequireConfirmedAccount = false;
                options.SignIn.RequireConfirmedEmail = false;
            })
            .AddEntityFrameworkStores<AppDbContext>()
            .AddSignInManager()
            .AddErrorDescriber<PortugueseIdentityErrorDescriber>()
            .AddUserValidator<AccountRulesUserValidator>();

        // A regra de senha é a do Domain; o validador padrão do Identity só entende ASCII (ver AccountRulesPasswordValidator).
        services.RemoveAll<IPasswordValidator<AppUser>>();
        services.AddScoped<IPasswordValidator<AppUser>, AccountRulesPasswordValidator>();

        services.ConfigureApplicationCookie(options =>
        {
            options.Cookie.Name = AuthCookieName;
            options.Cookie.HttpOnly = true;
            options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
            options.Cookie.SameSite = SameSiteMode.Strict;
            options.ExpireTimeSpan = TimeSpan.FromDays(14);
            options.SlidingExpiration = true;

            // API: sem login responde 401 e sem permissão 403, em vez de redirecionar para uma página de login.
            options.Events.OnRedirectToLogin = context =>
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                return Task.CompletedTask;
            };
            options.Events.OnRedirectToAccessDenied = context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                return Task.CompletedTask;
            };
        });

        services.AddScoped<AccountService>();
    }
}
