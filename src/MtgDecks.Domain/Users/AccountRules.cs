using System.Net.Mail;

namespace MtgDecks.Domain.Users;

/// <summary>
/// Regras da conta do usuário (ADR 0007). As mensagens vão direto para a tela, por isso ficam em português.
/// O Identity usa estas regras pelos validadores da Infrastructure; os endpoints as usam antes, para responder 400.
/// </summary>
public static class AccountRules
{
    public const int UserNameMaxLength = 50;
    public const int PasswordMinLength = 8;

    /// <summary>Limite técnico: o hash da senha é caro de propósito, e uma senha enorme vira negação de serviço.</summary>
    public const int PasswordMaxLength = 128;

    /// <summary>Tamanho máximo de um endereço de e-mail (RFC 5321).</summary>
    public const int EmailMaxLength = 254;

    /// <summary>Remove os espaços do começo e do fim. Os do meio continuam valendo.</summary>
    public static string NormalizeUserName(string? userName) => (userName ?? string.Empty).Trim();

    public static string NormalizeEmail(string? email) => (email ?? string.Empty).Trim();

    /// <summary>
    /// Conta caracteres como a pessoa os vê: um emoji vale 1, e não 2 como no <see cref="string.Length"/>.
    /// É a mesma contagem do varchar do MySQL (por code point).
    /// </summary>
    public static int CountCharacters(string value) => value.EnumerateRunes().Count();

    public static IReadOnlyList<string> ValidateUserName(string? userName)
    {
        var name = NormalizeUserName(userName);
        if (name.Length == 0)
        {
            return ["Informe o nome de usuário."];
        }

        return CountCharacters(name) > UserNameMaxLength
            ? [$"O nome de usuário pode ter no máximo {UserNameMaxLength} caracteres."]
            : [];
    }

    /// <summary>
    /// Mínimo de 8 caracteres, com maiúscula, minúscula, número e caractere especial. Usa as categorias do Unicode:
    /// "Ç" é maiúscula e "ç" é letra (não conta como especial).
    /// </summary>
    public static IReadOnlyList<string> ValidatePassword(string? password)
    {
        password ??= string.Empty;
        var errors = new List<string>();

        if (password.Length < PasswordMinLength)
        {
            errors.Add($"A senha precisa ter pelo menos {PasswordMinLength} caracteres.");
        }
        else if (password.Length > PasswordMaxLength)
        {
            errors.Add($"A senha pode ter no máximo {PasswordMaxLength} caracteres.");
        }

        if (!password.Any(char.IsUpper))
        {
            errors.Add("A senha precisa ter pelo menos uma letra maiúscula.");
        }
        if (!password.Any(char.IsLower))
        {
            errors.Add("A senha precisa ter pelo menos uma letra minúscula.");
        }
        if (!password.Any(char.IsDigit))
        {
            errors.Add("A senha precisa ter pelo menos um número.");
        }
        if (password.All(char.IsLetterOrDigit))
        {
            errors.Add("A senha precisa ter pelo menos um caractere especial (por exemplo: ! @ # $ %).");
        }

        return errors;
    }

    public static IReadOnlyList<string> ValidateEmail(string? email)
    {
        var value = NormalizeEmail(email);
        if (value.Length == 0)
        {
            return ["Informe o e-mail."];
        }
        if (value.Length > EmailMaxLength)
        {
            return [$"O e-mail pode ter no máximo {EmailMaxLength} caracteres."];
        }

        // MailAddress aceita "Nome <a@b.com>"; aqui só vale o endereço puro.
        // O domínio precisa ter ponto ("exemplo.com"); "ramon.silva@exemplo" não vale.
        return MailAddress.TryCreate(value, out var address) && address.Address == value && address.Host.Contains('.', StringComparison.Ordinal)
            ? []
            : ["Informe um e-mail válido."];
    }
}
