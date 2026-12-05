using Microsoft.AspNetCore.Identity;

namespace MtgDecks.Infrastructure.Identity;

/// <summary>
/// Usuário do Identity. Fica na Infrastructure porque é um detalhe do framework: o Domain conhece o usuário
/// só pelo id (os decks vão guardar o OwnerId, sem navegação para cá).
/// </summary>
public sealed class AppUser : IdentityUser<Guid>
{
    public AppUser()
    {
        // Guid v7: ordenável pelo tempo, o que deixa o índice da chave primária mais compacto.
        Id = Guid.CreateVersion7();
    }
}
