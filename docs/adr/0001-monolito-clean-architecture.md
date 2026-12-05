# 0001 · Monólito com Clean Architecture enxuta

**Status:** aceito · 2026-12-04

## Contexto

O app é pequeno (usuários, decks, cartas), roda local por enquanto e é mantido por uma pessoa. As regras de negócio (limites por formato, 4 cópias, singleton) são o coração do sistema e precisam de testes fáceis.

## Decisão

Uma API só (monólito), dividida em 4 projetos: Domain, Application, Infrastructure e Api. O Domain não depende de nada; a Application depende só do Domain; Infrastructure e Api ficam nas bordas.

## Alternativas

- **Microsserviços:** isolamento e deploy independente, mas custam rede, mensageria e consistência eventual sem nenhum ganho para este tamanho.
- **Projeto único com pastas:** mais simples, mas nada impede o endpoint de acessar o banco direto ou a regra de negócio vazar para fora do domínio.
- **Vertical slices:** boa opção; ficou para depois porque o domínio de deck é pequeno e coeso.

## Consequências

- As regras do deck são testadas sem banco nem HTTP (testes rápidos).
- Mais arquivos e projetos do que o mínimo necessário: aceitável, pois o projeto também é estudo.
- Se um dia precisar escalar uma parte (ex.: busca da comunidade), as fronteiras já estão desenhadas.
