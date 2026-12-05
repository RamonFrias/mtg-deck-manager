---
name: novo-formato
description: Adiciona ou altera um formato de deck de Magic (Standard, Pauper, Commander...) com suas regras de limite (mínimo/máximo do deck, sideboard, cópias, singleton, legalidade) e os testes de borda. Use quando o assunto for regra de formato.
---

# Novo formato

As regras de cada formato vivem no Domain, num só lugar. A lista de formatos e os números precisam bater com a decisão registrada em `docs/adr/0005-regras-por-formato.md` (ou no ADR que o substituir). Se esse ADR ainda não existir, ou a regra não estiver nele, pergunte ao Ramon antes de implementar e registre a resposta num ADR (skill `adr`).

## Modelo

`backend/src/MtgDecks.Domain/Formats/`:

- `DeckFormat` (enum com valores explícitos, gravado como `int`).
- `FormatRules` (record): o que cada formato permite.
  - `MinMainDeck`: mínimo de cartas no deck principal.
  - `MaxMainDeck`: máximo do deck principal (`null` = sem máximo).
  - `MaxSideboard`: máximo do sideboard (`0` = não tem sideboard).
  - `MaxCopies`: cópias por carta (`null` = sem limite).
  - `Singleton`: só 1 cópia de cada carta, salvo básicos.
  - `HasCommander`: o formato tem comandante.
  - `ScryfallLegalityKey`: chave em `legalities` da Scryfall (`standard`, `pauper`, `commander`...); `null` = não valida legalidade.
- `FormatCatalog`: mapa `DeckFormat → FormatRules`. É a única fonte das regras.
- A validação do deck usa as regras do formato e devolve **todos** os problemas de uma vez, não só o primeiro.

## Regras gerais do Magic

- **Terrenos básicos** não contam para o limite de cópias: Plains, Island, Swamp, Mountain, Forest, Wastes e as versões Snow-Covered. Identifique pelo `type_line` da Scryfall com "Basic", não por lista fixa de nomes.
- **Cartas que permitem qualquer número de cópias** (ex.: Relentless Rats, Persistent Petitioners): o texto da carta diz "A deck can have any number of cards named". Trate como exceção ao limite de cópias.
- **Bloqueia ou avisa (ADR 0005):** passar de um máximo (deck, sideboard, cópias, singleton) é erro e impede salvar. Ficar abaixo do mínimo e as validações que dependem da Scryfall (legalidade, só comuns no Pauper, identidade de cor no Commander) viram avisos: o deck salva e a resposta traz a lista de alertas.

## Passo a passo

1. **Teste primeiro** (`backend/tests/MtgDecks.Domain.Tests/Formats/<Formato>Tests.cs`), cobrindo as bordas:
   - deck principal: no mínimo − 1, no mínimo e, se houver máximo, no máximo e no máximo + 1;
   - sideboard: o máximo e o máximo + 1; se o formato não tem sideboard, 1 carta já é erro;
   - cópias: o limite e o limite + 1 de uma carta comum; básicos acima do limite (permitido);
   - singleton: 2 cópias de uma carta não básica (erro);
   - Commander: sem comandante e com mais de um (salvo regras de parceiro, se decidido).
2. Adicione o valor no `DeckFormat` e as regras no `FormatCatalog`.
3. Rode os testes do Domain.
4. Se precisar de coluna nova, siga a skill `nova-migration`.
5. **Front:** adicione o formato no seletor do editor de deck e nos contadores (os limites vêm da API, por exemplo de um endpoint `/api/formats`; não duplique os números no front).
6. **Documentação:**
   - atualize a tabela de formatos no ADR de formatos (crie-o se ainda não existir; se a regra mudou, crie um ADR que substitua o anterior);
   - atualize o CLAUDE.md se a mudança for estrutural.
