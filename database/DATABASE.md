# Morning Bean — Database Analysis

Source: the 33 screen mockups in `stitch_morning_bean_khmer_menu/`.
SQL: [schema.sql](schema.sql) (PostgreSQL 14+). The backend applies the same schema through Flyway (`backend/src/main/resources/db/migration/V1__init.sql`). Enum values are stored in UPPER_CASE (for example `FREE`, `DINE_IN`) to match the API.

## 1. What the system is

A multi-tenant **QR menu SaaS** for coffee shops in Cambodia. It has three user groups:

| Actor | Screens | What they do |
|---|---|---|
| **Customer** (no account) | morning_bean_1–8, khqr, web_1–8 | Scan the QR code, browse the menu at `platform.com/{slug}`, customize drinks, send an order, pay cash or KHQR |
| **Shop owner** | morning_bean_9–18, qr_code | Register, log in with phone and password, reset the password through Telegram, manage the menu, take orders, pay the $1/month fee |
| **Super admin** | admin_1–3 | Log in with email, password and 2FA, see all shops, close or reopen a shop, approve or reject subscription payments |

## 2. Screen → table mapping

| Screen | Data shown / entered | Table(s) |
|---|---|---|
| 1 / web_1 Menu | categories, product cards, price USD·KHR | `categories`, `products`, `product_sizes` |
| 2 / web_2 Product detail | sizes S/M/L, sugar 0–100%, free add-ons, note, qty | `product_sizes`, `product_addons`, `products.has_sugar_level` |
| 3, 4 Favorites | "this list disappears when you leave the site" | **not stored** (browser localStorage) |
| 5 / web_5 My order | cart, dine-in/takeaway, name, phone*, payment method | cart is client-side → saved as `orders` + `order_items` + `order_item_addons` |
| 6, khqr, khqr_web Confirmation | order #1024, total, shop KHQR image, Telegram link | `orders.order_no`, `shops.payment_qr_url`, `orders.telegram_message_id` |
| 7 Shop closed / 8 Not found | lookup by slug + status | `shops.slug`, `shops.plan_status` |
| 9 Login | phone + password | `shops.phone`, `shops.password_hash` |
| 10 Forgot password | phone → Telegram OTP → new password | `password_reset_otps` |
| 11 Register | shop name, slug (availability check), phone, password; 3 months free | `shops` |
| 12 Dashboard | today's sales, monthly total, top 5 drinks, new-order alert, sound | views `v_shop_daily_sales`, `v_shop_top_products`; `shops.sound_enabled` |
| 13 Orders | filter by date and status, customer, items with size/sugar/add-ons/note, total, "Done" button | `orders`, `order_items`, `order_item_addons` |
| 14 Products | image, name, category, price, visible, out of stock, edit/delete | `products` (soft delete) |
| 15 Add product | image ≤2MB, category, price per size USD/KHR, description, add-ons, sugar toggle, visible toggle | `products`, `product_sizes`, `product_addons` |
| 16 Categories | name, product count, drag to reorder | `categories.sort_order` |
| QR Code | shop URL, download PNG/PDF | generated from `shops.slug` (not stored) |
| 17 Settings | logo, name, phone, locked slug, KHQR/ABA image, Telegram link, test message, sound | `shops` |
| 18 Subscription | trial days used/left, expiry, pay $1 KHQR, history, "website closed" state | `shops.trial_ends_at / expires_at`, `subscription_payments` |
| admin_1 Login | email, password, 6-digit code | `admins` |
| admin_2 All shops | count total/free/paid/closed, name, URL, phone, status, next expiry, view/reopen/close | `shops`, `v_admin_shop_summary`, `admin_activity_logs` |
| admin_3 Payments | revenue this month, pending count, date, shop, amount, method, reference no, approve/reject | `subscription_payments` |

## 3. Tables (14)

| # | Table | Purpose | Key columns |
|---|---|---|---|
| 1 | `app_settings` | Platform config | `trial_days`=90, `monthly_fee_usd`=1, `khr_per_usd`=4000 |
| 2 | `admins` | Super admin accounts | `email` UNIQUE, `two_factor_secret` |
| 3 | `shops` | Tenant **and** owner login | `slug` UNIQUE, `phone` UNIQUE, `plan_status`, `expires_at`, `telegram_chat_id`, `next_order_no`, `token_version` |
| 3b | `shop_telegram_bots` | Each shop's **own** Telegram bot (1:1 with shops) | `shop_id` PK/FK, `bot_id` UNIQUE, `bot_username`, `token_cipher` (AES-256-GCM), `token_hint` |
| 4 | `password_reset_otps` | Telegram OTP for reset | `code_hash`, `expires_at`, `attempts` |
| 5 | `categories` | Menu sections | `shop_id`, `sort_order` |
| 6 | `products` | Drinks and food | `category_id`, `has_sugar_level`, `is_visible`, `is_out_of_stock`, `deleted_at` |
| 7 | `product_sizes` | Price per size | `size` S/M/L/ONE, `price_usd`, `price_khr` |
| 8 | `product_addons` | Toppings (free now) | `name`, `price_usd` default 0 |
| 9 | `orders` | Customer orders | `(shop_id, order_no)` UNIQUE, `order_type`, `payment_method`, `status`, totals |
| 10 | `order_items` | Order lines (snapshot) | `product_name`, `size`, `sugar_level`, `quantity`, `note`, prices |
| 11 | `order_item_addons` | Chosen add-ons (snapshot) | `addon_name`, `price_usd` |
| 12 | `subscription_payments` | $1/month payments | `reference_no` UNIQUE, `status` pending/verified/rejected, `reviewed_by` |
| 13 | `admin_activity_logs` | Audit of admin actions | `action`, `target_type`, `target_id` |

## 4. Relationships

```mermaid
erDiagram
  admins ||--o{ subscription_payments : reviews
  admins ||--o{ admin_activity_logs : performs
  shops ||--o| shop_telegram_bots : "own bot"
  shops ||--o{ password_reset_otps : has
  shops ||--o{ categories : has
  shops ||--o{ products : has
  shops ||--o{ orders : receives
  shops ||--o{ subscription_payments : pays
  categories ||--o{ products : groups
  products ||--|{ product_sizes : priced_by
  products ||--o{ product_addons : offers
  orders ||--|{ order_items : contains
  products ||--o{ order_items : "referenced by"
  order_items ||--o{ order_item_addons : has
```

## 5. Business rules found in the design

1. **Subscription**: free for 90 days after signup, then $1/month. When `expires_at` passes, set `plan_status='closed'` and `closed_reason='expired'`. The public menu then shows screen 7, and the data is kept ("ទិន្នន័យ…ត្រូវបានរក្សាទុកទាំងអស់").
2. **Payment approval**: the owner pays $1 by KHQR and a `pending` row is created with a reference number. When the admin approves, it becomes `verified`, `expires_at` moves forward one month and `plan_status='paid'`. A rejected payment changes nothing.
3. **Admin close/reopen**: sets `plan_status='closed'` with `closed_reason='admin'`, or restores the status. Every change is written to `admin_activity_logs`.
4. **Slug** is chosen at registration, checked for availability live, and locked afterwards (lock icon in Settings).
5. **Order number** runs per shop (#1024). Read and increment `shops.next_order_no` inside the same transaction (`SELECT … FOR UPDATE`).
6. **Order snapshot**: the product name, size, price and add-ons are copied into `order_items`, so editing or deleting a product does not change old orders. Products are soft-deleted.
7. **Prices** are stored in both USD and KHR as the owner enters them (screen 15). `khr_per_usd` is only the default used to prefill the KHR field.
8. **Customer KHQR payment** uses the static QR image the shop uploaded. There is no bank API in the design, so the owner marks the order paid by hand (`orders.is_paid`).
9. **Telegram**: each shop owner connects their **own** bot (BotFather token) in Settings. It is stored encrypted in `shop_telegram_bots`, and one bot can belong to only one shop. Each new order is sent by that bot to `shops.telegram_chat_id`. The message id is saved so the customer can open it. The bot also delivers the password-reset OTP.
10. **Order status flow**: `new → preparing → completed` (or `cancelled` from new/preparing). The "Done" button on screen 13 sets `completed` and `completed_at`. `completed` and `cancelled` are final (enforced in `ShopOrderService`), and a cancelled order can't be marked paid.
10b. **Sessions**: `shops.token_version` / `admins.token_version` go up by one on password change, password reset and "log out on all devices". Every login token carries the version it was issued with, so older tokens stop working at once.
10c. **No duplicate orders**: `orders.idempotency_key` (unique per shop) stores the client's `Idempotency-Key`; a retried checkout returns the existing order.
11. **Uploads** (logo, product image, payment QR) are JPG or PNG under 2 MB. Store them in file/object storage and save only the URL.

## 6. Not stored in the database

- **Favorites** and the **cart** are kept in the browser (localStorage).
- **The shop QR code image** and its PNG/PDF downloads are generated from the shop URL when requested.
- **Dashboard numbers** are calculated from `orders` through views. Add a summary table later only if it gets slow.

## 7. Open questions to confirm

- Will customers ever need to track an order status page? If so, `orders.public_token` is already there for that link.
- Should add-ons ever have a price? The columns exist and default to 0.
- Should one owner be able to manage several shops, or should a shop have staff accounts? If so, split `shops` into `users` + `shops` + `shop_users`.
- Should subscription payments be confirmed automatically through the Bakong API, or approved by hand as in admin_3?
