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
