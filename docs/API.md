# Morning Bean REST API (contract)

Base URL: `http://localhost:8081/api`. All bodies are JSON (UTF-8) unless marked *multipart*.
This file is the single source of truth: the Spring Boot backend implements it and the
three Next.js apps call it. TypeScript mirrors live in `frontend/packages/ui/src/types.ts`.
Interactive docs generated from the code: **http://localhost:8081/swagger-ui.html** (OpenAPI JSON at `/v3/api-docs`).

## Conventions

- **Auth**: `Authorization: Bearer <JWT>`. JWT (HS256) claims: `sub` = shop id or admin id, `role` = `SHOP` | `ADMIN`, `ver` (session version), `exp`.
  - Changing or resetting the password, or `logout-all`, raises the account's session version: every older token gets `401` immediately.
  - Shop token lifetime 7 days, admin token lifetime 12 hours. No refresh token. On `401`, the frontend clears the token and goes to `/login`.
- **Errors**: any non-2xx response has body `{ "error": "CODE", "message": "Khmer text for the user" }`.
  - Validation errors: `400` `{ "error": "VALIDATION", "message": "...", "fields": { "phone": "..." } }`
  - Common codes: `UNAUTHORIZED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `SHOP_CLOSED` 423, `CONFLICT` 409, `INVALID_CREDENTIALS` 401, `INVALID_CODE` 400.
- **Strict input**: a JSON field the endpoint doesn't define is rejected with `400 VALIDATION` (`fields.<name>`). Clients never send prices or totals; the backend computes them.
- **Too many requests**: `429` with a `Retry-After` header (seconds). `error` is `TOO_MANY_REQUESTS` (per-IP limit) or `ACCOUNT_LOCKED` (5 wrong passwords in 15 min → that account is locked for 15 min).
- **Too large**: JSON bodies over 1 MB → `413 PAYLOAD_TOO_LARGE`.
- **Idempotency**: order creation accepts an optional `Idempotency-Key` header (8–64 chars of `A-Z a-z 0-9 _ -`, e.g. a UUID). Sending the same key again for the same shop returns the order created the first time (same `orderNo` and `token`) instead of a duplicate. Generate one key per checkout attempt and reuse it on retry.
- **Money**: `priceUsd` is a JSON number with 2 decimals (`1.5`). `priceKhr` is an integer (`6000`).
- **Dates**: ISO-8601 strings with offset (`2026-12-08T09:42:00+07:00`). Server time zone is `Asia/Phnom_Penh`.
- **Enums** (always UPPER_CASE strings):
  - `PlanStatus`: `FREE` `PAID` `CLOSED`; `ClosedReason`: `EXPIRED` `ADMIN`
  - `Size`: `S` `M` `L` `ONE`
  - `OrderType`: `DINE_IN` `TAKEAWAY`; `PaymentMethod`: `CASH` `KHQR`
  - `OrderStatus`: `NEW` `PREPARING` `COMPLETED` `CANCELLED`
  - `PaymentQrType`: `KHQR` `ABA`
  - `SubscriptionPaymentStatus`: `PENDING` `VERIFIED` `REJECTED`; `SubscriptionMethod`: `KHQR_BAKONG` `ABA` `CASH` `OTHER`
- **Uploaded files** are served without auth at `GET /uploads/{filename}` (outside `/api`). API responses return absolute URLs (`http://localhost:8081/uploads/abc.jpg`).
- **CORS** is allowed for `http://localhost:3000`, `http://localhost:3001` and `http://localhost:3002` (configurable).

## Shared objects

```jsonc
// ProductSize
{ "size": "M", "priceUsd": 1.5, "priceKhr": 6000, "isDefault": true }
// ProductAddon
{ "id": 7, "name": "គុជ", "priceUsd": 0, "priceKhr": 0 }
// PublicProduct
{ "id": 1, "categoryId": 2, "name": "ឡាតេទឹកកក", "description": "...", "imageUrl": null,
  "hasSugarLevel": true, "outOfStock": false,
  "sizes": [ProductSize], "addons": [ProductAddon] }
// ShopProduct = PublicProduct + { "visible": true, "categoryName": "កាហ្វេ", "sortOrder": 0 }
// OrderItem
{ "productId": 1, "productName": "ឡាតេទឹកកក", "size": "M", "sugarLevel": 50, "quantity": 2,
  "note": "ទឹកកកតិច", "addons": ["គុជ"], "unitPriceUsd": 1.5, "unitPriceKhr": 6000,
  "lineTotalUsd": 3.0, "lineTotalKhr": 12000 }
// ShopOrder
{ "id": 55, "orderNo": 1024, "customerName": "សុខ ដារ៉ា", "customerPhone": "012345678",
  "orderType": "DINE_IN", "paymentMethod": "CASH", "paid": false, "status": "NEW",
  "totalUsd": 4.25, "totalKhr": 17000, "createdAt": "...", "completedAt": null, "items": [OrderItem] }
// ShopProfile
{ "id": 1, "name": "Morning Bean", "slug": "morningbean", "phone": "012345678", "logoUrl": null,
  "paymentQrType": "KHQR", "paymentQrUrl": null, "telegramUsername": "@morningbean_shop",
  "telegramLinked": true, "soundEnabled": true, "planStatus": "FREE", "closedReason": null,
  "trialEndsAt": "...", "expiresAt": "...", "menuUrl": "http://localhost:3000/morningbean" }
```

---

## 1. Public (customer site, no auth)

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/public/shops/{slug}` | – | `PublicShop` (below). `404 NOT_FOUND` if the slug doesn't exist. |
| POST | `/public/shops/{slug}/orders` | `CreateOrderRequest` (+ optional header `Idempotency-Key`) | `201 PublicOrder`. `423 SHOP_CLOSED` if the shop is closed. |
| POST | `/public/orders` | `PlaceOrderRequest` (+ optional header `Idempotency-Key`) | `201 PublicOrder`. The shop is chosen by `shopId` and/or `shopName` in the body (see below). |
| GET | `/public/orders/{token}` | – | `PublicOrder` |
| POST | `/public/shops/{slug}/orders/lookup` | `{ "phone": "012345678" }` or `{ "orderNo": 1024 }` (or both) | `[PublicOrder]` for the order history page `/{slug}/order`. `phone` → that phone's latest 50 orders at this shop, newest first (`[]` when none). `orderNo` → that one order, `404` if none. Both → the phone's orders if that phone placed that order, else `404`. Neither → `400`. Rate limit 10/min per IP. |
| GET | `/public/products?shopId=&shopName=&categoryId=&q=&page=0&size=20` | – | `PublicProductPage` (below) |
| GET | `/public/products/{id}` | – | `PublicProductItem`. `404 NOT_FOUND` if the product is hidden or deleted, or its shop is closed. |

```jsonc
// PublicShop  (open: false => customer site shows the "shop closed" screen; categories/products may be empty)
{ "id": 1, "name": "Morning Bean", "slug": "morningbean", "phone": "012345678", "logoUrl": null,
  "open": true, "paymentQrType": "KHQR", "paymentQrUrl": "http://.../uploads/qr.png",
  "categories": [{ "id": 2, "name": "កាហ្វេ" }],          // ordered by sortOrder
  "products": [PublicProduct] }                         // only visible, not deleted; ordered

// CreateOrderRequest  (server re-computes all prices; client totals are ignored)
{ "customerName": "សុខ ដារ៉ា",          // optional
  "customerPhone": "012345678",       // required, 8–15 digits
  "orderType": "DINE_IN", "paymentMethod": "CASH",
  "items": [{ "productId": 1, "size": "M", "sugarLevel": 50, "quantity": 2,
              "note": "ទឹកកកតិច", "addonIds": [7] }] }  // 1..50 items, qty 1..99

// PublicOrder
{ "orderNo": 1024, "token": "f3a9...32 hex", "status": "NEW", "totalUsd": 4.25, "totalKhr": 17000,
  "orderType": "DINE_IN", "paymentMethod": "KHQR", "createdAt": "...",
  "telegramUrl": "https://t.me/morningbean_shop" /* or null */,
  "shop": { "name": "Morning Bean", "slug": "morningbean", "paymentQrType": "KHQR", "paymentQrUrl": "..." },
  "items": [OrderItem] }
```

**Product search (no login).** Returns visible, not-deleted products of shops that are not `CLOSED`. Every filter is optional and they combine with AND:

| Param | Match |
|---|---|
| `shopId` | exact shop id |
| `shopName` | shop name **contains** the text, case-insensitive (`morning` matches "Morning Bean") |
| `categoryId` | exact category id |
| `q` | product name contains the text, case-insensitive |
| `page` / `size` | page from 0; size 1–100, default 20 |

Results are sorted by shop name, then menu order. A `shopId` or `shopName` with no match returns an empty page, not an error.

```jsonc
// PublicProductItem
{ "id": 1, "name": "ឡាតេទឹកកក", "description": "...", "imageUrl": null,
  "hasSugarLevel": true, "outOfStock": false,
  "categoryId": 1, "categoryName": "កាហ្វេ",
  "shopId": 1, "shopName": "Morning Bean", "shopSlug": "morningbean",
  "sizes": [ProductSize], "addons": [ProductAddon] }
// PublicProductPage
{ "items": [PublicProductItem], "page": 0, "size": 20, "totalItems": 6, "totalPages": 1 }
```

### Order by shopId / shopName (`POST /public/orders`, no login)

Same as `POST /public/shops/{slug}/orders`, but the shop is chosen in the body. `PlaceOrderRequest` = `CreateOrderRequest` plus two fields:

```json
{
  "shopId": 1,
  "shopName": "Morning Bean",
  "customerName": "សុខា",
  "customerPhone": "012999888",
  "orderType": "TAKEAWAY",
  "paymentMethod": "CASH",
  "items": [{ "productId": 1, "size": "M", "sugarLevel": 50, "quantity": 2, "note": null, "addonIds": [] }]
}
```

| Sent | Result |
|---|---|
| `shopId` only | That shop. Unknown or deleted → `404 NOT_FOUND`. |
| `shopName` only | Exact name match: spaces at the start and end are ignored, and so is upper/lower case. No match → `404`. Several shops with that name → `409 CONFLICT` with `fields.shopName`, so send `shopId` instead. |
| both | They must be the same shop, otherwise `400 VALIDATION` with `fields.shopName`. |
| neither | `400 VALIDATION` with `fields.shopId` and `fields.shopName`. |

Every product must belong to the chosen shop, otherwise `400` on `items[i].productId`. A closed shop returns `423 SHOP_CLOSED`. Prices are always recalculated on the server.

Rules for orders: products that are out of stock, hidden or deleted → `400 VALIDATION`. `sugarLevel` must be one of 0/25/50/75/100 when the product has `hasSugarLevel`, otherwise `null`. Creating an order sends a Telegram message to the shop, if Telegram is linked.

## 2. Shop owner auth (no auth)

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/auth/shop/slug-available?slug=abc` | – | `{ "available": true }` |
| POST | `/auth/shop/register` | `{ name, slug, phone, password }` | `201 { token, shop: ShopProfile }`. `409 CONFLICT` if the slug or phone is taken. |
| POST | `/auth/shop/login` | `{ phone, password }` | `{ token, shop: ShopProfile }`. `401 INVALID_CREDENTIALS` |
| POST | `/auth/shop/forgot-password/request` | `{ phone }` | `204`. Sends a 6-digit code by Telegram; it is also logged to the console when no bot is configured. Always 204, even for an unknown phone. |
| POST | `/auth/shop/forgot-password/verify` | `{ phone, code }` | `{ resetToken }`. `400 INVALID_CODE` |
| POST | `/auth/shop/forgot-password/reset` | `{ resetToken, newPassword }` | `204` |

Validation: slug matches `^[a-z0-9-]{3,40}$` and is not a reserved word (`admin`, `api`, `login`…). Password is at least 6 characters. Phone is digits only, 8–15 characters; the server strips spaces.
A new shop gets `planStatus = FREE`, with `trialEndsAt = expiresAt = now + 90 days`.

## 3. Shop owner API (role `SHOP`)

Profile & settings

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/shop/me` | – | `ShopProfile` |
| PUT | `/shop/me` | `{ name, phone, soundEnabled, paymentQrType }` | `ShopProfile` |
| PUT | `/shop/me/password` | `{ currentPassword, newPassword }` | `{ token }`: a new token for this device; all other tokens stop working. `400` on `currentPassword` if it is wrong (5 wrong → `429 ACCOUNT_LOCKED`), on `newPassword` if too short or the same as before. |
| POST | `/shop/me/logout-all` | – | `204`. Every token of this shop (this one too) stops working. |
| POST | `/shop/me/logo` | *multipart* `file` | `ShopProfile` |
| POST | `/shop/me/payment-qr` | *multipart* `file` | `ShopProfile` |
| GET | `/shop/telegram` | – | `TelegramSettings` (see below) |
| PUT | `/shop/telegram/bot` | `{ botToken }` | `TelegramSettings`. Connects the shop's **own** bot (token from @BotFather). |
| DELETE | `/shop/telegram/bot` | – | `204`. Removes the bot and un-links the chat. |
| POST | `/shop/telegram/link` | – | `{ "url": "https://t.me/<bot>?start=<token>" }`. The owner opens it and presses Start. |
| POST | `/shop/telegram/link/verify` | – | `TelegramSettings`. Reads the bot's updates, finds `/start <token>` and links that chat. |
| POST | `/shop/telegram/test` | – | `204`. Sends a test message. |
| POST | `/shop/uploads` | *multipart* `file` (JPG/PNG, at most 2 MB) | `{ "url": "http://.../uploads/x.jpg" }` |

Telegram: each shop uses its own bot

```jsonc
// TelegramSettings — the token itself is never returned, only a hint
{ "ownBot": true, "botUsername": "my_cafe_bot", "botName": "My Cafe", "tokenHint": "123456789:…Dsaw",
  "platformBotAvailable": false, "activeBotUsername": "my_cafe_bot",
  "linked": true, "linkedUsername": "@owner", "linkedAt": "2026-12-15T22:01:56+07:00" }
```

Flow: `PUT /shop/telegram/bot` → `POST /shop/telegram/link` (open the URL, press Start) → `POST /shop/telegram/link/verify`.

- `PUT /bot`: the token must look like `<digits>:<30-64 chars>`. Otherwise the response is `400 VALIDATION` with `fields.botToken`.
- The server calls Telegram `getMe`:
  - Unknown token → `400 VALIDATION` (`fields.botToken`).
  - Telegram unreachable → `502 TELEGRAM_UNREACHABLE`.
- A bot already used by another shop → `409 CONFLICT`.
- The token is stored AES-256-GCM encrypted (`APP_ENCRYPTION_KEY`). Saving a different bot un-links the chat.
- Linking uses `getUpdates`, so no webhook or public HTTPS is needed. Saving the bot calls `deleteWebhook`.
- Errors:
  - `400 TELEGRAM_BOT_NOT_SET`: no bot connected.
  - `400 TELEGRAM_LINK_FIRST`: verify was called before link.
  - `400 TELEGRAM_START_NOT_FOUND`: Start has not been pressed yet.
  - `400 TELEGRAM_NOT_LINKED`: test message sent before linking.
  - `502 TELEGRAM_SEND_FAILED`: Telegram did not deliver the test message.
- If the shop has no bot of its own and the platform fallback bot is configured, that bot is used.

Dashboard

`GET /shop/dashboard` →
```jsonc
{ "today": { "orderCount": 52, "totalUsd": 86.5, "totalKhr": 346000 },
  "month": { "orderCount": 1100, "totalUsd": 1940.0, "totalKhr": 7760000 },
  "topProducts": [{ "productId": 1, "productName": "ឡាតេទឹកកក", "imageUrl": null, "quantity": 120 }], // this month, top 5
  "activeOrderCount": 2 }   // today's NEW + PREPARING (badge in sidebar; same day as the Orders page default)
```

Categories

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/shop/categories` | – | `[{ id, name, sortOrder, productCount }]` |
| POST | `/shop/categories` | `{ name }` | `201 category` |
| PUT | `/shop/categories/{id}` | `{ name }` | category |
| DELETE | `/shop/categories/{id}` | – | `204`. Its products get `categoryId = null`. |
| PUT | `/shop/categories/order` | `{ "ids": [3,1,2] }` | `204` |

Products

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/shop/products?categoryId=&q=` | – | `[ShopProduct]` |
| GET | `/shop/products/{id}` | – | `ShopProduct` |
| POST | `/shop/products` | `ProductRequest` | `201 ShopProduct` |
| PUT | `/shop/products/{id}` | `ProductRequest` | `ShopProduct` |
| DELETE | `/shop/products/{id}` | – | `204` (soft delete) |
| PATCH | `/shop/products/{id}` | `{ "visible"?: bool, "outOfStock"?: bool }` | `ShopProduct` |

```jsonc
// ProductRequest
{ "name": "ឡាតេទឹកកក", "categoryId": 2, "description": "...", "imageUrl": "http://.../uploads/x.jpg",
  "hasSugarLevel": true, "visible": true, "outOfStock": false,
  "sizes": [{ "size": "S", "priceUsd": 1.25, "priceKhr": 5000, "isDefault": false }, ...],  // 1..4, sizes unique
  "addons": [{ "name": "គុជ", "priceUsd": 0, "priceKhr": 0 }] }   // full replace
```

Orders

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/shop/orders?date=2026-12-08&status=ALL\|ACTIVE\|COMPLETED&q=` | – | `{ "counts": { "all": 6, "active": 2, "completed": 4 }, "orders": [ShopOrder] }`, newest first. `date` defaults to today. `q` matches the order number, name or phone. ACTIVE = NEW + PREPARING. |
| GET | `/shop/orders/new?afterId=55` | – | `[ShopOrder]` with id > afterId. The dashboard polls this every 5 s for the sound alert. |
| PATCH | `/shop/orders/{id}` | `{ "status"?: OrderStatus, "paid"?: bool }` | `ShopOrder`. Setting `COMPLETED` also sets `completedAt`. Allowed moves: `NEW → PREPARING / COMPLETED / CANCELLED`, `PREPARING → COMPLETED / CANCELLED`. `COMPLETED` and `CANCELLED` are final → `409 CONFLICT` (`fields.status`). A `CANCELLED` order can't be marked paid → `409` (`fields.paid`). |

Subscription

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/shop/subscription` | – | `Subscription` (below) |
| POST | `/shop/subscription/payments` | `{ "referenceNo": "BK-20261208-9412", "method": "KHQR_BAKONG" }` | `201 SubscriptionPayment` (PENDING). `409` if the reference number was already used. |

```jsonc
// Subscription
{ "planStatus": "FREE", "closedReason": null, "trialEndsAt": "...", "expiresAt": "...",
  "trialDays": 90, "daysUsed": 67, "daysLeft": 23, "monthlyFeeUsd": 1.0,
  "platformKhqrPayload": "000201...",   // valid static KHQR (checksum verified) to render as a QR; null if not configured
  "platformQrImageUrl": null,           // QR image the admin uploaded or linked; shown instead of the KHQR when set
  "platformPayLink": null,              // optional payment link set by the admin
  "payments": [SubscriptionPayment] }
// SubscriptionPayment
{ "id": 9, "createdAt": "...", "amountUsd": 1.0, "method": "KHQR_BAKONG", "referenceNo": "...",
  "status": "VERIFIED", "periodStart": "2026-12-01", "periodEnd": "2026-12-31", "rejectReason": null }
```

A closed shop (`CLOSED`) can still log in and use `/shop/me`, `/shop/subscription` and payments. Its public menu returns `open: false`.

## 4. Admin auth & API (role `ADMIN`)

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/auth/admin/login` | `{ email, password, code }` | `{ token, admin: { id, name, email } }`. `code` is the 6-digit TOTP; it is ignored when 2FA isn't enabled for the admin. `401 INVALID_CREDENTIALS` / `400 INVALID_CODE` |
| GET | `/admin/me` | – | `{ id, name, email }` |
| PUT | `/admin/me/password` | `{ currentPassword, newPassword }` | `{ token }` (new token for this device; others are logged out). New password: at least 10 characters. |
| POST | `/admin/me/logout-all` | – | `204`. Every token of this admin stops working. |
| GET | `/admin/shops?status=&q=&page=0&size=20` | – | `AdminShopPage` |
| GET | `/admin/shops/{id}` | – | `AdminShop` + `{ orderCount, productCount }` |
| POST | `/admin/shops/{id}/close` | – | `AdminShop` (`CLOSED`, reason `ADMIN`) |
| POST | `/admin/shops/{id}/reopen` | – | `AdminShop`: `PAID` if `expiresAt` is in the future and it has paid before, `FREE` if still in the trial, otherwise `400` |
| GET | `/admin/payments?status=&page=0&size=20` | – | `AdminPaymentPage` |
| POST | `/admin/payments/{id}/approve` | – | `AdminPayment`. Sets VERIFIED and extends the shop's `expiresAt` by `months` from max(now, expiresAt); shop → `PAID` |
| POST | `/admin/payments/{id}/reject` | `{ "reason": "..." }` | `AdminPayment` |
| GET | `/admin/settings/payment-qr` | – | `{ qrImageUrl, payLink, khqrPayload }`: the QR (image or link) and payment link shops pay the subscription with; `khqrPayload` is the KHQR from the server settings, used when no image is set |
| PUT | `/admin/settings/payment-qr` | `{ "qrImageUrl": "https://…", "payLink": "https://…" }` | same. http(s) only, max 255 chars; empty = remove |
| POST | `/admin/settings/payment-qr/image` | *multipart* `file` (JPG/PNG, max 2 MB) | same. The upload becomes `qrImageUrl`; `payLink` is kept |

```jsonc
// AdminShop
{ "id": 1, "name": "Morning Bean", "slug": "morningbean", "menuUrl": "...", "phone": "012345678",
  "planStatus": "PAID", "closedReason": null, "expiresAt": "...", "createdAt": "..." }
// AdminShopPage
{ "summary": { "total": 128, "free": 40, "paid": 76, "closed": 12 },
  "items": [AdminShop], "page": 0, "size": 20, "totalItems": 128, "totalPages": 7 }
// AdminPayment
{ "id": 9, "createdAt": "...", "shopId": 1, "shopName": "Morning Bean", "amountUsd": 1.0,
  "method": "KHQR_BAKONG", "referenceNo": "BK-...", "status": "PENDING", "reviewedAt": null, "rejectReason": null }
// AdminPaymentPage
{ "summary": { "revenueThisMonthUsd": 76.0, "pendingCount": 3 },
  "items": [AdminPayment], "page": 0, "size": 20, "totalItems": 40, "totalPages": 2 }
```

Every admin close, reopen, approve and reject action is written to `admin_activity_logs`.

## 5. Telegram webhook (optional platform bot only)

`POST /api/telegram/webhook/{secret}` receives updates for the **platform fallback bot** (`TELEGRAM_BOT_TOKEN`). It handles `/start <linkToken>` by saving `chat.id` and `username` on the shop.
Shops that connect their own bot don't use this webhook; they link with `POST /shop/telegram/link/verify`.
When a shop has no bot of its own and no platform bot is configured, outgoing messages are only logged.

## 6. Scheduled job

Every hour, shops with `planStatus IN (FREE, PAID)` and `expiresAt < now` change to `CLOSED`/`EXPIRED`.
