namespace MtgDecks.Domain.Decks;

/// <summary>
/// Cores de um deck, combináveis (ex.: Azul | Preto). Nenhuma cor marcada = deck incolor.
/// Guardado como um inteiro só no banco; a ordem segue a convenção WUBRG do Magic.
/// </summary>
[Flags]
public enum DeckColors
{
    Colorless = 0,
    White = 1,
    Blue = 2,
    Black = 4,
    Red = 8,
    Green = 16,
}
