# 0002 · MySQL com o provider oficial da Oracle

**Status:** aceito · 2026-12-04

## Contexto

O banco é MySQL 8 local. O EF Core precisa de um provider para MySQL. Os dois conhecidos são o Pomelo (comunitário, o mais usado) e o `MySql.EntityFrameworkCore` (oficial da Oracle). O projeto usa .NET 10 e EF Core 10.

## Decisão

Usar o `MySql.EntityFrameworkCore` (10.0.x). Em dezembro de 2026 o Pomelo ainda não publicou versão estável para o EF Core 10 (a última é a 9.0.0).

## Alternativas

- **Pomelo 9 com EF Core 9:** obrigaria a ficar uma versão atrás no EF Core só por causa do provider.
- **Esperar o Pomelo 10:** trava o projeto.

## Consequências

- Mantém tudo na linha 10 (.NET, EF Core, provider).
- A configuração usa `UseMySQL` (com "SQL" maiúsculo, diferente do Pomelo).
- Quando o Pomelo 10 sair, a troca é pequena (pacote e chamada `UseMySql`), mas exige revisar as migrations geradas.
