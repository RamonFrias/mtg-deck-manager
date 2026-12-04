using MtgDecks.Domain.Decks;

namespace MtgDecks.Domain.Tests.Decks;

public class DeckColorsTests
{
    [Fact]
    public void Nenhuma_cor_marcada_significa_incolor()
    {
        Assert.Equal(DeckColors.Colorless, default);
    }

    [Fact]
    public void Cores_podem_ser_combinadas()
    {
        var dimir = DeckColors.Blue | DeckColors.Black;

        Assert.True(dimir.HasFlag(DeckColors.Blue));
        Assert.True(dimir.HasFlag(DeckColors.Black));
        Assert.False(dimir.HasFlag(DeckColors.Green));
    }

    [Fact]
    public void Existem_as_cinco_cores_do_Magic()
    {
        var cores = Enum.GetValues<DeckColors>().Where(c => c != DeckColors.Colorless);

        Assert.Equal(5, cores.Count());
    }
}
