# Project Proposal — Morning Bean QR Menu Platform

**Date:** 13 December 2026
**Status:** Design complete (33 screens), database designed, development not started

---

## 1. Summary

Morning Bean is an online QR menu and ordering platform for small coffee shops in Cambodia. A shop signs up in a few minutes and gets its own menu page at `platform.com/{shop-name}`, plus a printable QR code. Customers scan the code, choose drinks on their phone in Khmer, and send the order. The shop receives it on its dashboard and on Telegram right away.

Shops use it **free for 3 months, then pay $1 per month**, by KHQR.

## 2. The problem

- Most small coffee shops in Cambodia take orders by voice or on paper. At busy times this leads to long queues, wrong orders and lost sales.
- Printed menus are expensive to update when a price changes or a drink runs out.
- Existing POS and ordering systems cost too much, are hard to set up, and are often not in Khmer.
- Owners already use Telegram and KHQR every day, but these are not linked to how they take orders.

## 3. The solution

| For | What they get |
|---|---|
| **Customers** | Scan a QR code with no app and no sign-up. Browse the menu in Khmer with prices in USD and KHR. Choose size, sugar level (0–100%), toppings and a note. Pick dine-in or takeaway and pay cash or KHQR. Save favorite drinks. |
| **Shop owners** | Register with a phone number. Manage products, categories and prices. Receive orders on the dashboard with a sound alert and on Telegram. Track today's sales, the monthly total and best-selling drinks. Download the shop QR code as PNG or PDF. |
| **Platform admin** | See every shop and its status. Approve or reject monthly payments. Close or reopen a shop. |

## 4. Target users

- **Primary:** small and medium coffee, tea and bubble-tea shops in Phnom Penh, Siem Reap and other provincial towns, with 1–5 staff.
- **Secondary:** juice stands, bakeries and small cafés that sell a short menu.
- **Customers:** smartphone users who already pay with KHQR (Bakong, ABA, ACLEDA, Wing).

## 5. Key features

### Customer menu (mobile and web)
- Menu grouped by category, with search
- Product detail: size, sugar level, free add-ons, note, quantity
- Favorites list, kept on the customer's own device
- Order form: name, phone, dine-in or takeaway, cash or KHQR
- Confirmation page with the order number and the shop's KHQR code
- Messages for "shop closed" and "shop not found"

### Shop dashboard
- Register, log in, and reset the password through a Telegram code
- Dashboard: today's sales, monthly total, top 5 drinks, alert when a new order arrives
- Orders: filter by date and status, mark an order as done
- Products: add, edit or hide a product, mark it out of stock, set a price for each size in USD and KHR
- Categories: drag to reorder
- Settings: logo, shop info, KHQR or ABA payment image, Telegram connection, sound on/off
- QR code: copy the link, download PNG or PDF, print
- Subscription: days left, pay $1 by KHQR, payment history

### Admin panel
- Login with two-step verification
- List of all shops: total, free, paid and closed
- Payment list with approve and reject

## 6. Business model

| Item | Detail |
|---|---|
| Free trial | 90 days, all features |
| Price | **$1 per month per shop** |
| Payment | KHQR (Bakong), approved by the admin |
| Late payment | The menu page is closed, but all data is kept. It reopens as soon as payment is made. |

**Example revenue:** 500 shops × $1 × 12 months = **$6,000 per year**. The price is kept low on purpose so shops will sign up quickly. Hosting for this number of shops should cost well under $50 per month.

## 7. Proposed technology

| Layer | Choice | Reason |
|---|---|---|
| Frontend | Next.js (React) + Tailwind CSS | The screen designs already use Tailwind. One codebase serves both mobile and web layouts. |
| Backend | Laravel (PHP) or NestJS (Node.js) | Fast to build, good authentication tools, widely used in Cambodia |
| Database | MySQL 8 (`utf8mb4`) | See [database/schema.sql](database/schema.sql) and [database/DATABASE.md](database/DATABASE.md) |
| File storage | S3-compatible storage (Cloudflare R2 or similar) | For logos, product photos and QR images |
| Notifications | Telegram Bot API | For new orders and password-reset codes |
| Real-time | WebSocket or short polling | So new orders appear on the dashboard with sound |
| Hosting | VPS (DigitalOcean or Vultr, Singapore region) + Cloudflare | Low cost and low delay for users in Cambodia |

## 8. Development plan

| Phase | Weeks | Work |
|---|---|---|
| 1. Setup | 1 | Project setup, database, login for owners and admins |
| 2. Menu management | 2–3 | Categories, products, sizes, add-ons, image upload, settings |
| 3. Customer ordering | 4–5 | Public menu, product detail, cart, order form, confirmation, KHQR page |
| 4. Orders and notifications | 6 | Orders page, Telegram bot, dashboard sound alert, sales numbers |
| 5. Subscription and admin | 7–8 | Trial and expiry logic, $1 payment flow, admin shop list and payments |
| 6. Testing and launch | 9–10 | Testing on real phones, Khmer text check, pilot with 3–5 shops, fixes, public launch |

**Total: about 10 weeks** for one full-stack developer.

## 9. Success measures (first 6 months)

- 100 shops registered
- 40% of trial shops go on to pay
- On average, an order is sent in under 60 seconds after the customer scans the code
- New orders reach Telegram in under 5 seconds
- Fewer than 1% of orders fail

## 10. Risks and how to handle them

| Risk | How to handle it |
|---|---|
| Shops forget to pay or don't trust online payment | Send Telegram reminders before expiry. Keep all data when a shop is closed so reopening is easy. |
| Checking payments by hand doesn't scale | Start with manual approval, then connect the Bakong API to check payments automatically. |
| Customers send fake orders | Phone number is required. Add rate limits per phone number and per IP address. |
| Telegram is blocked or down | Orders are still saved and shown on the dashboard with sound. |
| Internet in the shop is slow | Keep pages light, compress images, and serve them through a CDN. |

## 11. Future ideas

- Bakong API for automatic payment confirmation, for both orders and the subscription
- An order-tracking page for customers ("being prepared" / "ready")
- Staff accounts with different permissions
- English and Chinese menu translations
- Loyalty stamps, for example buy 10 and get 1 free
- One owner managing several branches

## 12. Next steps

1. Agree on the tech stack (section 7).
2. Answer the open questions in [database/DATABASE.md](database/DATABASE.md#7-open-questions-to-confirm).
3. Find 3–5 coffee shops for the pilot.
4. Start Phase 1.
