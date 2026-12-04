---
name: adr
description: Registra uma decisão de arquitetura (ADR) em docs/adr com contexto, decisão, alternativas e consequências, e atualiza o índice. Use quando uma escolha técnica ou regra de negócio estrutural for tomada ou mudar.
---

# ADR

## Quando registrar

- Escolha de tecnologia, biblioteca ou provider (ex.: provider do MySQL).
- Padrão que o código todo segue (ex.: como autorização por dono funciona).
- Regra de negócio estrutural decidida pelo Ramon (ex.: regras de cada formato de deck).
- Mudança de uma decisão anterior.

Não precisa de ADR para detalhe de implementação que se resolve no próprio código.

## Como

1. Próximo número: veja o maior em `docs/adr/` e some 1 (4 dígitos: `0005`).
2. Arquivo: `docs/adr/<número>-<titulo-em-kebab-case>.md`.
3. Modelo:

```markdown
# <número> · <Título curto da decisão>

**Status:** aceito · <AAAA-MM-DD>

## Contexto

O problema, as restrições e o que motivou a decisão.

## Decisão

O que foi decidido, de forma direta.

## Alternativas

- **<Alternativa>:** o que ganharia e por que não foi escolhida.

## Consequências

- O que fica melhor, o que fica pior, e o que fazer se a decisão precisar mudar.
```

4. Atualize a tabela em `docs/adr/README.md`.
5. **ADR aceito não é reescrito.** Se a decisão mudou, crie um novo e marque o antigo como `**Status:** substituído pelo [<número>](<arquivo>)`.
6. Decisão de regra de negócio: confirme com o Ramon antes de marcar como aceita.
