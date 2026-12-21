# SQUAD FAGGIN — Backend API (Node.js + Express)

Implements **API Contract v1.0** against the Supabase schema in `../supabase/`.
Frontend (React/Vite/Tailwind) talks only to this API; stock/money writes go
through the atomic Postgres RPCs (`record_sale`, `record_purchase`, `adjust_stock`).

## Quick start

```bash
cd squad-faggin-backend
npm install
cp .env.example .env   # fill in SUPABASE_URL + keys from Supabase → Settings → API
npm run dev            # http://localhost:4000  (GET /api/health)
```

Deploy target: **Render** (set the same env vars there; start command `npm start`).
**Never** set `SUPABASE_SERVICE_ROLE_KEY` anywhere the frontend can reach it.

## Database prerequisites (run in Supabase SQL Editor, in order)

1. `../supabase/01_schema.sql` — initial schema (001)
2. `../supabase/002_corrections.sql` — corrections (composite FKs, trusted sale cost, movement trigger, indexes)
3. `../supabase/02_ai_readonly_grants.sql` — SELECT-only role for the AI service (create the `ai_readonly` role first)
4. `../supabase/03_seed_demo_data.sql` — optional dev demo data

## How auth & isolation work

- Every protected route verifies `Authorization: Bearer <access_token>` via Supabase Auth.
- The caller's business is looked up by verified `owner_id` — a `business_id` sent by the
  client is never trusted.
- DB writes use the service-role client **server-side only**, after the JWT check.
- RLS in Postgres is the second line of defence.

## Endpoints (contract v1.0)

| Area | Endpoints | Notes |
|---|---|---|
| Health | `GET /api/health` | also `/health` for platform probes |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | Supabase Auth under the hood |
| Business | `GET/POST/PUT /business` | one profile per user; GET returns `data: null` before onboarding |
| Products | `GET/POST /products`, `GET/PUT/DELETE /products/:id` | DELETE = soft delete (`is_active=false`); responses include `inventory` |
| Inventory | `GET /inventory`, `GET /inventory/movements`, `POST /inventory/adjustments` | adjustments call `adjust_stock()` RPC |
| Sales | `GET /sales`, `POST /sales`, `GET /sales/:id` | `record_sale()` RPC. Send `Idempotency-Key` header (reuse on retries). Client `unit_cost` is stripped |
| Purchases | `GET /purchases`, `POST /purchases` | `record_purchase()` RPC, same idempotency pattern |
| Analytics | `GET /analytics/overview`, `/sales-trends`, `/top-products`, `/stock-alerts` | read from SQL views |
| AI | `POST /ai/ask`, `GET /ai/insights`, `GET /ai/restock-recommendations` | rate-limited; ask proxies to FastAPI (8s timeout, 503 if down); insights fall back to a DB summary; restock reads the view directly |

All responses use the contract format:
`{ success: true, data: {}, message: "..." }` /
`{ success: false, message: "..." }` (RPC errors mapped: `INSUFFICIENT_STOCK` → 400,
`PRODUCT_NOT_FOUND` → 404, `FORBIDDEN` → 403, duplicates → 409).

## Layout

```
src/
  server.js          entrypoint (listen)
  app.js             express app: CORS, routes, 404 + error handling
  config.js          env + lazy Supabase clients (service-role & anon)
  middleware/auth.js requireAuth (JWT) + loadBusiness (owner lookup)
  lib/               response format, error mapping, validation, row stitching
  routes/            auth, business, products, inventory, sales, purchases, analytics, ai
```

Related-row data (inventory on products, items on sales/purchases) is fetched with
separate queries and stitched in JS, avoiding PostgREST embedding ambiguity from the
composite FKs added in migration 002.
