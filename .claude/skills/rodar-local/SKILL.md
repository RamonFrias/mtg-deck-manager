---
name: rodar-local
description: Sobe o ambiente local completo (MySQL, migrations, API .NET e frontend Vite) e confere se está tudo de pé. Use quando o usuário pedir para rodar, testar na mão ou ver o app funcionando.
---

# Rodar local

## 1. MySQL

- **Windows com MySQL instalado:** o serviço é o `MySQL80` (porta 3306). Confira com `sc query MySQL80`. Se estiver parado, peça ao usuário para iniciar; precisa de permissão de administrador.
- **Sem MySQL instalado:** `docker compose up -d` na raiz (porta **3307**). Precisa do `.env`, criado a partir do `.env.example`. O `.env` quem preenche é o usuário; nunca escreva senha nele.

## 2. Connection string

Confira se existe (sem mostrar o valor):

```bash
dotnet user-secrets list --project backend/src/MtgDecks.Api | grep -c "ConnectionStrings:MtgDecks"
```

Se não existir, peça ao usuário para rodar o comando do README com a senha dele. **Nunca** digite, invente ou leia em voz alta a senha.

## 3. Migrations

```bash
dotnet tool restore
dotnet tool run dotnet-ef database update --project backend/src/MtgDecks.Infrastructure --startup-project backend/src/MtgDecks.Api
```

## 4. API e frontend

Rode cada um em segundo plano (não bloqueie o terminal):

- API: `dotnet run --project backend/src/MtgDecks.Api` → http://localhost:5080 (documentação em `/scalar`).
- Front: `npm run dev` em `frontend/` (rode `npm install` antes, se faltar `node_modules`) → http://localhost:5173.

No app desktop, prefira o `preview_start` com uma configuração em `.claude/launch.json` para o front, e abra no navegador embutido.

## 5. Conferir

- `GET http://localhost:5080/api/health` responde `{"status":"ok"}`.
- A página inicial em http://localhost:5173 mostra "API no ar".
- Se algo falhar, leia o log do processo antes de tentar de novo:
  - porta ocupada: 5080 ou 5173 já em uso;
  - connection string ausente: a API diz o comando para configurar;
  - MySQL parado.
