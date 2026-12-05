using Microsoft.AspNetCore.Identity;
using MtgDecks.Domain.Users;

namespace MtgDecks.Infrastructure.Identity;

/// <summary>
/// Aplica as regras do nome de usuário do Domain (ADR 0007) dentro do Identity. Roda junto com o validador
/// padrão, que continua cuidando da unicidade do nome e do e-mail.
/// </summary>
internal sealed class AccountRulesUserValidator : IUserValidator<AppUser>
{
    public const string ErrorCode = "UserNameRules";

    public Task<IdentityResult> ValidateAsync(UserManager<AppUser> manager, AppUser user)
    {
        var errors = AccountRules.ValidateUserName(user.UserName).ToList();
        if (errors.Count == 0 && user.UserName != AccountRules.NormalizeUserName(user.UserName))
        {
            errors.Add("O nome de usuário não pode começar nem terminar com espaço.");
        }

        return Task.FromResult(ToResult(ErrorCode, errors));
    }

    internal static IdentityResult ToResult(string code, IReadOnlyCollection<string> errors) =>
        errors.Count == 0
            ? IdentityResult.Success
            : IdentityResult.Failed([.. errors.Select(e => new IdentityError { Code = code, Description = e })]);
}

/// <summary>
/// Substitui o validador de senha padrão do Identity, que só reconhece A–Z, a–z e 0–9 (recusaria "Ç" como
/// maiúscula e aceitaria "ç" como caractere especial). A regra fica no Domain.
/// </summary>
internal sealed class AccountRulesPasswordValidator : IPasswordValidator<AppUser>
{
    public const string ErrorCode = "PasswordRules";

    public Task<IdentityResult> ValidateAsync(UserManager<AppUser> manager, AppUser user, string? password) =>
        Task.FromResult(AccountRulesUserValidator.ToResult(ErrorCode, AccountRules.ValidatePassword(password)));
}
