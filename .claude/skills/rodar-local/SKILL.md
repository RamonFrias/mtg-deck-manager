---
name: rodar-local
description: Sobe o ambiente local da API (MySQL, migrations e API .NET) e confere se está tudo de pé. Use quando o usuário pedir para rodar, testar na mão ou ver o app funcionando.
---

# Rodar local

## 1. MySQL

- **Windows com MySQL instalado:** o serviço é o `MySQL80` (porta 3306). Confira com `sc query MySQL80`. Se estiver parado, peça ao usuário para iniciar; precisa de permissão de administrador.
- **Sem MySQL instalado:** `docker compose up -d` na raiz (porta **3307**). Precisa do `.env`, criado a partir do `.env.example`. O `.env` quem preenche é o usuário; nunca escreva senha nele.

## 2. Connection string

Confira se existe (sem mostrar o valor):

```bash
dotnet user-secrets list --project src/MtgDecks.Api | grep -c "ConnectionStrings:MtgDecks"
```

Se não existir, peça ao usuário para rodar o comando do README com a senha dele. **Nunca** digite, invente ou leia em voz alta a senha.

## 3. Migrations

```bash
dotnet tool restore
dotnet tool run dotnet-ef database update --project src/MtgDecks.Infrastructure --startup-project src/MtgDecks.Api
```

## 4. API

Rode em segundo plano (não bloqueie o terminal): `dotnet run --project src/MtgDecks.Api` → http://localhost:5080 (documentação em `/scalar`).

Para ver as telas, o frontend fica no repositório [mtg-deck-manager-web](https://github.com/RamonFrias/mtg-deck-manager-web), que tem a própria skill `rodar-local`.

## 5. Conferir

- `GET http://localhost:5080/api/health` responde `{"status":"ok"}`.
- Se algo falhar, leia o log do processo antes de tentar de novo:
  - porta ocupada: 5080 ou 5173 já em uso;
  - connection string ausente: a API diz o comando para configurar;
  - MySQL parado.
