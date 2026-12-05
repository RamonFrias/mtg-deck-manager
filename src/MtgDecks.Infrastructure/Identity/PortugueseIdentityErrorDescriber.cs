using Microsoft.AspNetCore.Identity;

namespace MtgDecks.Infrastructure.Identity;

/// <summary>
/// Mensagens do Identity em português, só as que podem chegar ao usuário neste app. As regras de nome e senha
/// já vêm em português do Domain (validadores próprios).
/// </summary>
internal sealed class PortugueseIdentityErrorDescriber : IdentityErrorDescriber
{
    public override IdentityError DefaultError() =>
        new() { Code = nameof(DefaultError), Description = "Não foi possível concluir a operação. Tente de novo." };

    public override IdentityError ConcurrencyFailure() =>
        new() { Code = nameof(ConcurrencyFailure), Description = "Os dados foram alterados por outra operação. Tente de novo." };

    public override IdentityError DuplicateUserName(string userName) =>
        new() { Code = nameof(DuplicateUserName), Description = "Esse nome de usuário já está em uso." };

    public override IdentityError DuplicateEmail(string email) =>
        new() { Code = nameof(DuplicateEmail), Description = "Esse e-mail já está cadastrado." };

    public override IdentityError InvalidUserName(string? userName) =>
        new() { Code = nameof(InvalidUserName), Description = "Informe o nome de usuário." };

    public override IdentityError InvalidEmail(string? email) =>
        new() { Code = nameof(InvalidEmail), Description = "Informe um e-mail válido." };
}
