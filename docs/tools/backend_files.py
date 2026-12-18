"""Hand-written explanations used by build_backend_docs.py.

FILES: one plain-English explanation per Java class (key = class name).
CONTROLLERS: per-controller summary, who calls it, and a walk-through of one request through the files.
"""

FILES = {
    # ---------------------------------------------------------------- app
    "MorningBeanApplication": "The program's starting point (<code>main</code>). Turns on Spring Boot, scheduled jobs (<code>@EnableScheduling</code>), background work (<code>@EnableAsync</code>) and reads the <code>app.*</code> settings into AppProperties.",

    # ---------------------------------------------------------------- controllers
    "PublicController": "HTTP entry point for the customer website: menu, products, placing an order, and the order confirmation page. No login.",
    "AuthController": "HTTP entry point for login, shop registration and the 3-step forgot-password flow. No login needed (it is what gives you a token).",
    "ShopController": "HTTP entry point for the shop owner's account: profile, password, uploads, Telegram bot, dashboard and subscription. Needs a SHOP token.",
    "ShopMenuController": "HTTP entry point for managing the menu: categories and products. Needs a SHOP token.",
    "ShopOrderController": "HTTP entry point for the orders screen behind the counter: list, poll for new orders, change status/paid. Needs a SHOP token.",
    "AdminController": "HTTP entry point for the platform owner: shops, close/reopen, subscription payments. Needs an ADMIN token.",
    "TelegramWebhookController": "Receives messages Telegram sends to the optional platform bot and links a shop's chat when the owner presses Start. Protected by a secret in the URL.",

    # ---------------------------------------------------------------- services
    "PublicService": "Business logic for the customer side: builds the public menu, finds the shop for an order, locks the shop row, prices every line, numbers and saves the order, handles the Idempotency-Key and publishes OrderCreatedEvent.",
    "PublicProductService": "Public product search with paging and safe LIKE patterns, plus 'get one product'. Only visible products of shops that are not closed.",
    "OrderPricing": "Pure price calculator for one order line (size price + add-ons) × quantity, with every availability and range check. No database access, so it is easy to unit-test.",
    "ShopAuthService": "Shop accounts: slug check, register, login (with LoginGuard and constant-time behaviour), password reset codes, change password and logout on all devices.",
    "AdminAuthService": "Admin accounts: login with password + optional 2FA (TOTP), change password, logout on all devices, 'who am I'.",
    "Totp": "Time-based one-time password (Google Authenticator) maths: checks a 6-digit code against the admin's secret, allowing ±30 seconds of clock drift.",
    "ShopProfileService": "Reads and updates the shop profile (name, phone, sound, QR type) and stores logo / payment-QR uploads.",
    "SettingsService": "Reads platform settings from the <code>app_settings</code> table (trial days, monthly fee) with safe defaults.",
    "SubscriptionService": "Subscription page data (days left, trial days used, fee, platform KHQR, payment history) and creating a PENDING payment.",
    "UploadService": "Saves an uploaded image: size limit 2 MB, JPEG/PNG only, checks the file's real first bytes, random file name, stays inside the upload folder.",
    "ShopExpiryJob": "Scheduled job (every hour) that closes FREE/PAID shops whose <code>expiresAt</code> has passed, in one bulk UPDATE.",
    "CategoryService": "Category list with product counts, create, rename, delete (products keep living without a category) and drag-and-drop reorder.",
    "ProductService": "Product list/search, create, update (replaces sizes and add-ons), soft delete and quick toggles (visible, out of stock), with all menu validation rules.",
    "ShopOrderService": "Orders for one day with filters and search, polling for new orders, the status state machine (<code>canMove</code>) with a row lock, and the dashboard numbers.",
    "AdminService": "Admin lists with filters and paging, closing/reopening shops, approving/rejecting payments (extends the shop's expiry), and writing the admin activity log.",
    "TelegramService": "Low-level Telegram Bot API client: getMe, sendMessage, getUpdates, deleteWebhook. Every call takes the bot token, because each shop has its own bot.",
    "ShopTelegramService": "Per-shop Telegram: picks which bot sends (shop's own bot or platform bot), saves the bot token encrypted, creates the link, verifies Start was pressed, sends test messages.",
    "TelegramMessages": "The Khmer text of every Telegram message (new order, reset code, linked, welcome, test). Sent as plain text, so customer-typed names and notes can't inject formatting or links.",
    "OrderNotificationListener": "Listens for OrderCreatedEvent after the order is committed and sends the new-order Telegram message in the background. Errors are only logged.",

    # ---------------------------------------------------------------- events
    "OrderCreatedEvent": "A tiny message object <code>(orderId)</code> published when an order is saved. It decouples ordering from Telegram.",

    # ---------------------------------------------------------------- dto
    "MenuDtos": "Request/response shapes (Java records) for menus: public shop & products, shop categories & products, product requests with validation rules.",
    "OrderDtos": "Request/response shapes for orders: CreateOrderRequest / PlaceOrderRequest (with validation), PublicOrder, ShopOrder, counts and the PATCH body.",
    "AuthDtos": "Request/response shapes for auth: register, login, forgot-password steps, change password, token responses, admin user.",
    "ShopDtos": "Request/response shapes for the shop account: profile, update request, Telegram settings, dashboard, subscription and payments.",
    "AdminDtos": "Request/response shapes for the admin site: shop pages and details, payment pages, summaries, reject reason.",

    # ---------------------------------------------------------------- repositories
    "ShopRepository": "Database access for <code>shops</code>: find by slug/phone/id, row locks (<code>lockBySlug</code>, <code>lockById</code>), counts, name search, the bulk expiry update, token version lookup.",
    "SubscriptionPaymentRepository": "Database access for <code>subscription_payments</code>: history per shop, reference-number check, row lock, counts and monthly revenue.",
    "AppSettingRepository": "Database access for <code>app_settings</code> (key/value platform settings).",
    "CategoryRepository": "Database access for <code>categories</code>: per shop in menu order, name uniqueness checks, max sort order.",
    "ProductRepository": "Database access for <code>products</code>: visible/active lists, public search query, counts per category, clearing a category, max sort order.",
    "OrderRepository": "Database access for <code>orders</code>: by public token, by idempotency key, by day, newer-than-id polling, row lock, sales totals and top products.",
    "PasswordResetOtpRepository": "Database access for <code>password_reset_otps</code>: latest unused code for a shop, find by id + shop.",
    "AdminRepository": "Database access for <code>admins</code>: find by e-mail, token version lookup.",
    "AdminActivityLogRepository": "Database access for <code>admin_activity_logs</code> (insert only: who did what, when).",
    "ShopTelegramBotRepository": "Database access for <code>shop_telegram_bots</code>: the shop's own bot (encrypted token), find by Telegram bot id.",

    # ---------------------------------------------------------------- domain entities
    "Shop": "Entity for table <code>shops</code>: name, slug, phone, password hash, plan status and dates, next order number, Telegram chat, token version. <code>isOpen()</code> = not CLOSED.",
    "Admin": "Entity for table <code>admins</code>: e-mail, password hash, 2FA secret, token version.",
    "AdminActivityLog": "Entity for table <code>admin_activity_logs</code>: admin id, action, target, JSON details.",
    "AppSetting": "Entity for table <code>app_settings</code>: one key and its value.",
    "Category": "Entity for table <code>categories</code>: shop id, name, sort order.",
    "Product": "Entity for table <code>products</code>: name, description, image, flags (sugar level, visible, out of stock), soft-delete date, and its sizes and add-ons.",
    "ProductSize": "Entity for table <code>product_sizes</code>: size, USD price, KHR price, default flag. Belongs to a Product.",
    "ProductAddon": "Entity for table <code>product_addons</code>: name, USD price, KHR price, order. Belongs to a Product.",
    "CustomerOrder": "Entity for table <code>orders</code>: order number, customer, type, payment, status, paid, totals, public token, idempotency key, its items.",
    "OrderItem": "Entity for table <code>order_items</code>: a snapshot of the product name, size, sugar, quantity and prices at order time.",
    "OrderItemAddon": "Entity for table <code>order_item_addons</code>: snapshot of each chosen add-on and its price.",
    "PasswordResetOtp": "Entity for table <code>password_reset_otps</code>: hashed code, expiry, attempts, verified/used dates.",
    "SubscriptionPayment": "Entity for table <code>subscription_payments</code>: amount, months, method, reference no., status, review info, paid period.",
    "ShopTelegramBot": "Entity for table <code>shop_telegram_bots</code>: the shop's own bot id, username, encrypted token and a short hint.",

    # ---------------------------------------------------------------- enums
    "OrderStatus": "Enum: NEW, PREPARING, COMPLETED, CANCELLED.",
    "OrderType": "Enum: DINE_IN, TAKEAWAY.",
    "PaymentMethod": "Enum (customer order): CASH, KHQR.",
    "PaymentQrType": "Enum (which QR the shop shows): KHQR, ABA.",
    "PlanStatus": "Enum: FREE (trial), PAID, CLOSED.",
    "ClosedReason": "Enum: EXPIRED, ADMIN.",
    "Size": "Enum: S, M, L, ONE.",
    "SubscriptionMethod": "Enum (how the shop paid the platform): KHQR_BAKONG, ABA, CASH, OTHER.",
    "SubscriptionPaymentStatus": "Enum: PENDING, VERIFIED, REJECTED.",

    # ---------------------------------------------------------------- common
    "ApiError": "The JSON error body every failed request returns: <code>{error, message, fields?}</code>.",
    "ApiException": "The exception services throw to stop a request with a status and code (helpers: validation 400, notFound 404, conflict 409, shopClosed 423 …).",
    "TooManyRequestsException": "An ApiException for 429 that also carries the Retry-After seconds.",
    "GlobalExceptionHandler": "Turns every exception (ApiException, validation errors, bad JSON, unknown fields, too-large upload, anything unexpected) into the same ApiError JSON. Never leaks stack traces.",
    "DtoMapper": "Converts entities into response DTOs (one place for money formatting, dates in Phnom Penh time, full image URLs).",
    "InputRules": "Shared input rules: normalise phone and slug, phone/slug/password checks, reserved slugs, random tokens and OTP codes.",
    "Msg": "All Khmer user-facing messages in one place.",
    "AppTime": "Time helpers. Every 'today' and 'this month' uses the Asia/Phnom_Penh time zone.",
    "Khqr": "Builds and validates KHQR (Bakong) payment strings, including the CRC16 checksum, so the subscription QR always scans.",
    "SecretCipher": "AES-256-GCM encryption for small secrets (shop bot tokens) before they are stored.",

    # ---------------------------------------------------------------- config
    "AppProperties": "All <code>app.*</code> settings from application.yml / environment variables as typed records (JWT, CORS, Telegram, platform KHQR, upload folder, seed, security).",
    "SecurityConfig": "Spring Security setup: which URL needs which role, stateless JWT, CORS, security headers, and the order of the filters (rate limit → JWT).",
    "WebConfig": "Serves uploaded images at <code>/uploads/**</code> and creates the HTTP client for Telegram with short timeouts.",
    "OpenApiConfig": "Swagger / OpenAPI documentation setup (groups, the Authorize button, examples).",
    "ProductionSafetyCheck": "Refuses to start in production with development defaults (weak secrets, demo data, Swagger on, invalid KHQR …).",

    # ---------------------------------------------------------------- security
    "RateLimitFilter": "First filter on every /api request: per-IP limits (strict ones for login, register, reset, orders, uploads, Telegram) and a 1 MB JSON body limit. Over the limit → 429.",
    "RateLimiter": "In-memory counter used by RateLimitFilter and the reset-code limit (N hits per time window per key).",
    "JwtAuthFilter": "Reads <code>Authorization: Bearer …</code>, checks the JWT and its version, and tells Spring who the caller is.",
    "JwtService": "Creates and checks JWTs (HS256): access tokens (id, role, version) and short password-reset tokens.",
    "SessionValidator": "On every logged-in request, checks that the token's version still equals the account's token_version (makes logout-all and password change work at once).",
    "LoginGuard": "Locks an account for 15 minutes after 5 wrong passwords, whatever IP they come from.",
    "AuthPrincipal": "Who is calling: <code>(id, role)</code> taken from the token.",
    "CurrentUser": "Helper controllers use to read the caller's shop id or admin id from the security context.",
    "Role": "Enum: SHOP, ADMIN.",
    "JsonSecurityHandlers": "Returns JSON (not HTML) for 401 Unauthorized and 403 Forbidden.",

    # ---------------------------------------------------------------- seed
    "DevSeeder": "Fills an empty development database with demo shops, menus, orders and an admin. Off in production.",
}

# Files every API request passes through, whatever the controller.
PIPELINE = ["SecurityConfig", "RateLimitFilter", "RateLimiter", "JwtAuthFilter", "JwtService", "SessionValidator",
            "AuthPrincipal", "Role", "JsonSecurityHandlers", "GlobalExceptionHandler", "ApiError", "ApiException",
            "TooManyRequestsException"]

CONTROLLERS = {
    "PublicController": dict(
        folder="publicapi", base="/api/public", auth="None (public)", pill="open",
        caller="Customer website (:3000) after scanning the table QR code; also usable by integrations.",
        summary="Shows a shop's menu to customers and takes their orders. It is the only place orders are created. "
                "The customer sends only product ids, size, sugar level, quantity and add-on ids; the server looks up every price, "
                "checks the shop is open, numbers the order and tells the shop on Telegram.",
        walk=("POST /api/public/shops/{slug}/orders", [
            ("RateLimitFilter", "allows at most 30 orders per minute from one IP"),
            ("PublicController", "<code>createOrder()</code> receives the JSON; <code>@Valid</code> checks OrderDtos.CreateOrderRequest"),
            ("PublicService", "<code>createOrder()</code> starts one database transaction"),
            ("ShopRepository", "<code>lockBySlug()</code> locks the shop row (SELECT … FOR UPDATE)"),
            ("OrderRepository", "<code>findByShopIdAndIdempotencyKey()</code> returns the earlier order if this is a retry"),
            ("ProductRepository", "<code>findByIdIn()</code> loads the products"),
            ("OrderPricing", "<code>price()</code> prices each line and checks size, sugar, add-ons, quantity"),
            ("CustomerOrder / OrderItem / OrderItemAddon", "the new rows are built with price snapshots"),
            ("OrderRepository", "<code>save()</code> inserts the order; Shop.nextOrderNo goes up by one"),
            ("OrderCreatedEvent", "is published; after commit OrderNotificationListener sends Telegram in the background"),
            ("DtoMapper", "<code>publicOrder()</code> builds the response → 201 Created"),
        ])),
    "AuthController": dict(
        folder="auth", base="/api/auth", auth="None (it issues tokens)", pill="open",
        caller="Shop website (:3001) login, register and forgot-password pages; admin website (:3002) login page.",
        summary="Creates shop accounts and gives out login tokens (JWT). Shop owners log in with phone + password, admins with "
                "e-mail + password + optional 2FA code. Forgotten shop passwords are reset with a 6-digit code sent to the shop's Telegram. "
                "Every login is protected by per-IP rate limits and per-account lockout.",
        walk=("POST /api/auth/shop/login", [
            ("RateLimitFilter", "allows at most 10 login attempts per minute from one IP"),
            ("AuthController", "<code>login()</code> receives AuthDtos.ShopLoginRequest"),
            ("ShopAuthService", "<code>login()</code> normalises the phone with InputRules"),
            ("LoginGuard", "<code>checkNotLocked()</code> refuses a locked account (429)"),
            ("ShopRepository", "<code>findByPhoneAndDeletedAtIsNull()</code> loads the Shop"),
            ("PasswordEncoder (BCrypt)", "compares the password; unknown phones are compared with a dummy hash so timing is the same"),
            ("LoginGuard", "<code>onFailure()</code> or <code>onSuccess()</code> updates the counter"),
            ("JwtService", "<code>issueAccessToken(id, SHOP, tokenVersion)</code> creates the token"),
            ("DtoMapper", "<code>shopProfile()</code> → 200 with token + profile"),
        ])),
    "ShopController": dict(
        folder="shop", base="/api/shop", auth="SHOP token", pill="shop",
        caller="Shop website (:3001): settings, Telegram, dashboard and subscription pages.",
        summary="Everything about the shop owner's own account: profile and settings, password change and logout on all devices, "
                "image uploads, connecting the shop's own Telegram bot, the dashboard numbers, and paying the monthly subscription. "
                "It is the controller with the most related files because it brings together four features (shop, auth, telegram, orders).",
        walk=("PUT /api/shop/me/password", [
            ("RateLimitFilter", "general limit of 300 requests per minute"),
            ("JwtAuthFilter + JwtService", "checks the token signature and expiry"),
            ("SessionValidator", "checks the token version against <code>shops.token_version</code>"),
            ("SecurityConfig", "requires role SHOP for /api/shop/**"),
            ("ShopController", "<code>changePassword()</code> gets the shop id from CurrentUser"),
            ("ShopAuthService", "<code>changePassword()</code>: LoginGuard check, current password, new password rules"),
            ("Shop", "<code>bumpTokenVersion()</code> – every older token stops working"),
            ("ShopRepository", "<code>saveAndFlush()</code> stores the new hash and version"),
            ("JwtService", "issues a fresh token for this device → 200 {token}"),
        ])),
    "ShopMenuController": dict(
        folder="shopmenu", base="/api/shop", auth="SHOP token", pill="shop",
        caller="Shop website (:3001): menu pages (categories, product list, product form).",
        summary="Lets the shop owner build the menu: categories (create, rename, delete, reorder) and products with sizes, prices in USD and KHR, "
                "add-ons, sugar-level option, photo, and quick 'hide' / 'out of stock' toggles. Deleting a product is a soft delete so old orders stay correct.",
        walk=("PUT /api/shop/products/{id}", [
            ("Security filters", "rate limit, JWT, token version, role SHOP"),
            ("ShopMenuController", "<code>updateProduct()</code>; <code>@Valid</code> checks MenuDtos.ProductRequest"),
            ("ProductService", "<code>update()</code> finds the product with the shop id from the token"),
            ("ProductRepository", "<code>findByIdAndShopIdAndDeletedAtIsNull()</code> (another shop's id → 404)"),
            ("CategoryRepository", "<code>findByIdAndShopId()</code> checks the category belongs to this shop"),
            ("ProductService", "<code>validate()</code>: no duplicate sizes, at most one default, unique add-on names"),
            ("Product / ProductSize / ProductAddon", "old sizes and add-ons are removed and flushed, new ones added"),
            ("DtoMapper", "<code>shopProduct()</code> → 200"),
        ])),
    "ShopOrderController": dict(
        folder="shoporder", base="/api/shop/orders", auth="SHOP token", pill="shop",
        caller="Shop website (:3001): the orders screen behind the counter (polls every few seconds).",
        summary="The barista's screen. Lists today's (or any day's) orders with search and filters, returns orders newer than the last one seen so the "
                "site can play a sound, and moves each order through NEW → PREPARING → COMPLETED (or CANCELLED) and marks it paid.",
        walk=("PATCH /api/shop/orders/{id}", [
            ("Security filters", "rate limit, JWT, token version, role SHOP"),
            ("ShopOrderController", "<code>patch()</code> receives OrderDtos.OrderPatchRequest"),
            ("ShopOrderService", "<code>patch()</code> in one transaction"),
            ("OrderRepository", "<code>lockByIdAndShopId()</code> locks the order row (another shop's order → 404)"),
            ("ShopOrderService", "<code>canMove(from, to)</code> checks the status rule → 409 if not allowed"),
            ("CustomerOrder", "status / completedAt / paid are updated"),
            ("OrderRepository", "<code>saveAndFlush()</code>"),
            ("DtoMapper", "<code>shopOrder()</code> → 200"),
        ])),
    "AdminController": dict(
        folder="admin", base="/api/admin", auth="ADMIN token", pill="admin",
        caller="Admin website (:3002): shops page, payments page, account settings.",
        summary="The platform owner's tools: see and search all shops, close or reopen a shop, review subscription payments "
                "(approve extends the shop's paid period, reject stores a reason), and manage the admin's own password and sessions. "
                "Every change is written to the admin activity log.",
        walk=("POST /api/admin/payments/{id}/approve", [
            ("Security filters", "rate limit, JWT, token version, role ADMIN"),
            ("AdminController", "<code>approve()</code> gets the admin id from CurrentUser"),
            ("AdminService", "<code>approve()</code> in one transaction"),
            ("SubscriptionPaymentRepository", "<code>lockById()</code> locks the payment; must be PENDING (else 409)"),
            ("ShopRepository", "<code>lockById()</code> locks the shop"),
            ("AdminService", "<code>extend()</code>: new expiry = later of (expiresAt, now) + months, in Phnom Penh time"),
            ("Shop / SubscriptionPayment", "shop → PAID; payment → VERIFIED with reviewer and period"),
            ("AdminActivityLogRepository", "saves an AdminActivityLog 'payment.approve'"),
            ("DtoMapper", "<code>adminPayment()</code> → 200"),
        ])),
    "TelegramWebhookController": dict(
        folder="telegram", base="/api/telegram/webhook", auth="Secret in the URL", pill="secret",
        caller="Telegram's servers, only when the optional platform bot has a webhook set.",
        summary="Receives updates from Telegram for the platform bot. When a shop owner opens the link and presses Start, Telegram sends "
                "'/start &lt;token&gt;'; this controller finds the shop with that one-time token and saves the owner's chat id so new orders can be sent there. "
                "The same <code>telegram/</code> folder also holds the services that send all Telegram messages.",
        walk=("POST /api/telegram/webhook/{secret}", [
            ("RateLimitFilter", "general limit"),
            ("SecurityConfig", "the path is public (Telegram has no token) …"),
            ("TelegramWebhookController", "… so the controller compares the secret in constant time (wrong → 404)"),
            ("TelegramWebhookController", "reads message.text and chat.id from the JSON"),
            ("ShopRepository", "<code>findByTelegramLinkToken()</code> finds the shop"),
            ("Shop", "chat id, username and linked date saved; link token cleared"),
            ("TelegramService + TelegramMessages", "sends the 'linked' message"),
            ("—", "200 OK to Telegram"),
        ])),
}
