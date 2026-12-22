# Morning Bean — QR Menu Platform

QR menu and ordering platform for small coffee shops in Cambodia (Khmer UI).
See [PROPOSAL.md](PROPOSAL.md) for the product overview.

## Structure

```
coffeeshopfree/
├── docker-compose.yml       the whole stack: PostgreSQL 18 + API + nightly DB backup + 3 frontends
├── .env.example             settings (template, safe to share)
├── .env                     your real settings (copy of .env.example; never commit)
├── backend/                 Spring Boot 3.5 API (Java 17, PostgreSQL, Flyway, JWT)
│   └── Dockerfile           builds the API image
├── frontend/                npm workspaces
│   ├── Dockerfile           builds one frontend image (APP=client|shop|admin)
│   ├── apps/client/         Customer menu        → http://localhost:3000/{slug}
│   ├── apps/shop/           Shop-owner dashboard → http://localhost:3001
│   ├── apps/admin/          Platform admin       → http://localhost:3002
│   └── packages/ui/         Shared theme, types, API client, components
├── database/                schema.sql (PostgreSQL) + DATABASE.md (analysis)
├── docs/API.md              REST API contract (source of truth)
└── stitch_morning_bean_khmer_menu/   Original screen designs
```

## Run locally

Requirements: Docker Desktop and Node 20+. Java 17 and Maven 3.9 are only needed if you run the backend without Docker.

**Everything in Docker** (from the project root; one file runs the backend and all 3 frontends):

```bash
docker compose up -d --build         # PostgreSQL 18 + Spring Boot + backups + 3 Next.js apps; dev seed data on first run
docker compose ps                    # see what is running
docker compose down                  # stop everything (data is kept)
```

**Working on the code** (hot reload):

```bash
# 1. Database (+ API) in Docker, from the project root
docker compose up -d postgres backend db-backup
#    …or, to work on backend code: only the database in Docker, API with Maven
#    docker compose up -d postgres
#    cd backend && mvn spring-boot:run

# 2. Frontends (new terminal)
cd frontend
npm install
npm run dev                          # starts all 3 apps (or dev:client / dev:shop / dev:admin)
```

Settings live in `.env` in the project root (template: `.env.example`). If port 8080 or 5432 is already used on your computer, set `API_PORT` / `DB_PORT` there. If you change `API_PORT`, also set `NEXT_PUBLIC_API_URL` (in `.env` for Docker, in the frontends' `.env.local` for `npm run dev`).

### Demo logins (dev seed)

| App | URL | Login |
|---|---|---|
| Customer menu | http://localhost:3000/morningbean | no login |
| Shop owner | http://localhost:3001/login | phone `012345678` / password `123456` |
| Admin | http://localhost:3002/login | `admin@morningbean.local` / `Admin@123` (2FA off, leave the code empty) |
| API docs (Swagger) | http://localhost:8080/swagger-ui.html | use **Authorize** with a token from a login endpoint |

## Authentication

- Shop owners and admins log in with **JWT** (HS256). Shop tokens last 7 days and admin tokens 12 hours. The token is sent as `Authorization: Bearer …`.
- Roles: `SHOP` can use `/api/shop/**` and `/api/admin/**` requires `ADMIN`. Customer endpoints (`/api/public/**`) need no login.
- Admin login also checks a 6-digit TOTP code when 2FA is turned on for that admin.

## Configuration

| Variable | Default | Used by |
|---|---|---|
| `DB_URL` / `DB_USER` / `DB_PASSWORD` | local docker values | backend |
| `JWT_SECRET` | dev-only value; **change in production** | backend |
| `TELEGRAM_BOT_TOKEN` | empty (messages are only logged) | backend |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8080/api` | all 3 frontends (`.env.local`) |

More detail: [backend/README.md](backend/README.md), [docs/API.md](docs/API.md), [database/DATABASE.md](database/DATABASE.md).
