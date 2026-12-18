"""Deep-logic content: ShopController, ShopMenuController, ShopOrderController, AdminController, TelegramWebhookController."""
from svg import flowchart, sequence, states


def token_gate(uid, role):
    """The security gate every /api/shop or /api/admin request passes first."""
    path = "/api/shop/**" if role == "SHOP" else "/api/admin/**"
    return flowchart(uid, [
        ("start", f"Any request to {path}|Authorization: Bearer <JWT>"),
        ("sec", "RateLimitFilter|general 300 / minute / IP (+ stricter rules for uploads, Telegram)", {"err": "429 TOO_MANY_REQUESTS", "side": "over limit"}),
        ("sec", "JwtAuthFilter: signature + expiry OK?|HS256 with JWT_SECRET", {"err": "401 UNAUTHORIZED|request stays anonymous", "side": "bad / expired"}),
        ("sec", "SessionValidator: token 'ver' = account token_version?|one small SELECT per request",
         {"err": "401 UNAUTHORIZED|password changed, logged out everywhere, or account deleted", "side": "revoked",
          "note": "this is what makes logout-all and password change take effect at once"}),
        ("sec", f"Role is {role}?|SecurityConfig: hasRole('{role}')", {"err": "403 FORBIDDEN|e.g. a SHOP token on /api/admin", "side": "wrong role"}),
        ("step", f"Controller method runs|CurrentUser.{'shopId' if role == 'SHOP' else 'adminId'}() = token 'sub'",
         {"note": "the id ALWAYS comes from the token, never from the URL or body"}),
    ], f"Flowchart: {role} token check")


# ====================================================================== ShopController

def shop():
    b = []
    b.append(dict(
        id="shop-gate", title="Before any method runs – the SHOP token gate",
        intro="Every endpoint on this page (and on ShopMenuController / ShopOrderController) goes through these checks first.",
        diagram=token_gate("shop-gate", "SHOP"),
        points=["Because the shop id is read from the token, a shop can never read or change another shop's data by changing an id in the URL.",
                "Each service also loads the shop with <code>findByIdAndDeletedAtIsNull</code>; a deleted shop gets 401."]))

    b.append(dict(
        id="shop-password", title="PUT /me/password – change password",
        intro="Needs the current password. On success every other device is logged out, and this device gets a fresh token so it stays logged in.",
        diagram=flowchart("shop-password", [
            ("start", "PUT /api/shop/me/password|currentPassword, newPassword"),
            ("dec", "Key 'shop-pw:{shopId}' locked?|LoginGuard", {"err": "429 ACCOUNT_LOCKED", "side": "yes", "down": "no",
                                                               "note": "stops a thief with a stolen token from guessing the password"}),
            ("dec", "Current password correct?", {"err": "400 VALIDATION|currentPassword: CURRENT_PASSWORD_WRONG (+1 failure)"}),
            ("dec", "New password ≥ 6 chars, ≤ 72 bytes?", {"err": "400 VALIDATION|newPassword: PASSWORD_SHORT"}),
            ("dec", "New password different from the old one?", {"err": "400 VALIDATION|newPassword: PASSWORD_SAME"}),
            ("db", "Save new BCrypt hash · token_version + 1"),
            ("ok", "200 { token }|new JWT with the new version – the site stores it"),
        ], "Flowchart: change password")))

    b.append(dict(
        id="shop-revoke", title="Sequence – how old tokens stop working",
        intro="A JWT can't be 'deleted' because the server doesn't store it. Instead each token carries a version number (<code>ver</code>). Raising the version in the database makes every older token invalid.",
        diagram=sequence("shop-revoke", [
            ("p", "Phone|old token ver=3", "web"), ("l", "Laptop|owner", "web"), ("api", "API", "api"), ("db", "shops.token_version", "db")], [
            ("note", "db", "token_version = 3", "info"),
            ("msg", "l", "api", "POST /me/logout-all   (or PUT /me/password)"),
            ("msg", "api", "db", "token_version = 4"),
            ("ret", "api", "l", "204 (logout-all) · or 200 {token ver=4} (password)"),
            ("msg", "p", "api", "GET /api/shop/orders  (ver=3)"),
            ("msg", "api", "db", "SessionValidator: current version?"),
            ("ret", "db", "api", "4"),
            ("ret", "api", "p", "401 UNAUTHORIZED → phone shows the login page"),
        ], "Sequence: revoke tokens", spacing=200)))

    b.append(dict(
        id="shop-update", title="PUT /me – update shop info",
        intro="Name, phone, sound on/off and which payment QR type customers see.",
        diagram=flowchart("shop-update", [
            ("start", "PUT /api/shop/me|name, phone, soundEnabled, paymentQrType"),
            ("dec", "@Valid body?|name 1–150, phone ≤ 20, known enum", {"err": "400 VALIDATION"}),
            ("dec", "Phone valid after normalising?", {"err": "400 VALIDATION|phone: PHONE_INVALID"}),
            ("dec", "No OTHER shop uses this phone?|existsByPhoneAndIdNot", {"err": "409 CONFLICT|phone: PHONE_TAKEN"}),
            ("db", "Save|soundEnabled only changes if it was sent"),
            ("ok", "200 ShopProfile"),
        ], "Flowchart: update the shop"),
        points=["The phone is also the login, so it must stay unique across shops."]))

    b.append(dict(
        id="shop-upload", title="POST /uploads, /me/logo, /me/payment-qr – image upload",
        intro="All three use <code>UploadService.storeImage</code>. The file is checked by its real bytes, not only by what the browser says.",
        diagram=flowchart("shop-upload", [
            ("start", "multipart field 'file'"),
            ("sec", "RateLimitFilter|'upload': 30 / minute / IP · Spring multipart limit", {"err": "429 / 400", "side": "limit"}),
            ("dec", "File present and ≤ 2 MB?", {"err": "400 VALIDATION|FILE_REQUIRED / FILE_TOO_LARGE"}),
            ("dec", "Content-Type is JPEG or PNG?", {"err": "400 VALIDATION|file: FILE_TYPE"}),
            ("dec", "First bytes match that type?|JPEG FF D8 FF · PNG 89 50 4E 47 0D 0A 1A 0A", {"err": "400 VALIDATION|file: FILE_TYPE",
                                                                                                      "note": "a .php or .html renamed to .jpg is refused here"}),
            ("step", "New file name = random UUID + .jpg/.png|the user's file name is never used"),
            ("dec", "Target path still inside UPLOAD_DIR?", {"err": "400 VALIDATION", "side": "path escape"}),
            ("db", "Write the file to disk"),
            ("ok", "/uploads/{uuid}.jpg|logo / payment-qr also saved on the shop"),
        ], "Flowchart: image upload")))

    b.append(dict(
        id="shop-tg-seq", title="Sequence – connect the shop's own Telegram bot",
        intro="Each shop uses its own bot from @BotFather (SaaS: one bot per customer). Linking uses <code>getUpdates</code>, so no public webhook URL is needed.",
        diagram=sequence("shop-tg-seq", [
            ("o", "Owner|shop site + Telegram", "web"), ("api", "ShopController|ShopTelegramService", "api"),
            ("db", "PostgreSQL", "db"), ("tg", "Telegram Bot API", "ext")], [
            ("div", "1 · save the bot token"),
            ("msg", "o", "api", "PUT /telegram/bot {botToken}"),
            ("self", "api", "format check 12345:ABC… (30–64 chars)"),
            ("msg", "api", "tg", "getMe(token)"),
            ("ret", "tg", "api", "bot id + @username (or 401 → bad token)"),
            ("msg", "api", "db", "bot id used by another shop? → 409"),
            ("msg", "api", "tg", "deleteWebhook (getUpdates needs no webhook)"),
            ("msg", "api", "db", "save token ENCRYPTED (AES-GCM) + hint '12345:…wxyz'"),
            ("ret", "api", "o", "settings (token never returned)"),
            ("div", "2 · link the owner's chat"),
            ("msg", "o", "api", "POST /telegram/link"),
            ("msg", "api", "db", "telegram_link_token = 32 random hex"),
            ("ret", "api", "o", "link t.me/<bot>?start=<token>"),
            ("msg", "o", "tg", "opens link, presses Start  →  '/start <token>'"),
            ("msg", "o", "api", "POST /telegram/link/verify"),
            ("msg", "api", "tg", "getUpdates(token)"),
            ("ret", "tg", "api", "recent messages"),
            ("self", "api", "find '/start <token>' → chat id"),
            ("msg", "api", "tg", "getUpdates(offset = last+1) – confirm read"),
            ("msg", "api", "db", "save chat id + @username, clear link token"),
            ("async", "api", "tg", "'linked' message to the owner"),
            ("ret", "api", "o", "settings: linked = true"),
        ], "Sequence: connect Telegram", spacing=230)))

    b.append(dict(
        id="shop-tg-verify", title="POST /telegram/link/verify – the checks",
        intro="",
        diagram=flowchart("shop-tg-verify", [
            ("start", "POST /api/shop/telegram/link/verify"),
            ("sec", "RateLimitFilter|'telegram': 20 / minute / IP", {"err": "429", "side": "over limit"}),
            ("dec", "Shop has its OWN bot?", {"info": "Platform bot is used|linking happens through the webhook – return current settings (400 TELEGRAM_BOT_NOT_SET if no bot at all)", "side": "no", "down": "yes"}),
            ("dec", "A link token was created?", {"err": "400 TELEGRAM_LINK_FIRST|(or return settings if already linked)"}),
            ("ext", "getUpdates(token)", {"err": "400 TELEGRAM_TOKEN_INVALID · 502 TELEGRAM_UNREACHABLE", "side": "Telegram error",
                                          "note": "409 'webhook is set' → deleteWebhook and try once more"}),
            ("dec", "A '/start <link token>' message found?", {"err": "400 TELEGRAM_START_NOT_FOUND|owner hasn't pressed Start yet"}),
            ("db", "Save chat id + username · clear the link token"),
            ("ext", "Send 'linked' message"),
            ("ok", "200 TelegramSettings (linked)"),
        ], "Flowchart: verify the Telegram link"),
        points=["Saving a <b>different</b> bot clears the link (the owner must press Start in the new bot).",
                "<code>DELETE /telegram/bot</code> deletes the encrypted token and the link.",
                "<code>POST /telegram/test</code> needs a linked chat (400 TELEGRAM_NOT_LINKED) and returns 502 if Telegram refuses."]))

    b.append(dict(
        id="shop-plan", title="Plan status – FREE, PAID, CLOSED",
        intro="<code>GET /subscription</code> shows this state; it decides whether customers can order (<code>CLOSED</code> → 423).",
        diagram=states("shop-plan", 860, 400, {
            "reg": (150, 60, "start", "Register", 140),
            "free": (150, 200, "ok", "FREE|trial: trialEndsAt = expiresAt = now + 90 days", 200),
            "paid": (710, 200, "ok", "PAID|expiresAt moved forward by each approved payment", 220),
            "closed": (430, 345, "err", "CLOSED|reason EXPIRED or ADMIN", 200),
        }, [
            ("reg", "free", "", {}),
            ("free", "paid", "admin approves a payment", {"colour": "#1f7a4d", "ly": -10}),
            ("free", "closed", "expired (hourly job)\nor admin closes", {"colour": "#b3261e", "lx": 70, "ly": -14}),
            ("closed", "free", "admin reopen\n(trial still valid)", {"bend": -70, "dash": True, "lx": -50, "ly": 8}),
            ("paid", "closed", "expired (hourly job)\nor admin closes", {"colour": "#b3261e", "lx": -70, "ly": -14}),
            ("closed", "paid", "approve a payment, or\nadmin reopen (paid, not expired)", {"bend": 70, "colour": "#1f7a4d", "lx": 50, "ly": 8}),
        ], "State diagram: plan status"),
        points=["<code>ShopExpiryJob</code> runs every hour with one bulk <code>UPDATE … WHERE expires_at &lt; now</code>.",
                "A closed shop's menu is hidden and new orders get <code>423 SHOP_CLOSED</code>, but the owner can still log in and pay."]))

    b.append(dict(
        id="shop-pay", title="POST /subscription/payments – send a payment for review",
        intro="The owner pays the platform KHQR in their bank app, then types the bank reference number.",
        diagram=flowchart("shop-pay", [
            ("start", "POST /api/shop/subscription/payments|method, referenceNo"),
            ("dec", "@Valid body?|referenceNo 1–64 chars", {"err": "400 VALIDATION"}),
            ("dec", "Reference number never used before?|case-insensitive, across ALL shops", {"err": "409 CONFLICT|referenceNo: REFERENCE_TAKEN",
                                                                                           "note": "one bank transfer can't be claimed twice"}),
            ("step", "Amount = monthly_fee_usd setting|the client does not send an amount"),
            ("db", "INSERT payment · status PENDING · 1 month", {"err": "409 CONFLICT|unique index (parallel request)", "side": "race lost"}),
            ("ok", "201 SubscriptionPayment (PENDING)|waits for an admin – see AdminController"),
        ], "Flowchart: submit a payment")))

    b.append(dict(
        id="shop-dash", title="GET /dashboard – how the numbers are counted",
        intro="",
        diagram=flowchart("shop-dash", [
            ("start", "GET /api/shop/dashboard"),
            ("step", "Find 'today' and 'this month' in Asia/Phnom_Penh|start of day / start of next day as Instants"),
            ("db", "Sales today|COUNT, SUM(total_usd), SUM(total_khr) · CANCELLED excluded"),
            ("db", "Sales this month|same query, month range"),
            ("db", "Top 5 products this month|grouped by product, SUM(quantity), CANCELLED excluded"),
            ("db", "Active orders|status NEW or PREPARING (any day)"),
            ("ok", "200 Dashboard"),
        ], "Flowchart: dashboard")))
    return b


# ====================================================================== ShopMenuController

def menu():
    b = []
    b.append(dict(
        id="menu-model", title="What a product looks like",
        intro="A product has 1–4 sizes (S, M, L or ONE) (each with its own USD and KHR price) and 0 or more add-ons. Orders copy these prices, so editing a product never changes old orders.",
        diagram=states("menu-model", 860, 250, {
            "cat": (110, 125, "info", "Category|name unique per shop · sortOrder", 170),
            "prod": (420, 125, "step", "Product|name, description, image, hasSugarLevel, visible, outOfStock, deletedAt", 250),
            "size": (730, 60, "db", "ProductSize|S / M / L / ONE · priceUsd · priceKhr · one is default", 210),
            "addon": (730, 190, "db", "ProductAddon|name unique per product · priceUsd · priceKhr", 210),
        }, [
            ("prod", "cat", "categoryId", {"ly": -14}),
            ("prod", "size", "1 … 4", {}),
            ("prod", "addon", "0 … n", {}),
        ], "Diagram: product model")))

    b.append(dict(
        id="menu-cat", title="Categories – create, rename, delete",
        intro="Every query includes <code>shopId</code> from the token, so a category id from another shop is simply 'not found'.",
        diagram=flowchart("menu-cat-create", [
            ("start", "POST /api/shop/categories|name"),
            ("dec", "Name unique in this shop?|(PUT /{id}: unique among the OTHER categories)", {"err": "409 CONFLICT|name: CATEGORY_EXISTS"}),
            ("step", "sortOrder = current max + 1|new category goes to the end"),
            ("db", "INSERT"),
            ("ok", "201 ShopCategory (productCount 0)"),
        ], "Flowchart: create a category") + flowchart("menu-cat-delete", [
            ("start", "DELETE /api/shop/categories/{id}"),
            ("dec", "Category belongs to this shop?", {"err": "404 NOT_FOUND|CATEGORY_NOT_FOUND"}),
            ("db", "UPDATE products SET category_id = NULL|only this shop's products", {"note": "products are NOT deleted – they become 'no category'"}),
            ("db", "DELETE the category"),
            ("ok", "204 No Content"),
        ], "Flowchart: delete a category")))

    b.append(dict(
        id="menu-reorder", title="PUT /categories/order – drag-and-drop order",
        intro="",
        diagram=flowchart("menu-reorder", [
            ("start", "PUT /api/shop/categories/order|ids: [5, 2, 9]"),
            ("db", "Load ALL this shop's categories"),
            ("dec", "Every id is ours and none repeats?", {"err": "400 VALIDATION|ids: INVALID_VALUE"}),
            ("step", "Listed ids get sortOrder 1, 2, 3 … in the given order"),
            ("step", "Categories NOT listed follow after|keeping their old relative order"),
            ("ok", "204 No Content|saved on commit (dirty checking)"),
        ], "Flowchart: reorder categories")))

    b.append(dict(
        id="menu-prod", title="POST / PUT /products – create and update a product",
        intro="Create and update share the same validation and the same <code>apply()</code> step.",
        diagram=flowchart("menu-prod", [
            ("start", "POST /products  or  PUT /products/{id}|ProductRequest"),
            ("dec", "@Valid body?|name 1–150 · 1–4 sizes · prices 0–99,999.99 · ≤ 30 add-ons", {"err": "400 VALIDATION"}),
            ("dec", "PUT: product is ours and not deleted?", {"err": "404 NOT_FOUND|PRODUCT_NOT_FOUND"}),
            ("dec", "categoryId (if sent) belongs to this shop?", {"err": "400 VALIDATION|categoryId: CATEGORY_NOT_FOUND"}),
            ("dec", "No size listed twice?", {"err": "400 VALIDATION|sizes: SIZES_DUPLICATE"}),
            ("dec", "At most one default size?", {"err": "400 VALIDATION|sizes: SIZES_DEFAULT"}),
            ("dec", "Add-on names unique?", {"err": "400 VALIDATION|addons: ADDONS_DUPLICATE"}),
            ("db", "PUT only: clear old sizes + add-ons, FLUSH", {"note": "Hibernate inserts before deletes – flushing first avoids unique-key clashes"}),
            ("step", "apply()|no default marked → the first size is default · prices rounded to 2 decimals · add-ons numbered 1…n"),
            ("db", "Save (POST: sortOrder = max + 1)"),
            ("ok", "201 / 200 ShopProduct"),
        ], "Flowchart: save a product")))

    b.append(dict(
        id="menu-patch", title="PATCH and DELETE /products/{id}",
        intro="PATCH is the quick toggle on the product list; DELETE is a soft delete.",
        diagram=flowchart("menu-patch", [
            ("start", "PATCH /api/shop/products/{id}|{ visible?, outOfStock? }"),
            ("dec", "Product is ours and not deleted?", {"err": "404 NOT_FOUND"}),
            ("step", "Change only the fields that were sent"),
            ("ok", "200 ShopProduct"),
        ], "Flowchart: patch a product") + flowchart("menu-delete", [
            ("start", "DELETE /api/shop/products/{id}"),
            ("dec", "Product is ours and not deleted?", {"err": "404 NOT_FOUND"}),
            ("db", "deletedAt = now · visible = false", {"note": "row is kept so old orders and the dashboard still work"}),
            ("ok", "204 No Content"),
        ], "Flowchart: delete a product")))
    return b


# ====================================================================== ShopOrderController

def orders():
    b = []
    b.append(dict(
        id="ord-states", title="Order status rules (state machine)",
        intro="<code>ShopOrderService.canMove(from, to)</code> is the single place these rules live. COMPLETED and CANCELLED are final.",
        diagram=states("ord-states", 860, 330, {
            "new": (130, 120, "start", "NEW|customer just ordered", 170),
            "prep": (430, 120, "dec", "PREPARING|barista is making it", 180),
            "done": (730, 120, "ok", "COMPLETED|completedAt = now · final", 190),
            "cancel": (430, 270, "err", "CANCELLED|final · can't be marked paid", 210),
        }, [
            ("new", "prep", "start", {}),
            ("prep", "done", "finish", {"colour": "#1f7a4d"}),
            ("new", "done", "finish directly", {"bend": -70, "colour": "#1f7a4d"}),
            ("new", "cancel", "cancel", {"bend": 20, "colour": "#b3261e"}),
            ("prep", "cancel", "cancel", {"colour": "#b3261e"}),
        ], "State diagram: order status"),
        points=["Any other move (for example COMPLETED → NEW, CANCELLED → PREPARING) returns <code>409 CONFLICT</code> on field <code>status</code>.",
                "Sending the status the order already has is allowed and does nothing (safe to retry).",
                "<code>paid</code> is a separate yes/no flag. It can change in NEW, PREPARING and COMPLETED, but not in CANCELLED (409 on <code>paid</code>).",
                "Tested in <code>OrderStatusFlowTest</code>."]))

    b.append(dict(
        id="ord-patch", title="PATCH /{id} – change status or paid",
        intro="",
        diagram=flowchart("ord-patch", [
            ("start", "PATCH /api/shop/orders/{id}|{ status?, paid? }"),
            ("db", "Lock the order row|SELECT … WHERE id=? AND shop_id=? FOR UPDATE",
             {"err": "404 NOT_FOUND|ORDER_NOT_FOUND (also for another shop's order)", "side": "not ours", "down": "locked"}),
            ("dec", "status sent and different?", {"info": "Skip the status part", "side": "no", "down": "yes"}),
            ("dec", "canMove(current, new)?", {"err": "409 CONFLICT|status: ORDER_STATUS_LOCKED"}),
            ("step", "Set status|COMPLETED → completedAt = now"),
            ("dec", "paid sent and different?", {"info": "Skip the paid part", "side": "no", "down": "yes"}),
            ("dec", "Order is not CANCELLED?", {"err": "409 CONFLICT|paid: ORDER_CANCELLED_PAID"}),
            ("db", "Save (saveAndFlush)"),
            ("ok", "200 ShopOrder"),
        ], "Flowchart: patch an order")))

    b.append(dict(
        id="ord-race", title="Sequence – two staff phones press buttons at the same time",
        intro="Why the order row is locked before checking the rule.",
        diagram=sequence("ord-race", [
            ("a", "Tablet|'Complete'", "web"), ("api", "API", "api"), ("db", "orders row|status PREPARING", "db"), ("bb", "Phone|'Cancel'", "web")], [
            ("msg", "a", "api", "PATCH {status: COMPLETED}"),
            ("msg", "bb", "api", "PATCH {status: CANCELLED}"),
            ("msg", "api", "db", "Tablet: lock row → PREPARING"),
            ("note", "db", "Phone's request waits for the lock", "dec"),
            ("msg", "api", "db", "PREPARING → COMPLETED allowed · save · COMMIT"),
            ("ret", "api", "a", "200 COMPLETED"),
            ("msg", "api", "db", "Phone: lock row → now COMPLETED"),
            ("self", "api", "canMove(COMPLETED, CANCELLED) = false"),
            ("ret", "api", "bb", "409 CONFLICT · the site reloads and shows COMPLETED"),
        ], "Sequence: two staff at once", spacing=210),
        points=["Without the lock both requests could read PREPARING and both 'win', leaving a completed and paid order marked as cancelled."]))

    b.append(dict(
        id="ord-list", title="GET / – the day's orders, filter and search",
        intro="",
        diagram=flowchart("ord-list", [
            ("start", "GET /api/shop/orders?date=&status=&q="),
            ("step", "date missing → today in Phnom Penh|range = [00:00, next 00:00) Cambodia time"),
            ("dec", "status is ALL, ACTIVE or COMPLETED?|blank = ALL, any case", {"err": "400 VALIDATION|status: INVALID_VALUE"}),
            ("db", "Orders of this shop in that range|newest first"),
            ("step", "Search q (optional)|'#12' or '12' → order number · text → customer name · digits → phone (spaces/dashes ignored)"),
            ("step", "Counts from the SEARCHED list|all · active (NEW+PREPARING) · completed", {"note": "counts ignore the status tab, so tab badges stay correct"}),
            ("step", "Apply the status tab|ACTIVE = NEW+PREPARING · COMPLETED"),
            ("ok", "200 { counts, orders }"),
        ], "Flowchart: list orders")))

    b.append(dict(
        id="ord-poll", title="Sequence – the new-order sound (polling)",
        intro="The orders screen asks every few seconds: 'anything newer than the last id I saw?'",
        diagram=sequence("ord-poll", [
            ("s", "Shop orders screen", "web"), ("api", "ShopOrderController", "api"), ("db", "PostgreSQL", "db")], [
            ("msg", "s", "api", "GET /orders/new?afterId=120"),
            ("msg", "api", "db", "top 50 WHERE shop_id=? AND id > 120 ORDER BY id DESC"),
            ("ret", "api", "s", "[]"),
            ("note", ["s", "api"], "… a customer orders …", "info"),
            ("msg", "s", "api", "GET /orders/new?afterId=120"),
            ("ret", "api", "s", "[order 121]"),
            ("self", "s", "play sound (if soundEnabled) · afterId = 121"),
        ], "Sequence: polling for new orders", spacing=260),
        points=["Ids only grow, so <code>id &gt; afterId</code> never misses or repeats an order. At most 50 are returned per call."]))
    return b


# ====================================================================== AdminController

def admin():
    b = []
    b.append(dict(id="adm-gate", title="Before any method runs – the ADMIN token gate",
                  intro="Same chain as the shop side, but the role must be ADMIN and tokens live 12 hours.",
                  diagram=token_gate("adm-gate", "ADMIN")))

    b.append(dict(
        id="adm-pay-seq", title="Sequence – a subscription payment from start to finish",
        intro="Money moves outside the system (bank → platform KHQR). The system only records it and an admin confirms it.",
        diagram=sequence("adm-pay-seq", [
            ("o", "Shop owner", "web"), ("bank", "Bank app|KHQR", "ext"), ("api", "API", "api"), ("db", "PostgreSQL", "db"), ("ad", "Admin site", "web")], [
            ("msg", "o", "api", "GET /api/shop/subscription"),
            ("ret", "api", "o", "days left, fee, platform KHQR (valid CRC)"),
            ("msg", "o", "bank", "scan KHQR, pay $1"),
            ("ret", "bank", "o", "reference no."),
            ("msg", "o", "api", "POST /subscription/payments {referenceNo}"),
            ("msg", "api", "db", "INSERT PENDING"),
            ("msg", "ad", "api", "GET /api/admin/payments?status=PENDING"),
            ("note", "ad", "admin checks the bank statement", "info"),
            ("msg", "ad", "api", "POST /payments/{id}/approve"),
            ("msg", "api", "db", "payment VERIFIED · shop PAID, expiresAt + 1 month · activity log"),
            ("ret", "api", "ad", "200"),
        ], "Sequence: subscription payment", spacing=175)))

    b.append(dict(
        id="adm-approve", title="POST /payments/{id}/approve",
        intro="Two rows are locked: the payment (so two admins can't approve it twice) and the shop (so its expiry date is extended safely).",
        diagram=flowchart("adm-approve", [
            ("start", "POST /api/admin/payments/{id}/approve"),
            ("db", "Lock payment row (FOR UPDATE)", {"err": "404 NOT_FOUND|PAYMENT_NOT_FOUND", "side": "missing"}),
            ("dec", "Status is PENDING?", {"err": "409 CONFLICT|PAYMENT_ALREADY_REVIEWED"}),
            ("db", "Lock shop row (FOR UPDATE)"),
            ("step", "base = later of (expiresAt, now)|paying early never loses days · paying late starts from today",
             {"note": "dates in Asia/Phnom_Penh"}),
            ("step", "new expiresAt = base + months|periodStart = base date · periodEnd = new date − 1 day"),
            ("db", "Shop: PAID, closedReason = null|Payment: VERIFIED, reviewedBy, reviewedAt"),
            ("db", "INSERT admin_activity_logs|action 'payment.approve' + old and new expiry (JSON)"),
            ("ok", "200 AdminPayment"),
        ], "Flowchart: approve a payment"),
        points=["Example: expiry 20 Jan, approved 5 Jan → new expiry 20 Feb. Expired 1 Jan, approved 5 Jan → new expiry 5 Feb.",
                "Approving reopens a shop that was CLOSED for being expired."]))

    b.append(dict(
        id="adm-reject", title="POST /payments/{id}/reject",
        intro="",
        diagram=flowchart("adm-reject", [
            ("start", "POST /api/admin/payments/{id}/reject|{ reason? } (≤ 255)"),
            ("db", "Lock payment row", {"err": "404 NOT_FOUND", "side": "missing"}),
            ("dec", "Status is PENDING?", {"err": "409 CONFLICT|PAYMENT_ALREADY_REVIEWED"}),
            ("db", "REJECTED · reason · reviewedBy · reviewedAt"),
            ("db", "Activity log 'payment.reject'"),
            ("ok", "200 AdminPayment|the shop sees the reason on its subscription page"),
        ], "Flowchart: reject a payment")))

    b.append(dict(
        id="adm-close", title="POST /shops/{id}/close and /reopen",
        intro="Close is always allowed. Reopen must find a valid reason to be open, otherwise it refuses.",
        diagram=flowchart("adm-close", [
            ("start", "POST /api/admin/shops/{id}/close"),
            ("db", "Lock shop row", {"err": "404 NOT_FOUND", "side": "missing"}),
            ("step", "CLOSED, closedReason = ADMIN"),
            ("db", "Activity log 'shop.close'|previous status + reason"),
            ("ok", "200 AdminShop|customers now get 423 SHOP_CLOSED"),
        ], "Flowchart: close a shop") + flowchart("adm-reopen", [
            ("start", "POST /api/admin/shops/{id}/reopen"),
            ("db", "Lock shop row", {"err": "404 NOT_FOUND", "side": "missing"}),
            ("dec", "Not expired AND has a VERIFIED payment?", {"ok": "→ PAID", "side": "yes", "down": "no"}),
            ("dec", "Trial not over AND not expired?", {"ok": "→ FREE", "side": "yes", "down": "no"}),
            ("err", "400 CANNOT_REOPEN|the shop must pay first"),
        ], "Flowchart: reopen a shop"),
        points=["After PAID or FREE is chosen: closedReason is cleared and 'shop.reopen' is logged with the old and new status."]))

    b.append(dict(
        id="adm-list", title="GET /shops and GET /payments – lists",
        intro="",
        diagram=flowchart("adm-list", [
            ("start", "GET /api/admin/shops?status=&q=&page=&size="),
            ("dec", "status blank / ALL / FREE / PAID / CLOSED?", {"err": "400 VALIDATION|status: INVALID_VALUE"}),
            ("step", "Build a JPA Specification|not deleted · + status · + q LIKE on name, slug, phone (escaped)"),
            ("step", "Clamp paging|page ≥ 0 · size 1–100 (default 20) · newest first"),
            ("db", "Page of shops + 4 counts|total, FREE, PAID, CLOSED"),
            ("ok", "200 AdminShopPage"),
        ], "Flowchart: list shops"),
        points=["<code>GET /payments</code> works the same way and also returns this month's approved revenue and the number of PENDING payments.",
                "Shop names for a page of payments are loaded in one query (no N+1)."]))
    return b


# ====================================================================== TelegramWebhookController

def telegram():
    b = []
    b.append(dict(
        id="tg-webhook", title="POST /api/telegram/webhook/{secret}",
        intro="Only used by the optional <b>platform</b> bot. Shops with their own bot link through <code>getUpdates</code> instead (see ShopController).",
        diagram=flowchart("tg-webhook", [
            ("start", "POST /api/telegram/webhook/{secret}|Telegram 'Update' JSON"),
            ("sec", "Secret configured and equal?|MessageDigest.isEqual – constant time", {"err": "404 NOT_FOUND|looks like the URL doesn't exist", "side": "wrong",
                                                                                         "note": "constant time: the secret can't be guessed by measuring response time"}),
            ("dec", "Body present?", {"ok": "200 (ignore)"}),
            ("step", "message (or edited_message) → text + chat.id"),
            ("dec", "Has chat id and text starts with /start?", {"ok": "200 (ignore other messages)"}),
            ("dec", "/start has a token?", {"info": "Send 'welcome' message · 200", "side": "no", "down": "yes"}),
            ("db", "Find shop by telegram_link_token|not deleted"),
            ("dec", "Shop found?", {"info": "Send 'link invalid' message · 200"}),
            ("db", "Save chat id, @username, linkedAt|clear the link token (one-time use)"),
            ("ext", "Send 'linked to <shop name>' message"),
            ("ok", "200 OK"),
        ], "Flowchart: Telegram webhook"),
        points=["It always answers 200 to Telegram for valid calls, otherwise Telegram keeps retrying the same update.",
                "The link token is 128-bit random and used once, so a stranger can't attach their chat to a shop."]))

    b.append(dict(
        id="tg-seq", title="Sequence – linking with the platform bot",
        intro="",
        diagram=sequence("tg-seq", [
            ("o", "Owner", "web"), ("api", "API", "api"), ("tg", "Telegram", "ext"), ("db", "PostgreSQL", "db")], [
            ("msg", "o", "api", "POST /api/shop/telegram/link"),
            ("msg", "api", "db", "save one-time link token"),
            ("ret", "api", "o", "t.me/<platform bot>?start=<token>"),
            ("msg", "o", "tg", "press Start"),
            ("msg", "tg", "api", "POST /api/telegram/webhook/{secret}  '/start <token>'"),
            ("msg", "api", "db", "find shop by token · save chat id · clear token"),
            ("async", "api", "tg", "sendMessage 'linked'"),
            ("ret", "api", "tg", "200"),
        ], "Sequence: platform bot linking", spacing=220)))

    b.append(dict(
        id="tg-notify", title="OrderNotificationListener – the new-order message",
        intro="Not an HTTP endpoint, but it lives in the same <code>telegram/</code> folder and is the main reason Telegram exists here.",
        diagram=flowchart("tg-notify", [
            ("start", "OrderCreatedEvent(orderId)|published by PublicService"),
            ("step", "@TransactionalEventListener(AFTER_COMMIT) + @Async|runs only if the order was really saved, on another thread"),
            ("db", "Load order + shop|new transaction (REQUIRES_NEW)"),
            ("dec", "Shop chat linked?", {"info": "Log only, nothing sent"}),
            ("dec", "Shop has its OWN bot?", {"info": "Use the platform bot if configured|none → log '[telegram not configured]'", "side": "no", "down": "yes"}),
            ("step", "Decrypt the bot token|AES-GCM with APP_ENCRYPTION_KEY", {"err": "Log error, not sent|key changed → owner must save the token again", "side": "can't decrypt"}),
            ("ext", "sendMessage(token, chatId, order text)|order no., items, sizes, sugar, add-ons, totals", {"info": "Log warning|order is NOT affected", "side": "Telegram error"}),
            ("db", "Save telegram_message_id on the order"),
        ], "Flowchart: new-order notification"),
        points=["Because it runs after commit, a rolled-back order never produces a Telegram message.",
                "Because it is async, a slow Telegram never slows down the customer."]))

    b.append(dict(
        id="tg-bot", title="ShopTelegramService.botFor – which bot sends?",
        intro="Used for order messages, password-reset codes and the test message.",
        diagram=flowchart("tg-bot", [
            ("start", "botFor(shopId)"),
            ("dec", "Row in shop_telegram_bots?", {"info": "Platform bot configured?|yes → platform bot · no → no bot (empty)", "side": "no", "down": "yes"}),
            ("dec", "Token decrypts?", {"err": "No bot (empty)|error logged – token is never written to logs"}),
            ("ok", "Shop's own bot|token + @username"),
        ], "Flowchart: choose the bot")))
    return b
