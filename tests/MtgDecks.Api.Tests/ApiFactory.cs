using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace MtgDecks.Api.Tests;

/// <summary>Sobe a API em memória. A connection string é fictícia: os testes daqui não tocam no banco.</summary>
public sealed class ApiFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:MtgDecks", "Server=localhost;Database=mtgdecks_tests;User=test");
    }
}
