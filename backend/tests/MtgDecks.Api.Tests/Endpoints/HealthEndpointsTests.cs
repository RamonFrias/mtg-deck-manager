using System.Net;
using System.Net.Http.Json;

namespace MtgDecks.Api.Tests.Endpoints;

public class HealthEndpointsTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private sealed record HealthResponse(string Status, string Version);

    [Fact]
    public async Task Health_responde_ok()
    {
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/health", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<HealthResponse>(TestContext.Current.CancellationToken);
        Assert.Equal("ok", body?.Status);
    }
}
