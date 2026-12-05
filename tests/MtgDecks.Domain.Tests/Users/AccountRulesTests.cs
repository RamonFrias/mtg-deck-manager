using MtgDecks.Domain.Users;

namespace MtgDecks.Domain.Tests.Users;

public class AccountRulesTests
{
    private const string SenhaValida = "Abcdef1!";

    // ---------- nome de usuário ----------

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Nome_vazio_e_recusado(string? nome)
    {
        Assert.Equal(["Informe o nome de usuário."], AccountRules.ValidateUserName(nome));
    }

    [Fact]
    public void Nome_com_50_caracteres_e_aceito_e_com_51_e_recusado()
    {
        Assert.Empty(AccountRules.ValidateUserName(new string('a', 50)));
        Assert.Single(AccountRules.ValidateUserName(new string('a', 51)));
    }

    [Fact]
    public void Espacos_nas_pontas_nao_contam_para_o_limite()
    {
        Assert.Empty(AccountRules.ValidateUserName($"  {new string('a', 50)}  "));
    }

    [Fact]
    public void Emoji_conta_como_um_caractere()
    {
        var cinquentaEmojis = string.Concat(Enumerable.Repeat("🧙", 50));

        Assert.Equal(100, cinquentaEmojis.Length); // no .NET cada emoji ocupa 2 posições
        Assert.Empty(AccountRules.ValidateUserName(cinquentaEmojis));
        Assert.Single(AccountRules.ValidateUserName(cinquentaEmojis + "🧙"));
    }

    [Theory]
    [InlineData("Jace, o Ilusionista")]
    [InlineData("josé_da-silva.99")]
    [InlineData("ニコル・ボーラス")]
    [InlineData("<script>")]
    [InlineData("🐉 dragão 🐉")]
    public void Nome_aceita_qualquer_caractere(string nome)
    {
        Assert.Empty(AccountRules.ValidateUserName(nome));
    }

    [Theory]
    [InlineData("Ana\u200B", "espaço de largura zero no fim")]
    [InlineData("\u200BAna", "espaço de largura zero no começo (o Trim não remove)")]
    [InlineData("A\u200Dna", "zero width joiner fora de emoji")]
    [InlineData("Ana\u00AD", "hífen invisível")]
    [InlineData("Ana\u202Eodnom", "inversão da direção do texto")]
    [InlineData("Ana\tFrias", "tab")]
    [InlineData("Ana\nFrias", "quebra de linha")]
    [InlineData("Ana\u0000", "caractere nulo")]
    [InlineData("Ana\u2028Frias", "separador de linha")]
    [InlineData("\u3164", "letra em branco do Hangul")]
    [InlineData("Ana\u2800", "braille vazio")]
    [InlineData("Ana\uFE0F", "seletor de emoji depois de letra")]
    [InlineData("Ana\u034F", "combining grapheme joiner")]
    [InlineData("Ana\u180B", "seletor de variação mongol")]
    [InlineData("Ana\u17B4", "vogal inerente do Khmer")]
    [InlineData("Ana\U000E0100", "seletor de variação suplementar")]
    [InlineData("Ana\U000E0067", "tag fora de bandeira")]
    [InlineData("Ana\u2065", "código não atribuído")]
    [InlineData("\u0301Ana", "acento combinante solto no começo")]
    [InlineData("Ana \u0301Frias", "acento combinante solto depois de espaço")]
    public void Nome_com_caractere_invisivel_ou_de_controle_e_recusado(string nome, string caso)
    {
        Assert.True(
            AccountRules.ValidateUserName(nome).Contains("O nome de usuário não pode ter caracteres invisíveis ou de controle."),
            caso);
    }

    [Theory]
    [InlineData("\U0001F468\u200D\U0001F469\u200D\U0001F467 família", "família (joiner entre emojis)")]
    [InlineData("\U0001F468\U0001F3FD\u200D\U0001F4BB dev", "profissão com tom de pele antes do joiner")]
    [InlineData("\U0001F469\U0001F3FD\u200D\u2695\uFE0F", "profissional de saúde com tom de pele")]
    [InlineData("\U0001F3F3\uFE0F\u200D\U0001F308", "bandeira do arco-íris")]
    [InlineData("\U0001F3F4\U000E0067\U000E0062\U000E0065\U000E006E\U000E0067\U000E007F", "bandeira da Inglaterra (tags)")]
    [InlineData("\U0001F1E7\U0001F1F7 Brasil", "bandeira de país")]
    [InlineData("Top 1\uFE0F\u20E3", "keycap")]
    [InlineData("\u2764\uFE0F Magic", "coração com seletor de emoji")]
    [InlineData("Jose\u0301", "acento combinante depois de letra (NFD)")]
    [InlineData("José da Silva", "acentos e espaço no meio")]
    [InlineData("Ana\u00A0Frias", "espaço não separável aparece como espaço")]
    public void Emoji_composto_acentos_e_espacos_continuam_valendo(string nome, string caso)
    {
        Assert.True(AccountRules.ValidateUserName(nome).Count == 0, caso);
    }

    [Fact]
    public void Nome_longo_e_com_caractere_invisivel_lista_os_dois_problemas()
    {
        Assert.Equal(2, AccountRules.ValidateUserName(new string('a', 51) + "\u200B").Count);
    }

    [Fact]
    public void Normalizar_o_nome_remove_so_os_espacos_das_pontas()
    {
        Assert.Equal("Ramon Frias", AccountRules.NormalizeUserName("  Ramon Frias \t"));
        Assert.Equal(string.Empty, AccountRules.NormalizeUserName(null));
    }

    // ---------- senha ----------

    [Fact]
    public void Senha_com_8_caracteres_e_todas_as_categorias_e_aceita()
    {
        Assert.Empty(AccountRules.ValidatePassword(SenhaValida));
    }

    [Fact]
    public void Senha_com_7_caracteres_e_recusada()
    {
        Assert.Equal(["A senha precisa ter pelo menos 8 caracteres."], AccountRules.ValidatePassword("Abcde1!"));
    }

    [Fact]
    public void Senha_com_128_caracteres_e_aceita_e_com_129_e_recusada()
    {
        Assert.Empty(AccountRules.ValidatePassword(SenhaValida + new string('a', 120)));
        Assert.Equal(["A senha pode ter no máximo 128 caracteres."], AccountRules.ValidatePassword(SenhaValida + new string('a', 121)));
    }

    [Theory]
    [InlineData("abcdef1!", "maiúscula")]
    [InlineData("ABCDEF1!", "minúscula")]
    [InlineData("Abcdefg!", "número")]
    [InlineData("Abcdefg1", "caractere especial")]
    public void Senha_sem_uma_categoria_e_recusada_dizendo_qual_falta(string senha, string falta)
    {
        var erro = Assert.Single(AccountRules.ValidatePassword(senha));
        Assert.Contains(falta, erro, StringComparison.Ordinal);
    }

    [Fact]
    public void Senha_vazia_lista_todos_os_problemas()
    {
        Assert.Equal(5, AccountRules.ValidatePassword(null).Count);
    }

    [Fact]
    public void Letra_maiuscula_acentuada_conta_como_maiuscula()
    {
        Assert.Empty(AccountRules.ValidatePassword("Çbcdef1!"));
    }

    [Fact]
    public void Letra_acentuada_nao_conta_como_caractere_especial()
    {
        var erro = Assert.Single(AccountRules.ValidatePassword("Abcdeç12"));
        Assert.Contains("caractere especial", erro, StringComparison.Ordinal);
    }

    [Fact]
    public void Espaco_conta_como_caractere_especial()
    {
        Assert.Empty(AccountRules.ValidatePassword("Minha senha 1"));
    }

    // ---------- e-mail ----------

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    public void Email_vazio_e_recusado(string? email)
    {
        Assert.Equal(["Informe o e-mail."], AccountRules.ValidateEmail(email));
    }

    [Theory]
    [InlineData("ramon")]
    [InlineData("ramon@")]
    [InlineData("@exemplo.com")]
    [InlineData("ramon@exemplo")]
    [InlineData("ramon.silva@exemplo")]
    [InlineData("Ramon <ramon@exemplo.com>")]
    public void Email_invalido_e_recusado(string email)
    {
        Assert.Equal(["Informe um e-mail válido."], AccountRules.ValidateEmail(email));
    }

    [Theory]
    [InlineData("jogador@exemplo.com")]
    [InlineData("  Jogador.Um+mtg@exemplo.com.br  ")]
    public void Email_valido_e_aceito(string email)
    {
        Assert.Empty(AccountRules.ValidateEmail(email));
    }

    [Fact]
    public void Email_acima_de_254_caracteres_e_recusado()
    {
        var email = new string('a', 243) + "@exemplo.com"; // 255

        Assert.Equal(["O e-mail pode ter no máximo 254 caracteres."], AccountRules.ValidateEmail(email));
    }
}
