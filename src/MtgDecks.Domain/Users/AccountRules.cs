using System.Globalization;
using System.Net.Mail;
using System.Text;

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

        var errors = new List<string>();
        if (CountCharacters(name) > UserNameMaxLength)
        {
            errors.Add($"O nome de usuário pode ter no máximo {UserNameMaxLength} caracteres.");
        }
        if (HasInvisibleCharacter(name))
        {
            errors.Add("O nome de usuário não pode ter caracteres invisíveis ou de controle.");
        }
        return errors;
    }

    // Faixas do Default_Ignorable_Code_Point do Unicode (DerivedCoreProperties.txt): caracteres que não aparecem
    // na tela. Inclui espaço de largura zero, joiners, marcas de direção do texto, hífen invisível, seletores de
    // variação, tags e os preenchimentos em branco do Hangul.
    private static readonly (int First, int Last)[] s_defaultIgnorable =
    [
        (0x00AD, 0x00AD), (0x034F, 0x034F), (0x061C, 0x061C), (0x115F, 0x1160), (0x17B4, 0x17B5),
        (0x180B, 0x180F), (0x200B, 0x200F), (0x202A, 0x202E), (0x2060, 0x206F), (0x3164, 0x3164),
        (0xFE00, 0xFE0F), (0xFEFF, 0xFEFF), (0xFFA0, 0xFFA0), (0xFFF0, 0xFFF8), (0x1BCA0, 0x1BCA3),
        (0x1D173, 0x1D17A), (0xE0000, 0xE0FFF),
    ];

    private const int ZeroWidthJoiner = 0x200D;
    private const int BrailleBlank = 0x2800;     // não é "ignorável", mas aparece em branco
    private const int WavingBlackFlag = 0x1F3F4; // base das bandeiras de Inglaterra, Escócia e País de Gales

    /// <summary>
    /// Caracteres que não aparecem na tela e permitem imitar outro nome ("Ana" + espaço de largura zero parece
    /// "Ana"). Recusa os ignoráveis do Unicode, controle, separadores de linha e parágrafo, código não atribuído,
    /// braille vazio e marca combinante solta (sem letra antes). Acentos, emoji e espaços normais continuam valendo.
    /// Exceções, porque formam emojis: joiner entre emojis (família, profissões, com ou sem tom de pele), seletor de
    /// variação depois de emoji, dígito, # ou * (keycaps) e tags depois da bandeira preta (bandeiras do Reino Unido).
    /// </summary>
    private static bool HasInvisibleCharacter(string name)
    {
        var runes = name.EnumerateRunes().ToArray();
        for (var i = 0; i < runes.Length; i++)
        {
            var rune = runes[i];
            var previous = i > 0 ? runes[i - 1] : (Rune?)null;

            if (rune.Value == ZeroWidthJoiner)
            {
                if (previous is { } p && (IsEmoji(p) || IsVariationSelector(p)) && i + 1 < runes.Length && IsEmoji(runes[i + 1]))
                {
                    continue;
                }
                return true;
            }
            if (IsVariationSelector(rune))
            {
                if (previous is { } p && (IsEmoji(p) || IsKeycapBase(p)))
                {
                    continue;
                }
                return true;
            }
            if (IsTag(rune))
            {
                if (previous is { } p && (p.Value == WavingBlackFlag || IsTag(p)))
                {
                    continue;
                }
                return true;
            }
            if (rune.Value == BrailleBlank || IsDefaultIgnorable(rune))
            {
                return true;
            }

            switch (Rune.GetUnicodeCategory(rune))
            {
                case UnicodeCategory.Control:
                case UnicodeCategory.Format:
                case UnicodeCategory.LineSeparator:
                case UnicodeCategory.ParagraphSeparator:
                case UnicodeCategory.OtherNotAssigned:
                    return true;
                case UnicodeCategory.NonSpacingMark:
                case UnicodeCategory.SpacingCombiningMark:
                case UnicodeCategory.EnclosingMark:
                    // Acento combinante precisa de uma letra (ou emoji, no keycap) antes; solto, é invisível ou flutua.
                    if (previous is null || Rune.IsWhiteSpace(previous.Value))
                    {
                        return true;
                    }
                    break;
            }
        }
        return false;
    }

    private static bool IsDefaultIgnorable(Rune rune) =>
        s_defaultIgnorable.Any(range => rune.Value >= range.First && rune.Value <= range.Last);

    // Emoji "de verdade": símbolo (inclui bandeiras de país e coração) ou modificador de tom de pele.
    private static bool IsEmoji(Rune rune) =>
        Rune.GetUnicodeCategory(rune) == UnicodeCategory.OtherSymbol || rune.Value is >= 0x1F3FB and <= 0x1F3FF;

    // U+FE0E (texto) e U+FE0F (emoji): escolhem como o caractere anterior aparece.
    private static bool IsVariationSelector(Rune rune) => rune.Value is 0xFE0E or 0xFE0F;

    private static bool IsKeycapBase(Rune rune) => rune.Value is (>= '0' and <= '9') or '#' or '*';

    private static bool IsTag(Rune rune) => rune.Value is >= 0xE0020 and <= 0xE007F;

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
