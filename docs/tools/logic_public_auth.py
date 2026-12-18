"""Deep-logic content: PublicController and AuthController."""
from svg import flowchart, sequence, states

# ====================================================================== PublicController

def public():
    blocks = []

    blocks.append(dict(
        id="pub-menu", title="GET /shops/{slug} – load the menu",
        intro="The first call the customer website makes after the QR code is scanned. It never needs a login, "
              "so it must not leak anything about a closed shop's menu.",
        diagram=flowchart("pub-menu", [
            ("start", "GET /api/public/shops/{slug}|customer scans the table QR code"),
            ("sec", "RateLimitFilter|'public-read' rule: 600 GET / minute / IP", {"err": "429 TOO_MANY_REQUESTS|with Retry-After header", "side": "over limit"}),
            ("step", "Normalise the slug|trim + lower-case (InputRules.normalizeSlug)"),
            ("dec", "Shop exists and not deleted?|findBySlugAndDeletedAtIsNull", {"err": "404 NOT_FOUND|SHOP_NOT_FOUND"}),
            ("dec", "Shop is open?|planStatus ≠ CLOSED", {"info": "Return shop info only|open=false, categories=[], products=[] – the site shows 'shop closed'"}),
            ("db", "Load categories|ordered by sortOrder, then id"),
            ("db", "Load visible products|not deleted, visible=true, with sizes + add-ons", {"note": "out-of-stock products ARE returned – the site greys them out"}),
            ("ok", "200 PublicShop|id, name, phone, logo, payment QR, categories, products"),
        ], "Flowchart: load a shop menu"),
        points=[
            "Everything runs in one <b>read-only transaction</b>, so the menu is a consistent snapshot.",
            "A closed shop still answers <code>200</code> (not 404). The customer sees the shop name and a 'closed' message instead of an error page.",
            "Hidden and deleted products never leave the server. Out-of-stock ones do, so the customer knows the item exists.",
        ]))

    blocks.append(dict(
        id="pub-order", title="POST /shops/{slug}/orders – place an order (the most important flow)",
        intro="The customer sends only <b>what</b> they want (product ids, size, sugar, quantity, add-on ids). "
              "Every price, total and order number is decided by the server inside one database transaction.",
        diagram=flowchart("pub-order", [
            ("start", "POST /api/public/shops/{slug}/orders|body: CreateOrderRequest · optional Idempotency-Key header"),
            ("sec", "RateLimitFilter|'place-order' rule: 30 / minute / IP · JSON body ≤ 1 MB", {"err": "429 TOO_MANY_REQUESTS", "side": "over limit"}),
            ("dec", "Body passes @Valid?|items 1–50, quantity 1–99, name ≤ 100, note ≤ 255, ≤ 30 add-ons, enums known, no unknown JSON fields",
             {"err": "400 VALIDATION|fields map says which input is wrong"}),
            ("dec", "Idempotency-Key format OK?|empty, or 8–64 chars of A-Z a-z 0-9 _ -", {"err": "400 VALIDATION|field 'Idempotency-Key'"}),
            ("db", "Lock the shop row|SELECT … FROM shops WHERE slug=? FOR UPDATE",
             {"err": "404 NOT_FOUND|SHOP_NOT_FOUND", "side": "no shop", "down": "locked",
              "note": "Other orders for this shop now wait here until we commit"}),
            ("dec", "Same key used before for this shop?|orders.findByShopIdAndIdempotencyKey",
             {"ok": "201 · return the FIRST order|no new row, no second Telegram message", "side": "yes", "down": "no"}),
            ("dec", "Shop open?|planStatus ≠ CLOSED", {"err": "423 SHOP_CLOSED"}),
            ("dec", "Phone valid?|normalise to digits, Cambodian format", {"err": "400 VALIDATION|customerPhone"}),
            ("db", "Load products by id|keep only products of THIS shop", {"note": "a product id from another shop becomes 'unavailable'"}),
            ("step", "Price every line (OrderPricing.price)|size price + add-on prices, × quantity – see the next diagram",
             {"err": "400 VALIDATION|items[i].productId / size / sugarLevel / addonIds / quantity", "side": "invalid line"}),
            ("dec", "Order total within the cap?|≤ 400,000,000 ៛ and ≤ $100,000", {"err": "400 VALIDATION|ORDER_TOO_LARGE"}),
            ("step", "Number the order|orderNo = shop.nextOrderNo, then nextOrderNo + 1",
             {"note": "safe because the shop row is locked – no two orders get the same number"}),
            ("step", "Create the public token|32 random hex chars (used for the confirmation page)"),
            ("db", "INSERT order + items + add-ons|status NEW, paid=false, idempotency_key saved"),
            ("ext", "Publish OrderCreatedEvent|Telegram message is sent AFTER commit, in the background"),
            ("ok", "201 Created · PublicOrder|orderNo, items, totals (USD + KHR), status, publicToken"),
        ], "Flowchart: place an order"),
        points=[
            "<b>Money is never trusted from the browser.</b> The request has no price fields at all; strict JSON rejects unknown fields like <code>totalUsd</code>.",
            "<b>The shop row lock</b> (<code>PESSIMISTIC_WRITE</code>) does two jobs: order numbers stay 1, 2, 3… without gaps or duplicates, and two copies of the same request can't both pass the idempotency check.",
            "<b>Idempotency</b>: the customer site makes one random key per cart. A double-tap or a network retry sends the same key and gets the same order back. A database unique index <code>(shop_id, idempotency_key)</code> is the final safety net.",
            "<b>Telegram is not part of the transaction.</b> If Telegram is slow or down, the customer still gets their order instantly.",
            "Snapshots: each order item stores the product <i>name</i> and <i>prices</i> at order time, so later menu edits don't change old orders.",
        ]))

    blocks.append(dict(
        id="pub-pricing", title="OrderPricing.price – how one order line is priced",
        intro="A pure function (no database, easy to unit-test). It is called once per item, with the field prefix "
              "<code>items[i]</code> so the error tells the customer exactly which line is wrong.",
        diagram=flowchart("pub-pricing", [
            ("start", "price(product, size, sugarLevel, quantity, addonIds)"),
            ("dec", "Product usable?|exists, belongs to the shop, not deleted, visible", {"err": "400 · items[i].productId|PRODUCT_UNAVAILABLE"}),
            ("dec", "In stock?", {"err": "400 · items[i].productId|PRODUCT_OUT_OF_STOCK"}),
            ("dec", "1 ≤ quantity ≤ 99?", {"err": "400 · items[i].quantity|QUANTITY_RANGE"}),
            ("dec", "Size found?|no size sent → the default size (or the first one)", {"err": "400 · items[i].size|SIZE_INVALID"}),
            ("dec", "Product uses sugar level?", {"info": "Ignore the sugar value|sugarLevel stored as null", "side": "no", "down": "yes"}),
            ("dec", "Sugar is 0, 25, 50, 75 or 100?", {"err": "400 · items[i].sugarLevel|SUGAR_INVALID"}),
            ("dec", "Every add-on id belongs to THIS product?|duplicates are removed first", {"err": "400 · items[i].addonIds|ADDON_INVALID"}),
            ("step", "unit = size price + Σ add-on prices|USD rounded HALF_UP to 2 decimals; KHR as whole riel"),
            ("step", "line = unit × quantity"),
            ("dec", "Line within the cap?", {"err": "400 · items[i].quantity|ORDER_TOO_LARGE"}),
            ("ok", "PricedLine|size, add-ons, sugar, quantity, unit + line prices (USD & KHR)"),
        ], "Flowchart: price one order line"),
        points=[
            "Prices are kept in <b>two currencies</b> side by side (USD <code>BigDecimal</code>, KHR whole numbers). Nothing is converted with an exchange rate.",
            "The caps exist so a huge quantity can never overflow the <code>int</code> KHR column.",
            "Tested in <code>OrderPricingTest</code>.",
        ]))

    blocks.append(dict(
        id="pub-seq", title="Sequence – an order from tap to Telegram",
        intro="Who talks to whom, in time order. Notice that the Telegram message is sent <b>after</b> the database commit, on another thread.",
        diagram=sequence("pub-seq", [
            ("c", "Customer site|Next.js :3000", "web"), ("api", "PublicController|+ PublicService", "api"),
            ("db", "PostgreSQL", "db"), ("l", "Notification|listener (async)", "info"), ("tg", "Telegram", "ext")], [
            ("msg", "c", "api", "POST /shops/{slug}/orders + Idempotency-Key"),
            ("msg", "api", "db", "BEGIN · SELECT shop FOR UPDATE"),
            ("ret", "db", "api", "shop row (locked)"),
            ("msg", "api", "db", "find order with this key?"),
            ("ret", "db", "api", "none"),
            ("msg", "api", "db", "SELECT products WHERE id IN (…)"),
            ("self", "api", "OrderPricing: price each line, check caps"),
            ("msg", "api", "db", "INSERT order, items, add-ons · UPDATE next_order_no"),
            ("msg", "api", "db", "COMMIT (lock released)"),
            ("ret", "api", "c", "201 PublicOrder (orderNo, totals, publicToken)"),
            ("div", "after commit – separate thread"),
            ("msg", "api", "l", "OrderCreatedEvent(orderId)"),
            ("msg", "l", "db", "load order + shop"),
            ("async", "l", "tg", "sendMessage with the shop's own bot (or platform bot)"),
            ("ret", "tg", "l", "message_id"),
            ("msg", "l", "db", "save telegram_message_id"),
            ("note", ["l", "tg"], "If Telegram fails|the error is only logged – the order is already safe", "info"),
        ], "Sequence: place an order", spacing=190)))

    blocks.append(dict(
        id="pub-race", title="Sequence – two customers order at the same moment",
        intro="Why the shop row is locked: both requests want the next order number.",
        diagram=sequence("pub-race", [
            ("a", "Customer A", "web"), ("api", "API", "api"), ("db", "PostgreSQL|shops row", "db"), ("b", "Customer B", "web")], [
            ("msg", "a", "api", "POST order"),
            ("msg", "b", "api", "POST order (same moment)"),
            ("msg", "api", "db", "A: SELECT … FOR UPDATE"),
            ("ret", "db", "api", "A gets the lock · next_order_no = 41"),
            ("msg", "api", "db", "B: SELECT … FOR UPDATE"),
            ("note", "db", "B waits – row is locked by A", "dec"),
            ("msg", "api", "db", "A: insert order #41, next_order_no = 42, COMMIT"),
            ("ret", "db", "api", "B now gets the lock · next_order_no = 42"),
            ("msg", "api", "db", "B: insert order #42, next = 43, COMMIT"),
            ("ret", "api", "a", "201 order #41"),
            ("ret", "api", "b", "201 order #42"),
        ], "Sequence: two orders at once", spacing=210)))

    blocks.append(dict(
        id="pub-place", title="POST /orders – choose the shop by shopId / shopName",
        intro="A second way to order without a slug (for integrations). It only finds the shop; then it runs exactly the same order flow as above.",
        diagram=flowchart("pub-place", [
            ("start", "POST /api/public/orders|body: shopId and/or shopName + the order"),
            ("dec", "shopId or shopName given?", {"err": "400 VALIDATION|SHOP_REQUIRED on both fields"}),
            ("dec", "shopId given?", {"info": "Search by name|exact, case-insensitive, active shops only", "side": "no", "down": "yes"}),
            ("dec", "Shop with that id exists?", {"err": "404 NOT_FOUND|SHOP_NOT_FOUND"}),
            ("dec", "Name also given and different?", {"err": "400 VALIDATION|shopName: SHOP_NAME_MISMATCH", "side": "yes", "down": "no"}),
            ("step", "Run createOrder(shop.slug, …)|same lock, idempotency, prices, Telegram", {"end": True}),
        ], "Flowchart: resolve the shop") + flowchart("pub-place2", [
            ("start", "Search by name (when no shopId)"),
            ("dec", "Found at least one shop?", {"err": "404 NOT_FOUND|SHOP_NOT_FOUND"}),
            ("dec", "Exactly one?", {"err": "409 CONFLICT|SHOP_NAME_AMBIGUOUS – send shopId"}),
            ("step", "Run createOrder(shop.slug, …)"),
        ], "Flowchart: resolve the shop by name"),
        points=["Two shops may have the same name, so a name that matches several shops is refused instead of guessing."]))

    blocks.append(dict(
        id="pub-products", title="GET /products and GET /orders/{token}",
        intro="Product search for integrations, and the order confirmation page.",
        diagram=flowchart("pub-products", [
            ("start", "GET /api/public/products?shopId&shopName&categoryId&q&page&size"),
            ("step", "Clamp paging|page < 0 → 0 · size → 1…100 (default 20)"),
            ("step", "Build LIKE patterns|'Bean' → '%bean%'; % _ \\ in the input are escaped", {"note": "a user typing '%' can't match everything"}),
            ("db", "searchPublic query|visible, not deleted, shop not CLOSED · sorted by shop name, then menu order"),
            ("db", "Batch-load shops + category names|one query each (no N+1)"),
            ("ok", "200 PublicProductPage|items, page, size, totalElements, totalPages"),
        ], "Flowchart: search products") + flowchart("pub-token", [
            ("start", "GET /api/public/orders/{token}"),
            ("dec", "Token is 32 hex chars?", {"err": "404 NOT_FOUND|ORDER_NOT_FOUND (no database query)"}),
            ("dec", "Order with this token?|token compared lower-case", {"err": "404 NOT_FOUND"}),
            ("ok", "200 PublicOrder|status updates live as the shop works on it"),
        ], "Flowchart: get an order by token"),
        points=["The order page uses a random 128-bit token, not the order id, so nobody can read other people's orders by counting ids."]))
    return blocks


# ====================================================================== AuthController

def auth():
    blocks = []
    blocks.append(dict(
        id="auth-register", title="POST /shop/register – create a shop",
        intro="Creates the shop on a free trial and logs the owner in at once.",
        diagram=flowchart("auth-register", [
            ("start", "POST /api/auth/shop/register|name, slug, phone, password"),
            ("sec", "RateLimitFilter|'register': 5 / hour / IP", {"err": "429 TOO_MANY_REQUESTS", "side": "over limit"}),
            ("step", "Normalise slug + phone|slug lower-case, phone digits only"),
            ("dec", "All fields valid?|slug ^[a-z0-9-]{3,40}$ and not reserved · phone format · password ≥ 6 chars and ≤ 72 bytes",
             {"err": "400 VALIDATION|every wrong field listed at once"}),
            ("dec", "Slug free?", {"err": "409 CONFLICT|slug: SLUG_TAKEN"}),
            ("dec", "Phone free?", {"err": "409 CONFLICT|phone: PHONE_TAKEN"}),
            ("step", "Build the shop|planStatus FREE · trialEndsAt = expiresAt = now + trial_days (setting, default 90)"),
            ("step", "Hash the password|BCrypt"),
            ("db", "INSERT shop (saveAndFlush)", {"err": "409 CONFLICT|unique index hit by a parallel request", "side": "race lost",
                                                  "note": "the database unique index is the final guard"}),
            ("ok", "201 · JWT (role SHOP, ver = 0) + profile"),
        ], "Flowchart: register"),
        points=["Validation errors are collected into one map, so the form can mark every wrong field in one go.",
                "The trial length comes from the <code>app_settings</code> table, so the admin can change it without a deploy."]))

    blocks.append(dict(
        id="auth-login", title="POST /shop/login – login with lockout",
        intro="Phone + password. Built so an attacker learns nothing: unknown phones and wrong passwords look and <i>time</i> the same.",
        diagram=flowchart("auth-login", [
            ("start", "POST /api/auth/shop/login|phone, password"),
            ("sec", "RateLimitFilter|'shop-login': 10 / minute / IP", {"err": "429 TOO_MANY_REQUESTS", "side": "over limit"}),
            ("dec", "Account 'shop:{phone}' locked?|LoginGuard.checkNotLocked", {"err": "429 ACCOUNT_LOCKED|'try again in N minutes' + Retry-After", "side": "yes", "down": "no"}),
            ("db", "Find shop by phone (not deleted)"),
            ("step", "Always run BCrypt once|unknown phone → compare with a dummy hash", {"note": "same response time for 'no such phone' and 'wrong password'"}),
            ("dec", "Password matches?", {"err": "401 INVALID_CREDENTIALS|LoginGuard.onFailure (+1)"}),
            ("step", "LoginGuard.onSuccess|failure counter cleared"),
            ("db", "Save lastLoginAt"),
            ("ok", "200 · JWT (sub=shopId, role SHOP, ver=tokenVersion, 7 days) + profile"),
        ], "Flowchart: shop login"),
        points=["Passwords longer than 72 bytes are treated as wrong (BCrypt ignores bytes after 72, which could otherwise let a different password match)."]))

    blocks.append(dict(
        id="auth-guard", title="LoginGuard – how an account gets locked",
        intro="An in-memory counter per account key (<code>shop:{phone}</code>, <code>admin:{email}</code>, <code>shop-pw:{id}</code>, <code>admin-pw:{id}</code>). "
              "It works next to the per-IP rate limit, so spreading attempts over many IPs still locks the account.",
        diagram=states("auth-guard", 860, 300, {
            "clean": (120, 95, "ok", "No failures|counter empty", 170),
            "count": (430, 95, "dec", "Counting|1 … 4 failures inside a 15-minute window", 210),
            "locked": (740, 95, "err", "Locked 15 min|every try → 429 ACCOUNT_LOCKED", 190),
        }, [
            ("clean", "count", "wrong password", {"bend": -30, "ly": -6}),
            ("count", "clean", "correct password\nor 15-min window passed", {"bend": -30, "colour": "#1f7a4d", "ly": 14}),
            ("count", "locked", "5th failure", {"colour": "#b3261e", "ly": -12}),
            ("locked", "clean", "15 minutes pass – counter starts again", {"bend": -150, "dash": True, "ly": 10}),
        ], "State diagram: LoginGuard"),
        points=["A wrong 2FA code also counts as a failure.",
                "A successful password reset clears the lock, so the real owner isn't stuck.",
                "Memory is bounded (200,000 keys) and old entries are cleaned every minute."]))

    blocks.append(dict(
        id="auth-reset-seq", title="Forgot password – the three steps together",
        intro="The code travels by Telegram (the shop's own bot), never in the HTTP answer.",
        diagram=sequence("auth-reset-seq", [
            ("o", "Owner|shop site", "web"), ("api", "AuthController|ShopAuthService", "api"),
            ("db", "PostgreSQL", "db"), ("tg", "Telegram|owner's chat", "ext")], [
            ("div", "1 · request a code"),
            ("msg", "o", "api", "POST /forgot-password/request {phone}"),
            ("msg", "api", "db", "mark older unused codes as used · INSERT new code (BCrypt hash, expires in 10 min)"),
            ("async", "api", "tg", "6-digit code (via the shop's bot)"),
            ("ret", "api", "o", "204 – always, even for an unknown phone"),
            ("div", "2 · verify the code"),
            ("msg", "o", "api", "POST /forgot-password/verify {phone, code}"),
            ("msg", "api", "db", "latest unused code: not expired, attempts < 5, hash matches?"),
            ("ret", "api", "o", "200 {resetToken} (JWT, 15 min, holds shopId + codeId)"),
            ("div", "3 · set the new password"),
            ("msg", "o", "api", "POST /forgot-password/reset {resetToken, newPassword}"),
            ("msg", "api", "db", "code used · new hash · token_version + 1"),
            ("ret", "api", "o", "204 – every old login token now fails"),
        ], "Sequence: forgot password", spacing=215)))

    blocks.append(dict(
        id="auth-reset-steps", title="Forgot password – the checks inside each step",
        intro="Step 1 (request), step 2 (verify) and step 3 (reset).",
        diagram=flowchart("auth-req", [
            ("start", "requestReset(phone)"),
            ("dec", "≤ 3 codes for this phone in 15 min?", {"info": "Return 204 silently|no new code is sent", "side": "too many", "down": "ok"}),
            ("dec", "Shop with this phone?", {"info": "Return 204 silently|log only – no account enumeration"}),
            ("db", "Invalidate the previous unused code|then save the new one as a BCrypt hash"),
            ("dec", "A bot exists and the chat is linked?", {"info": "Not sent|dev: code written to the log · production: warning only"}),
            ("ext", "Send the code to the owner's Telegram"),
            ("ok", "204 No Content"),
        ], "Flowchart: request a reset code") + flowchart("auth-verify", [
            ("start", "verifyCode(phone, code)"),
            ("dec", "Shop + latest unused code exist?", {"err": "400 INVALID_CODE"}),
            ("dec", "Not expired and attempts < 5?", {"err": "400 INVALID_CODE|code is dead – request a new one"}),
            ("dec", "6 digits and hash matches?", {"err": "400 INVALID_CODE|attempts + 1 (saved even though we throw)"}),
            ("step", "verifiedAt = now"),
            ("ok", "200 resetToken|JWT type 'reset', 15 minutes"),
        ], "Flowchart: verify the code") + flowchart("auth-reset", [
            ("start", "resetPassword(resetToken, newPassword)"),
            ("dec", "New password valid?", {"err": "400 VALIDATION|newPassword: PASSWORD_SHORT"}),
            ("dec", "Reset token signature + expiry OK?", {"err": "400 INVALID_CODE|INVALID_RESET_TOKEN"}),
            ("dec", "Its code is verified and not used yet?", {"err": "400 INVALID_CODE|a reset token works only once"}),
            ("db", "Mark code used · save new hash · bumpTokenVersion()"),
            ("step", "LoginGuard.onSuccess|unlock the account"),
            ("ok", "204 No Content"),
        ], "Flowchart: reset the password"),
        points=["<code>verifyCode</code> uses <code>@Transactional(noRollbackFor = ApiException.class)</code>: the wrong-attempt counter is saved even though an error is returned. Without this, guessing would be unlimited.",
                "Codes are stored only as BCrypt hashes, so a database leak doesn't reveal live codes."]))

    blocks.append(dict(
        id="auth-admin", title="POST /admin/login – password + 2FA",
        intro="Same lockout and timing rules as shop login, plus an optional TOTP code (Google Authenticator).",
        diagram=flowchart("auth-admin", [
            ("start", "POST /api/auth/admin/login|email, password, code"),
            ("sec", "RateLimitFilter|'admin-login': 5 / minute / IP", {"err": "429 TOO_MANY_REQUESTS", "side": "over limit"}),
            ("dec", "Account 'admin:{email}' locked?", {"err": "429 ACCOUNT_LOCKED", "side": "yes", "down": "no"}),
            ("step", "BCrypt check (dummy hash if unknown email)"),
            ("dec", "Password matches?", {"err": "401 INVALID_CREDENTIALS|failure counted"}),
            ("dec", "2FA turned on for this admin?", {"info": "Skip the code check", "side": "no", "down": "yes"}),
            ("dec", "TOTP code valid?|30-second steps, ±1 step allowed", {"err": "400 INVALID_CODE|also counted as a failure"}),
            ("ok", "200 · JWT (role ADMIN, 12 hours) + admin info"),
        ], "Flowchart: admin login")))

    blocks.append(dict(
        id="auth-slug", title="GET /shop/slug-available",
        intro="Live check while the owner types the shop web address.",
        diagram=flowchart("auth-slug", [
            ("start", "GET /api/auth/shop/slug-available?slug=…"),
            ("sec", "RateLimitFilter|'slug-check': 60 / minute / IP", {"err": "429", "side": "over limit"}),
            ("dec", "Matches ^[a-z0-9-]{3,40}$ and not reserved?|reserved: admin, api, shop, www, menu, … · no leading or trailing -", {"info": "{ available: false }"}),
            ("dec", "No shop uses it (even deleted ones)?", {"info": "{ available: false }"}),
            ("ok", "{ available: true }"),
        ], "Flowchart: slug check"),
        points=["This is only a hint for the form. <code>register</code> checks again, and the unique index decides in the end."]))
    return blocks
