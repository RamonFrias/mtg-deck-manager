# MTG Deck Manager

Aplicação web para cadastrar seus decks de Magic: The Gathering, lembrar o que tem em cada um e, em breve, compartilhar com a sua comunidade para todo mundo ver os decks de todo mundo.

> Projeto em construção. Veja o [roadmap](#roadmap).

## Stack

| Camada | Tecnologia |
|---|---|
| API | ASP.NET Core 10 (Minimal APIs), OpenAPI + Scalar |
| Dados | EF Core 10 + MySQL 8 (provider oficial `MySql.EntityFrameworkCore`) |
| Autenticação | ASP.NET Core Identity, login por nome de usuário, cookie HttpOnly |
| Web | React 19, Vite, TypeScript, React Router, TanStack Query, React Hook Form + Zod, Tailwind |
| Testes | xUnit v3 e WebApplicationFactory (backend; testes com MySQL via Testcontainers entram com as tabelas) · Vitest + Testing Library (web) |
| CI | GitHub Actions |

As decisões e o porquê de cada uma estão em [docs/adr](docs/adr).

## Estrutura

```
backend/
  src/
    MtgDecks.Domain          regras de negócio (deck, formatos, limites)
    MtgDecks.Application     casos de uso
    MtgDecks.Infrastructure  EF Core, MySQL, Identity, Scryfall
    MtgDecks.Api             endpoints HTTP
  tests/
frontend/                    app React
docs/adr/                    decisões de arquitetura
docker-compose.yml           MySQL opcional
```

## Rodando localmente

Pré-requisitos: [.NET SDK 10](https://dotnet.microsoft.com/download), [Node 24](https://nodejs.org) e MySQL 8 (instalado ou pelo Docker).

### 1. Banco de dados

Com MySQL instalado, crie o banco e um usuário:

```sql
CREATE DATABASE mtgdecks;
CREATE USER 'mtgdecks'@'localhost' IDENTIFIED BY '<uma senha>';
GRANT ALL PRIVILEGES ON mtgdecks.* TO 'mtgdecks'@'localhost';
```

Ou suba pelo Docker (porta 3307): copie `.env.example` para `.env`, preencha as senhas e rode `docker compose up -d`.

### 2. Connection string (fica fora do Git)

```bash
dotnet user-secrets set "ConnectionStrings:MtgDecks" "Server=localhost;Port=3306;Database=mtgdecks;User=mtgdecks;Password=<sua senha>" --project backend/src/MtgDecks.Api
```

### 3. API

```bash
dotnet tool restore
dotnet run --project backend/src/MtgDecks.Api
```

A API sobe em http://localhost:5080. A documentação interativa fica em http://localhost:5080/scalar.

### 4. Web

```bash
cd frontend
npm install
npm run dev
```

Abra http://localhost:5173. O Vite repassa as chamadas `/api` para a API.

### Testes

```bash
dotnet test --solution backend/MtgDecks.slnx
cd frontend && npm test
```

## Roadmap

- [x] Fundação: solução .NET, app React, CI
- [ ] Autenticação: cadastro, login e logout por nome de usuário
- [ ] Decks (API): criar, editar, excluir e ver; formatos com regras de limite; deck público ou privado
- [ ] Decks (web): telas de lista, edição e visualização, com autocomplete de cartas pela Scryfall
- [ ] Comunidade: ver os decks públicos de outros jogadores
- [ ] Importar e exportar lista no formato do MTG Arena

## Contribuindo

Toda mudança entra por pull request na `main`, com o CI verde. Mensagens de commit seguem [Conventional Commits](https://www.conventionalcommits.org/pt-br/).

## Aviso legal

MTG Deck Manager é um projeto de fãs, sem vínculo com a Wizards of the Coast. Magic: The Gathering é marca registrada da Wizards of the Coast LLC. Dados de cartas fornecidos pela [Scryfall](https://scryfall.com).

## Licença

[MIT](LICENSE)
