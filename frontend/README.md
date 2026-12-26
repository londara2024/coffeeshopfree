# Morning Bean Frontend (Next.js)

Three Next.js websites in one npm workspace (monorepo). They share one design theme and one API client.

| App | Folder | Port | Who uses it |
|---|---|---|---|
| **Customer menu** | `apps/client` | http://localhost:3000 | Customers who scan the shop's QR code (no login) |
| **Shop owner** | `apps/shop` | http://localhost:3001 | Shop owners: orders, menu, settings, subscription |
| **Admin** | `apps/admin` | http://localhost:3002 | Platform admin: all shops, payment approval |
| Shared package | `packages/ui` | – | Theme, TypeScript types, API client, helpers, components |

**Stack:** Next.js 15.5 (App Router) · React 19 · TypeScript 5.9 · Tailwind CSS 4 · `qrcode.react`. The whole UI is in Khmer, with the Battambang font.

All data comes from the Spring Boot backend (see [backend/README.md](../backend/README.md)). The endpoints are listed in [docs/API.md](../docs/API.md).

---

## 1. Quick start

### Requirements
- Node.js 20.12 or newer (`node -v`), with npm
- The backend running at http://localhost:8081 (otherwise the pages show a "can't connect" message)

### Install and run (from `frontend/`)

```bash
npm install            # installs all 3 apps + the shared package at once

npm run dev            # starts all 3 apps
# or one at a time:
npm run dev:client     # http://localhost:3000
npm run dev:shop       # http://localhost:3001/shop
npm run dev:admin      # http://localhost:3002/admin
```

### Try it

| Open | Login |
|---|---|
| http://localhost:3000/morningbean | none (demo shop menu) |
| http://localhost:3001/shop/login | phone `012345678` / password `123456` |
| http://localhost:3002/admin/login | `admin@morningbean.local` / `Admin@123` (leave the code empty) |

### Other commands

```bash
npm run typecheck                  # TypeScript check for all apps
npm run build                      # production build for all apps
npm run build -w @mb/shop          # build one app
npm run start -w @mb/shop          # run a production build
```

---

## 2. Configuration

All 3 apps read **one** settings file: `frontend/.env`. Copy `frontend/.env.example` to start (`cp .env.example .env`; PowerShell: `Copy-Item .env.example .env`). Each app's `next.config.ts` loads it, and values already set in the environment win.

Docker uses the same file: the root `docker-compose.yml` is run with `--env-file frontend/.env` (plus `--env-file backend/.env`), so `NEXT_PUBLIC_*` are baked into the images and `FRONTEND_PORT` sets the one port all 3 sites share behind the nginx proxy (`frontend/proxy/nginx.conf`): `localhost:<port>` is the customer menu, `localhost:<port>/shop` the shop app, `localhost:<port>/admin` the admin app (the shop and admin apps have `basePath` `/shop` and `/admin`, also with `npm run dev`). Rebuild the images after changing it.

| Variable | Default | Used by | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8081/api` | all 3 | Backend address |
| `NEXT_PUBLIC_MENU_BASE_URL` | `http://localhost:3000` | shop | Customer-site address shown on the register page |

> If you change the ports or domains, also update `CORS_ALLOWED_ORIGINS` and `CLIENT_BASE_URL` in the backend.

---

## 3. Folder structure

```
frontend/
├── package.json                 workspace root + scripts
├── packages/ui/src/             shared package "@mb/ui"
│   ├── theme.css                design tokens for Tailwind (colors, fonts, sizes)
│   ├── types.ts                 TypeScript types for every API request/response
│   ├── api.ts                   apiFetch(), apiUpload(), ApiError, token storage
│   ├── format.ts                prices ($1.50 · 6,000៛), Khmer digits/dates, status labels
│   └── components.tsx           Icon, ProductImage, Spinner, ErrorBanner
└── apps/
    ├── client/src/
    │   ├── app/                 pages (see routes below)
    │   ├── components/          ProductCard, ShopShell, CartLineItem, StatusScreen…
    │   └── lib/                 shop data, cart, favorites, storage, phone helpers
    ├── shop/src/
    │   ├── app/(auth)/          login, register, forgot-password
    │   ├── app/(app)/           pages that need login (share the sidebar layout)
    │   ├── components/          AppShell (sidebar), ProductForm, OrderCard…
    │   └── lib/                 shop-context (login + API), sound, validation
    └── admin/src/
        ├── app/login/           login page
        ├── app/(app)/           shops + payments (need login)
        ├── components/ui.tsx    stat cards, badges, tabs, modal, pagination
        └── lib/auth.tsx         admin login + API helper
```

---

## 4. Pages

### Customer menu (`apps/client`)

| Route | Page |
|---|---|
| `/` | Short intro with a link to the demo shop |
| `/{slug}` | Menu: categories, search, product grid, order bar |
| `/{slug}/product/{id}` | Choose size, sugar level, add-ons, note, quantity |
| `/{slug}/favorites` | Favorite drinks |
| `/{slug}/cart` | My order: dine-in or takeaway, name, phone, cash or KHQR, send |
| `/{slug}/order/{token}` | Confirmation (shows the shop's KHQR when paying by QR) |
| (any) | "Shop closed" and "shop not found" screens |

### Shop owner (`apps/shop`)

| Route | Page |
|---|---|
| `/login`, `/register`, `/forgot-password` | Account pages (reset code is sent by Telegram) |
| `/dashboard` | Today's and this month's sales, top 5 drinks, new-order alert |
| `/orders` | Orders by date and status; mark preparing, done or paid |
| `/products`, `/products/new`, `/products/{id}/edit` | Menu items: prices per size (USD + KHR), add-ons, image |
| `/categories` | Categories; drag to reorder |
| `/qr` | Shop QR code: copy link, download PNG, print or save as PDF |
| `/settings` | Logo, shop info, payment QR image, Telegram link, sound |
| `/subscription` | Trial days left, pay $1/month by KHQR, payment history |

### Admin (`apps/admin`)

| Route | Page |
|---|---|
| `/login` | Email + password + 6-digit 2FA code |
| `/shops` | All shops with totals, search and filters; view, close or reopen a shop |
| `/payments` | Subscription payments; approve or reject |

---

## 5. How things work

**Talking to the backend:** every call goes through `apiFetch()` in `@mb/ui`. It adds the JSON headers and the token, and turns any error into an `ApiError` with a Khmer `message` that can be shown to the user.

**Login:** the JWT from the backend is kept in `localStorage` under `mb_shop_token` (shop site) or `mb_admin_token` (admin site). A layout around the logged-in pages checks the token. On a `401` it clears the token and sends the user to `/login`. Logout only clears the token.

**Customer cart and favorites:** no login is needed. The cart is kept in `localStorage` for each shop, so it survives a page reload. Favorites are kept in `sessionStorage`, so they disappear when the tab closes, as the design says. Totals in the browser are for display only; the backend recalculates every price.

**New-order alert (shop site):** while logged in, the site asks the backend for new orders every 5 seconds. When one arrives it shows a banner and plays a short sound, if sound is on. The sound is generated in the browser, so there is no audio file. Browsers only allow sound after the first click on the page.

**Design theme:** the colors, fonts and sizes from the Stitch designs (`stitch_morning_bean_khmer_menu/`) are defined once in `packages/ui/src/theme.css`. Use the same class names as the designs, for example `bg-light-primary`, `text-title-md`, `font-title` or `px-page-margin`. Icons are Material Symbols: `<Icon name="local_cafe" />`.

---

## 6. Adding something new

- **New API endpoint:** add it to `docs/API.md` and the backend first, then add its types to `packages/ui/src/types.ts` and call it with `apiFetch<YourType>("/path")`.
- **Code used by more than one app:** put it in `packages/ui/src/` and export it from `index.ts`. The apps pick it up automatically.
- **New page:** add a folder with `page.tsx` under the app's `src/app/`. For the shop and admin sites, put it inside `(app)/` if it needs login.
- **New dependency** for one app: `npm install <pkg> -w @mb/shop`.

---

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| "មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ" (can't connect) | The backend isn't running, or `NEXT_PUBLIC_API_URL` is wrong. |
| CORS error in the browser console | Add the app's address to the backend's `CORS_ALLOWED_ORIGINS`. |
| Logged out right after login | The backend was restarted with a different `JWT_SECRET`. Log in again. |
| `Port 3000 is already in use` | Stop the other program, or change the port in that app's `package.json` scripts. |
| KHQR option missing in the cart | The shop hasn't uploaded a payment QR image yet (Settings page). |
| Changed `frontend/.env` but nothing happened | Restart `npm run dev`; `NEXT_PUBLIC_*` values are read at startup. |
