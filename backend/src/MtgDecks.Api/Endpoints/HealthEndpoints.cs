namespace MtgDecks.Api.Endpoints;

internal static class HealthEndpoints
{
    public sealed record HealthResponse(string Status, string Version);

    public static IEndpointRouteBuilder MapHealthEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/health", () => TypedResults.Ok(new HealthResponse("ok", "0.1.0")))
            .WithName("Health")
            .WithTags("Health")
            .WithSummary("Indica se a API está no ar.");
        return app;
    }
}
