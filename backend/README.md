# Morning Bean API (Spring Boot)

REST backend for the Morning Bean QR-menu platform. One API serves all three websites: the customer menu, the shop-owner dashboard and the admin panel.
It implements the contract in [docs/API.md](../docs/API.md).

| | |
|---|---|
| Framework | Spring Boot 3.5.16 (Web, Data JPA, Validation, Security, Actuator) |
| Language | Java 17 |
| Database | PostgreSQL 18 (14+ works) with Flyway 11.20 migrations |
| Auth | JWT (HS256, jjwt 0.13), BCrypt passwords, TOTP 2FA for admins |
| API docs | springdoc-openapi 2.8 (Swagger UI, OpenAPI 3) |
| Build | Maven 3.9+, Docker (multi-stage image) |

---

## 1. Quick start

There are two ways to run the backend:

| | Option A: everything in Docker | Option B: Maven + Docker database |
|---|---|---|
| Good for | Just running the API (demo, frontend work) | Changing backend code |
| Needs | Docker Desktop only | JDK 17+, Maven 3.9+, and Docker or a local PostgreSQL |

### Option A: run with Docker (no Java needed)

One `docker-compose.yml` in the **project root** runs the whole stack: the database, the API, backups and the 3 frontends. Settings come from `backend/.env` and `frontend/.env`; copy each folder's `.env.example` to `.env` once. Run the commands from the project root, and pass both settings files to every `docker compose up` / `down` / `build` (the short commands in the tables below leave them out for readability):

```bash
docker compose --env-file backend/.env --env-file frontend/.env up -d --build      # build all images, start everything
docker compose --env-file backend/.env --env-file frontend/.env up -d --build postgres backend db-backup   # only the backend part
docker compose ps                 # postgres + backend should become "healthy" (the API needs about 30 s)
docker compose logs -f backend    # follow the API logs
```

The API is then at **http://localhost:8081/api** and Swagger at http://localhost:8081/swagger-ui.html.

| Command | What it does |
|---|---|
| `docker compose up -d --build` | Rebuild after code changes and restart |
| `docker compose stop` / `start` | Stop or start without removing anything |
| `docker compose down` | Remove the containers; the data volumes are kept |
| `docker compose down -v` | Remove the containers **and delete** the database and uploads (fresh demo data on the next start) |
| `docker compose exec postgres psql -U morningbean -d morning_bean` | Open a SQL shell |

How it is built (`backend/Dockerfile`, multi-stage):
1. **Build stage** (`maven:3.9.9-eclipse-temurin-17`): downloads the dependencies (cached), then runs `mvn package`.
2. **Run stage** (`eclipse-temurin:17-jre-jammy`): only the jar. It runs as a non-root user `app`, stores uploads in the volume `/app/uploads`, and has a health check on `/actuator/health`.

The first build takes several minutes because it downloads Maven and the dependencies. Later builds reuse the cache and take under a minute.

**Settings:** `backend/.env` holds the backend settings (a copy of `backend/.env.example` with the local development values). Change values there, for example `JWT_SECRET`, `APP_ENCRYPTION_KEY`, or `API_PORT` / `DB_PORT` if 8081 or 5432 is already used on your computer. The frontend's settings (API address, site ports) are in `frontend/.env`.

| Service | Image | Host port | Volume |
|---|---|---|---|
| `postgres` | `postgres:18-alpine` | `127.0.0.1:${DB_PORT:-5432}` (this machine only) | `morning_bean_pgdata` → `/var/lib/postgresql` |
| `backend` | `morning-bean-api:latest` (built from `backend/`) | `${API_PORT:-8081}` | `morning_bean_uploads` → `/app/uploads` |
| `db-backup` | `postgres:18-alpine` | none | `morning_bean_backups` → `/backups` |
| `client` / `shop` / `admin` | `morning-bean-<app>:latest` (built from `frontend/`) | none (behind `proxy`) | none |
| `proxy` | `nginx:1.29-alpine` | `${FRONTEND_PORT:-3000}`: `/shop` → shop, `/admin` → admin, everything else → client | none |

Inside Docker, the API reaches the database at `postgres:5432` (the service name), not `localhost`.

**Running it for real:**
- **Backups:** `db-backup` makes a gzip `pg_dump` at start-up and every night at `BACKUP_HOUR` (default 03:00 Phnom Penh time), and keeps `BACKUP_KEEP_DAYS` (default 14) days. List them with `docker compose exec db-backup ls -lh /backups`. Restore: `docker compose exec -T postgres sh -c 'gunzip -c /backups/<file>.sql.gz | psql -U "$POSTGRES_USER" -d morning_bean'`. Also copy the backups to another machine or cloud storage.
- **Database port** is bound to `127.0.0.1`, so it can't be reached from the internet.
- **Logs** are rotated (5 × 10 MB per container).
- **Graceful stop:** on `docker compose stop` / redeploy the API finishes requests already running (up to 20 s) before exiting.
- Put the API and the three sites behind HTTPS (nginx, Caddy or Cloudflare) and set `FORWARD_HEADERS_STRATEGY=native`.

### Option B: run with Maven

**Requirements:** JDK 17+ (`java -version`), Maven 3.9+ (`mvn -v`).

#### Step 1: start only the database

With Docker (from the project root):

```bash
docker compose up -d postgres
```

This starts `postgres:18-alpine` on port **5432** with database `morning_bean`, user `morningbean` and password `morningbean`. The data is kept in the named volume `morning_bean_pgdata`.

> If the `backend` container is also running, stop it first (`docker compose stop backend`), otherwise port 8081 is already taken.

Without Docker, create the database and user in your local PostgreSQL (14 or newer):

```sql
CREATE USER morningbean WITH PASSWORD 'morningbean';
CREATE DATABASE morning_bean OWNER morningbean ENCODING 'UTF8';
```

#### Step 2: run the API (from `backend/`)

```bash
mvn spring-boot:run
```

On startup:
1. **Flyway** applies `src/main/resources/db/migration/V1__init.sql`, which creates all tables.
2. **Hibernate** checks that the entities match the tables (`ddl-auto=validate`). It never changes the schema itself.
3. The **dev seeder** fills the database with demo data if it is empty.

The API is ready at **http://localhost:8081/api**.

| Link | What |
|---|---|
| http://localhost:8081/swagger-ui.html | **Swagger UI**: interactive API docs (see [section 3](#3-api-documentation-swagger)) |
| http://localhost:8081/v3/api-docs | OpenAPI 3 JSON |
| http://localhost:8081/actuator/health | Health check |

### Other commands

```bash
mvn test                                  # unit tests (no database needed)
mvn -DskipTests package                   # build target/morning-bean-api-0.1.0.jar
java -jar target/morning-bean-api-0.1.0.jar
```

---

## 2. Demo accounts

These are created when `SEED_ENABLED=true` and the database is empty.

| Who | Login | Password |
|---|---|---|
| Admin (2FA turned off, leave the code empty) | `admin@morningbean.local` | `Admin@123` |
| Demo shop "Morning Bean" (`/morningbean`, free trial, 23 days left) | phone `012345678` | `123456` |
| 8 other shops (Brown Roast, កាហ្វេភ្នំពេញ, Lotus Tea & Coffee, Tube Cafe, កាហ្វេអង្គរ, Green Matcha House, Kafe Toul Kork, Mekong Brew) | phones `011200301` … `011200308` | `123456` |

The seed also adds the demo menu (7 products in 4 categories), today's orders, 3 verified payments for the demo shop and 3 pending payments for the admin screen.

**Start again with a clean database:** run `docker compose down -v`, then `docker compose up -d`, then start the API.

> ⚠️ Set `SEED_ENABLED=false` in production, and create the first admin with `ADMIN_EMAIL` / `ADMIN_PASSWORD` instead (see the settings table).

---

## 3. API documentation (Swagger)

Open **http://localhost:8081/swagger-ui.html** while the API is running.

- **Groups** (the "Select a definition" dropdown, top right):

  | Group | Contains | OpenAPI JSON |
  |---|---|---|
  | 1. All endpoints | everything | `/v3/api-docs/1-all` |
  | 2. Customer site (public) | `/api/public/**` | `/v3/api-docs/2-customer` |
  | 3. Shop-owner site | `/api/auth/shop/**` + `/api/shop/**` | `/v3/api-docs/3-shop` |
  | 4. Admin site | `/api/auth/admin/**` + `/api/admin/**` | `/v3/api-docs/4-admin` |

- **Sections:** endpoints are grouped by area (1. Customer, 2. Auth, 3–5. Shop, 6. Admin). Each has a short summary, its request and response schemas, and the possible error responses (`ApiError`).
- 🔒 marks endpoints that need a JWT.

**Calling a protected endpoint from Swagger:**
1. Open **2. Auth → `POST /api/auth/shop/login`** (or `/api/auth/admin/login`), click **Try it out**, send
   `{"phone":"012345678","password":"123456"}` and copy the `token` from the response.
2. Click **Authorize** (top right), paste the token **without** the word `Bearer`, then click **Authorize** and **Close**.
3. Every 🔒 endpoint now sends the token. It is kept after a page reload.

**Import into Postman/Insomnia:** import the URL `http://localhost:8081/v3/api-docs/1-all`.

**Where it is configured:**
- `config/OpenApiConfig.java`: title, description, the JWT scheme, the groups, and the standard error responses.
- `@Tag` / `@Operation` annotations on the controllers in `web/`: section names and endpoint summaries.
- The `springdoc:` block in `application.yml`.

The Telegram webhook is deliberately left out of the docs.

> **Production:** set `SWAGGER_ENABLED=false` to turn off both the Swagger UI and `/v3/api-docs`.

---

## 4. Project structure

> **HTML guide:** open [docs/index.html](docs/index.html) for every controller, how many files are related to it, and what each file does (with a file-connection diagram per controller). The pages are generated from the code by `python docs/tools/build_backend_docs.py` (run it from the repository root).

```
backend/
├── pom.xml
├── docs/                                   HTML guide: controllers and their files
└── src/
    ├── main/java/com/morningbean/
    │   ├── MorningBeanApplication.java     entry point (@EnableScheduling)
    │   │
    │   │   ── One folder per controller. Inside each: controller/ service/ dto/ repository/ ──
    │   ├── publicapi/     /api/public/**   customer menu, products, orders (no login)
    │   │   ├── controller/  PublicController
    │   │   └── service/     PublicService, PublicProductService, OrderPricing
    │   ├── auth/          /api/auth/**     shop & admin login, register, forgot password, 2FA
    │   │   ├── controller/  AuthController
    │   │   ├── service/     ShopAuthService, AdminAuthService, Totp
    │   │   ├── dto/         AuthDtos
    │   │   └── repository/  PasswordResetOtpRepository
    │   ├── shop/          /api/shop/me (+ password, logout-all), settings, uploads, telegram, dashboard, subscription
    │   │   ├── controller/  ShopController
    │   │   ├── service/     ShopProfileService, SubscriptionService, SettingsService, UploadService, ShopExpiryJob
    │   │   ├── dto/         ShopDtos
    │   │   └── repository/  ShopRepository, SubscriptionPaymentRepository, AppSettingRepository
    │   ├── shopmenu/      /api/shop/categories, /api/shop/products
    │   │   ├── controller/  ShopMenuController
    │   │   ├── service/     CategoryService, ProductService
    │   │   ├── dto/         MenuDtos
    │   │   └── repository/  CategoryRepository, ProductRepository
    │   ├── shoporder/     /api/shop/orders
    │   │   ├── controller/  ShopOrderController
    │   │   ├── service/     ShopOrderService (status rules)
    │   │   ├── dto/         OrderDtos
    │   │   └── repository/  OrderRepository
    │   ├── admin/         /api/admin/**
    │   │   ├── controller/  AdminController
    │   │   ├── service/     AdminService
    │   │   ├── dto/         AdminDtos
    │   │   └── repository/  AdminRepository, AdminActivityLogRepository
    │   ├── telegram/      /api/telegram/webhook/**
    │   │   ├── controller/  TelegramWebhookController
    │   │   ├── service/     TelegramService, ShopTelegramService, TelegramMessages, OrderNotificationListener
    │   │   ├── event/       OrderCreatedEvent
    │   │   └── repository/  ShopTelegramBotRepository
    │   │
    │   │   ── Shared by all features ──
    │   ├── domain/        JPA entities + enums (one table = one class, used by many features)
    │   ├── common/        error body, exception handler, Khmer messages (Msg), input rules, time zone, DtoMapper, Khqr
    │   ├── config/        AppProperties (app.* settings), SecurityConfig, WebConfig (CORS, /uploads), OpenApiConfig, ProductionSafetyCheck
    │   ├── security/      JwtService, JwtAuthFilter, SessionValidator, RateLimitFilter, LoginGuard, Role, CurrentUser
    │   └── seed/          DevSeeder
    ├── main/resources/
    │   ├── application.yml
    │   └── db/migration/  V1__init.sql, V2__…, V3__sessions_and_idempotency.sql
    └── test/java/com/morningbean/          unit tests, in the same folders as the code they test
```

A repository or DTO used by several features lives with the feature that owns it (e.g. `ShopRepository` in `shop/repository/`, `OrderDtos` in `shoporder/dto/`) and is imported by the others.

**How a request flows:** `JwtAuthFilter` → `controller/` → `service/` → `repository/` → PostgreSQL. Errors are thrown as `ApiException` and turned into `{ "error", "message", "fields" }` by `GlobalExceptionHandler`.

---

## 5. Authentication and security

| Endpoints | Who can call them |
|---|---|
| `/api/public/**` | Anyone (customer site) |
| `/api/auth/**` | Anyone (login, register, forgot password) |
| `/api/shop/**` | JWT with role `SHOP` |
| `/api/admin/**` | JWT with role `ADMIN` |
| `/api/telegram/webhook/{secret}` | Telegram (protected by the secret in the path) |
| `/uploads/**` | Anyone (uploaded images) |
| `/swagger-ui.html`, `/v3/api-docs/**` | Anyone (API docs; off when `SWAGGER_ENABLED=false`) |

- **Login** returns `{ token, ... }`. The frontend sends it as `Authorization: Bearer <token>`.
- **JWT claims:** `sub` = shop id or admin id, `role` = `SHOP` or `ADMIN`, and `exp`. The signing algorithm is HS256 with `JWT_SECRET`.
- **Token lifetimes** (`application.yml`): shop 7 days, admin 12 hours, password-reset token 15 minutes. There is no refresh token; the user logs in again.
- **Logins can be revoked.** Each token carries the account's `token_version` (claim `ver`). `SessionValidator` checks it on every request, so a token stops working at once when: the password is changed (`PUT /api/shop/me/password`, `PUT /api/admin/me/password`), the password is reset by Telegram code, the owner presses "log out on all devices" (`POST /api/shop/me/logout-all`, `POST /api/admin/me/logout-all`), or the shop is deleted. Changing the password returns a new token, so the current device stays logged in.
- **Passwords** are hashed with BCrypt.
- **Admin 2FA:** a 6-digit TOTP code (RFC 6238, 30 seconds, ±1 step). It is only checked when `two_factor_enabled = true` for that admin.
- **Forgot password (shop):** a 6-digit code is sent by Telegram. It is hashed, expires in 10 minutes and allows 5 attempts.
- **Tenant isolation:** every `/api/shop/**` query is filtered by the shop id in the token. Asking for another shop's data returns `404`.
- **Uploads:** only JPG or PNG files up to 2 MB are accepted. Both the content type and the file's first bytes are checked, and files are saved with a random name.
- **Errors** are always JSON, including 401 and 403, never an HTML page. Stack traces are never returned.

### Protection against attacks

| Attack | What the backend does |
|---|---|
| **SQL injection** | All queries use JPA with bound parameters; search text is escaped for `LIKE`. |
| **Price / total tampering** | Clients never send money. Order totals are computed from the product, size and add-on prices in the database (`OrderPricing`); the subscription fee comes from `app_settings`. Unknown JSON fields (e.g. `totalUsd`, `price`, `shopId`) are **rejected with 400**. |
| **Password guessing** | Per-IP limits (`RateLimitFilter`) **and** account lockout (`LoginGuard`): 5 wrong passwords in 15 min lock that phone/email for 15 min, from any IP → `429 ACCOUNT_LOCKED`. |
| **Finding which phones exist** | Login takes the same BCrypt time for unknown accounts; forgot-password always answers 204. |
| **Spam / flooding** | Per-IP limits → `429 TOO_MANY_REQUESTS` + `Retry-After`: admin login 5/min, shop login 10/min, register 5/h, reset request 5/15 min, reset code 10/15 min, orders 30/min, Telegram 20/min, uploads 30/min, public reads 600/min, other API 300/min. At most 3 reset codes per phone per 15 min. |
| **Huge requests** | JSON bodies over 1 MB → `413`; every text field and list has a maximum length; uploads ≤ 2 MB. |
| **Broken / absurd input** | Bean Validation on every request field; quantities 1–99; ≤ 50 lines and ≤ 30 add-ons per order; an order over 400,000,000៛ / $100,000 is refused (no overflow); passwords are limited to 72 bytes (BCrypt's limit). |
| **Using another shop's data** | Every shop query is filtered by the shop id in the token (`404` otherwise); orders only accept products of that shop. |
| **Forged tokens** | HS256 signature checked, `alg=none` refused, secret ≥ 32 bytes. |
| **Browser attacks** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, HSTS (on HTTPS), `Cache-Control: no-store`. |
| **Stolen / old login** | Password change, password reset and "log out on all devices" kill every existing token at once (see above). 5 wrong *current* passwords on the change-password form lock it for 15 min. |
| **Double orders** | The customer site sends an `Idempotency-Key` with each checkout. A retry or double tap with the same key returns the first order; no duplicate, no second Telegram message. |
| **Rewriting sales history** | Order status only moves forward: `NEW → PREPARING → COMPLETED`, `NEW/PREPARING → CANCELLED`. Completed and cancelled orders are final (`409`), a cancelled order can't be marked paid, and the order row is locked while it's updated. |
| **Deploying with dev settings** | With `APP_ENV=production` the API **refuses to start** if `JWT_SECRET` is the default, `SEED_ENABLED=true`, `APP_ENCRYPTION_KEY` is empty, Swagger is on, CORS allows localhost/`*`, `DB_PASSWORD` is the default (or under 12 characters), or there is no valid KHQR for subscription payments. Reset codes are never logged in production. |

> Rate-limit counters are kept in memory (one API instance). Running several instances behind a load balancer needs a shared store such as Redis.
> Behind a reverse proxy set `FORWARD_HEADERS_STRATEGY=native`, otherwise every visitor shares the proxy's IP address.

---

## 6. Configuration (environment variables)

| Variable | Default | Purpose |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/morning_bean` | JDBC URL |
| `DB_USER` / `DB_PASSWORD` | `morningbean` / `morningbean` | Database login |
| `PORT` | `8081` | HTTP port (Docker sets 8080 inside the container; `API_PORT` is the port on your computer) |
| `JWT_SECRET` | dev value | HS256 key, **at least 32 bytes**. Always set it outside development. |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000,http://localhost:3001,http://localhost:3002` | Frontend addresses, comma-separated. In Docker the 3 sites share one address, `http://localhost:<FRONTEND_PORT>` (the compose file adds it by default) |
| `PUBLIC_BASE_URL` | `http://localhost:8081` | Used to build image links (`/uploads/...`) |
| `CLIENT_BASE_URL` | `http://localhost:3000` | Used to build each shop's menu link (`<base>/<slug>`) |
| `UPLOAD_DIR` | `./uploads` | Where uploaded images are stored |
| `APP_ENV` | `dev` | `production` = strict startup checks (see section 5) and no reset codes in the log |
| `APP_RATE_LIMIT_ENABLED` | `true` | Per-IP request limits. Only switch off for load tests. |
| `FORWARD_HEADERS_STRATEGY` | `none` | Set `native` behind nginx / Cloudflare / a load balancer so the real client IP is used |
| `APP_ENCRYPTION_KEY` | empty (falls back to `JWT_SECRET`) | Encrypts each shop's bot token. **Set once in production, never change.** |
| `TELEGRAM_BOT_TOKEN` | empty | *Optional* platform fallback bot for shops without their own. Shops normally connect their own bot in Settings. |
| `TELEGRAM_BOT_USERNAME` | `MorningBeanBot` | Username of the platform fallback bot |
| `TELEGRAM_WEBHOOK_SECRET` | `dev-webhook-secret` | Secret part of the platform bot's webhook URL |
| `TELEGRAM_API_BASE_URL` | `https://api.telegram.org` | Telegram Bot API address (change only for tests) |
| `PLATFORM_BAKONG_ACCOUNT` | `morningbean@devb` (demo, refused in production) | Your Bakong account id (`name@bank`). The API builds a valid static KHQR (correct CRC) for the $1/month payment; the shop types the amount in the bank app. |
| `PLATFORM_MERCHANT_NAME` / `PLATFORM_CITY` | `MORNING BEAN` / `PHNOM PENH` | Name and city shown in the bank app (Latin letters, max 25 / 15) |
| `PLATFORM_KHQR_PAYLOAD` | empty | Instead of the account: paste the full KHQR text from your bank app. Its checksum is verified; a broken one is not shown. |
| `SEED_ENABLED` | `true` | Insert demo data into an empty database |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | *(empty)* | First admin, created once at startup when no admin exists (password at least 10 characters). Changing them later does not change the password. Invalid values stop the startup with a clear message. |
| `ADMIN_NAME` | `Super Admin` | Name of that first admin |
| `ADMIN_TOTP_SECRET` | *(empty)* | Optional base32 secret (16+ characters): turns on 2FA for the first admin; add the same key to an authenticator app |
| `SWAGGER_ENABLED` | `true` | Swagger UI and `/v3/api-docs`. Set `false` in production. |

Example (PowerShell):

```powershell
$env:JWT_SECRET = "a-long-random-secret-of-at-least-32-bytes!!"
$env:APP_ENCRYPTION_KEY = "another-long-random-secret-never-change-it"
mvn spring-boot:run
```

---

## 7. Telegram setup (each shop connects its own bot)

Morning Bean is a SaaS: **every shop owner connects their own Telegram bot** from the shop site. The platform owner doesn't need to set any Telegram variable.

**Shop owner (in the shop site → Settings → Telegram):**

1. In Telegram, open [@BotFather](https://t.me/BotFather), send `/newbot`, choose a name and a username ending in `bot`, and copy the token.
2. Paste the token and press **ភ្ជាប់ Bot**. The API:
   - checks the token with Telegram `getMe` (the bot username is read automatically);
   - stores the token **encrypted** (AES-256-GCM) in `shop_telegram_bots`;
   - shows only a hint such as `123456789:…Dsaw` afterwards.
3. Press **បើក @bot**, press **Start** in Telegram, then come back and press **ពិនិត្យការភ្ជាប់**. The API reads the bot's updates (`getUpdates`), finds `/start <token>`, and links that chat.
   - No webhook, public HTTPS or ngrok is needed, so it also works on localhost.
4. New orders are sent to that chat after the order is saved, so a Telegram failure never breaks an order. Password-reset codes go to the same chat.

Rules:

- One bot can belong to only one shop (`409`).
- Changing the bot un-links the chat; press Start in the new bot.
- Removing the bot stops notifications.

**Platform owner:**

- Set `APP_ENCRYPTION_KEY` (a long random string) **once** before shops save bots, and never change it. Tokens saved with another key can't be decrypted, and those shops would have to paste their token again.
- Optional fallback: `TELEGRAM_BOT_TOKEN` / `TELEGRAM_BOT_USERNAME` is a shared platform bot for shops without their own. It links through the webhook, so it needs public HTTPS:

  ```bash
  curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
       -d "url=https://<public-host>/api/telegram/webhook/$TELEGRAM_WEBHOOK_SECRET"
  ```

> When a shop has no bot (and no platform bot is set), orders and reset codes are written to the console log. During development, look for `[telegram not configured]` in the log to find the reset code.
> When a bot exists but the owner hasn't pressed Start yet, the reset code can't be delivered, and only a warning is logged.

---

## 8. Business rules in the code

- **Trial and subscription:** a new shop is free for 90 days. When an admin approves a $1 payment, `expiresAt` moves 1 month forward and the shop becomes `PAID`.
- **Expiry:** a job runs every hour and closes shops whose `expiresAt` has passed (`CLOSED` / `EXPIRED`). The menu then shows "shop closed", but all data is kept.
- **Order status:** `NEW → PREPARING → COMPLETED`, or `NEW/PREPARING → CANCELLED`. `COMPLETED` and `CANCELLED` are final; anything else returns `409`. Cancelled orders can't be marked paid.
- **No duplicate orders:** `POST /api/public/shops/{slug}/orders` and `/api/public/orders` accept an optional `Idempotency-Key` header (8–64 chars, `A-Z a-z 0-9 _ -`). The same key for the same shop returns the existing order.
- **Order numbers** count up per shop (#1001, #1002…). The shop row is locked while the number is taken, so two orders can't get the same number.
- **Prices are always recalculated on the server** from the database. Totals sent by the browser are ignored.
- **Order history is a snapshot:** product name, size, price and add-ons are copied into the order, so later edits or deletes don't change old orders. Products are soft-deleted.
- **Money:** USD is stored as `NUMERIC(10,2)` and KHR as an integer.
- **Time:** day and month totals use the `Asia/Phnom_Penh` time zone. Dates are returned with `+07:00`.

---

## 9. Changing the database

Never edit `V1__init.sql` after it has run on a database. Add a new file instead:

```
src/main/resources/db/migration/V2__add_something.sql
```

Flyway applies it on the next start. Then update the matching entity in `domain/`. Because of `ddl-auto=validate`, the app refuses to start if they don't match. Keep `database/schema.sql` up to date for documentation.

---

## 10. Troubleshooting

| Problem | Fix |
|---|---|
| `Connection refused` to port 5432 | PostgreSQL isn't running. Run `docker compose up -d postgres`, or start your local service. |
| `port is already allocated` when starting Docker | Another program uses 8081 or 5432. Set `API_PORT` / `DB_PORT` in `backend/.env`, or stop the other program. |
| `backend` container restarts or is `unhealthy` | Check `docker compose logs backend`. It is usually a database setting or a migration error. |
| `Schema-validation: missing column …` | An entity and the migration don't match. Add a new `V2__…sql` migration. |
| `Port 8080 already in use` | Stop the other program, or run with `PORT=8081` and update `NEXT_PUBLIC_API_URL` in the frontends. |
| Browser shows a CORS error | Add the frontend address to `CORS_ALLOWED_ORIGINS`. |
| Images don't load | Check that `PUBLIC_BASE_URL` is the address the browser can reach. |
| Need the demo data again | `docker compose down -v`, then `docker compose up -d`. |
| Forgot-password code never arrives | Without a bot it is only in the backend log (`[telegram not configured]`). With a bot, the owner must have pressed Start and **ពិនិត្យការភ្ជាប់** in Settings first. |
| "Saved bot can't be read" / Telegram stopped after a redeploy | `APP_ENCRYPTION_KEY` changed. Restore the old key, or have each shop paste its bot token again. |
