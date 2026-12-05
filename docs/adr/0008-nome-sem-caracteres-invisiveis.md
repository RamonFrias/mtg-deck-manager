# 0008 · Nome de usuário sem caracteres invisíveis

**Status:** aceito · 2026-12-05 · complementa o [0007](0007-regras-de-conta.md)

## Contexto

O ADR 0007 liberou qualquer caractere no nome de usuário. A revisão de código mostrou que isso inclui caracteres que não aparecem na tela: "Ana" seguido de um espaço de largura zero aparece exatamente como "Ana", mas é outra conta. Numa comunidade onde os decks mostram o nome do dono, isso permite se passar por outra pessoa.

## Decisão

O Ramon decidiu recusar os caracteres invisíveis e de controle, mantendo o resto da liberdade: acentos, emoji, espaços no meio e qualquer alfabeto.

**São recusados:**

- a lista oficial do Unicode de caracteres que não aparecem na tela (*Default_Ignorable_Code_Point*): espaço de largura zero, joiners, marcas de direção do texto, hífen invisível, seletores de variação, tags e os preenchimentos em branco do Hangul;
- caracteres de controle (tab, quebra de linha, nulo) e de formatação;
- separadores de linha e parágrafo;
- código ainda não atribuído pelo Unicode;
- o braille vazio, que não está na lista oficial mas aparece em branco;
- acento combinante solto, no começo do nome ou depois de um espaço.

**Exceções, porque formam emojis:**

- o *zero width joiner* entre emojis: família, profissões (inclusive com tom de pele) e a bandeira do arco-íris;
- o seletor de variação depois de emoji, dígito, `#` ou `*` (coração ❤️, keycaps como 1️⃣);
- as tags depois da bandeira preta (bandeiras de Inglaterra, Escócia e País de Gales).

A regra fica em `AccountRules.ValidateUserName`, no Domain, como as outras regras de conta.

## Alternativas

- **Recusar só as categorias de controle e formatação do Unicode:** foi a primeira versão. A revisão mostrou que ela recusava emojis comuns (tom de pele, bandeiras do Reino Unido) e deixava passar invisíveis de outras categorias (seletores de variação, *combining grapheme joiner*).
- **Restringir a letras e números:** resolveria também os homoglifos, mas contraria a decisão de liberdade do ADR 0007.
- **Validar contra a tabela oficial de sequências de emoji:** fecharia o primeiro limite abaixo, mas exige manter uma tabela externa atualizada a cada versão do Unicode.

## Consequências

- Nomes que imitam outros com caracteres invisíveis passam a ser recusados com a mensagem "O nome de usuário não pode ter caracteres invisíveis ou de controle."
- Limites conhecidos:
  - um joiner inútil entre dois emojis quaisquer passa ("😀" + joiner + "😀" aparece como "😀😀");
  - um emoji mais novo que a tabela Unicode do .NET é recusado como "não atribuído" até a atualização do runtime;
  - homoglifos continuam permitidos ("a" latino e "а" cirílico). Se isso virar problema na comunidade, a regra de "nomes confundíveis" do Unicode (TR39) pode entrar depois.
- Contas criadas antes desta regra não são afetadas: ela vale no cadastro. Como ainda não há usuários em produção, não há nomes antigos para revisar.
