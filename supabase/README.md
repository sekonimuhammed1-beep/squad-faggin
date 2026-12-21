# SQUAD FAGGIN — Supabase schema v1.0

Paste-and-run SQL for the Intelligent Inventory & Business Assistant.
Matches API Contract v1.0 (auth, business, products, inventory, sales, purchases, analytics, AI).

## Run order (Supabase Dashboard → SQL Editor)

| Step | File | When |
|------|------|------|
| 1 | `01_schema.sql` | Once, on the fresh project. Safe to re-run. |
| 2 | `02_ai_readonly_grants.sql` | Before the AI service goes live. First create the `ai_readonly` LOGIN role (instructions inside the file). |
| 3 | `03_seed_demo_data.sql` | **Dev projects only, optional.** Creates 12 products + 30 days of sales for one business. Refuses to run twice on the same business. |

Auth itself (register / login / logout / `me`) is handled by **Supabase Auth** —
there is no extra users table. Every row carries `owner_id` → `auth.users(id)`.

## What you get

**Tables** — `businesses` (1 per user), `products`, `inventory` (auto-created per product),
`sales` + `sale_items`, `purchases` + `purchase_items`, `inventory_adjustments`,
`stock_movements` (append-only ledger), plus extension tables `suppliers` and `expenses`.

**RPCs (the only safe way to move stock/money)** — all atomic, all ledger-backed:

| RPC | Used by | Notes |
|-----|---------|-------|
| `record_sale(p_business_id, p_items jsonb, …)` | `POST /api/sales` | Locks stock rows, rejects overselling, idempotent via `p_idempotency_key` |
| `record_purchase(p_business_id, p_items jsonb, …)` | `POST /api/purchases` | Restocks + weighted-average cost update, idempotent |
| `adjust_stock(p_business_id, p_product_id, p_quantity_change \| p_new_quantity, p_reason, …)` | `POST /api/inventory/adjustments` | Exactly one of change/new-quantity; reason mandatory |

Item shape for sales/purchases:
`[{"product_id": "<uuid>", "quantity": 2, "unit_price": 1500, "unit_cost": 1200}]`
(`unit_price`/`unit_cost` optional — defaults come from the product/inventory).

**Views (analytics + AI data source, all `security_invoker`)**

| View | Endpoint |
|------|----------|
| `v_analytics_overview` | `GET /api/analytics/overview` |
| `v_daily_sales_trends` | `GET /api/analytics/sales-trends` |
| `v_top_products` | `GET /api/analytics/top-products` |
| `v_stock_alerts` | `GET /api/analytics/stock-alerts` |
| `v_restock_recommendations` | `GET /api/ai/restock-recommendations` |
| `v_product_stock`, `v_sales_by_product`, `v_inventory_movements` | product list / inventory / movement history, AI inputs |

## Express integration notes (backend dev)

1. **Verify first, then trust the RPC.** Verify the Supabase JWT in middleware, look up the
   caller's business by `owner_id` (never trust a `business_id` from the request body),
   then call RPCs with the **service_role key (server-only)**:
   ```js
   const { data, error } = await supabase.rpc('record_sale', {
     p_business_id: businessId,                  // from JWT lookup, not the body
     p_items: [{ product_id, quantity }],        // prices resolved in SQL
     p_payment_method: 'cash',
     p_idempotency_key: crypto.randomUUID(),     // one per checkout attempt (frontend sends it)
   });
   ```
2. **Error mapping → contract format.** RPC raises coded messages; map them:
   `INSUFFICIENT_STOCK…` → 400, `PRODUCT_NOT_FOUND…` → 400/404, `FORBIDDEN…` → 403,
   `REASON_REQUIRED…` → 400. Wrap everything in `{success, data, message}` as per contract.
3. **Idempotency:** the frontend generates one UUID per checkout/restock attempt and reuses it
   on retries. The DB returns the original record (`idempotent_replay: true`) instead of
   double-deducting — this is the flaky-network safety net.
4. **Product delete = soft delete.** Set `is_active = false`. Hard delete is blocked by the
   sales/ledger FKs once a product has history (that's intentional — history must stay auditable).
   Filter product lists with `is_active = true`.
5. **RLS is defence-in-depth.** `authenticated` users can only read their own rows and
   cannot write sales/purchases directly (grants + policies enforce this); the RPCs also
   re-check ownership for direct authenticated calls. service_role bypasses RLS, which is
   why Express must do the JWT + business checks first.

## AI service notes (AI dev)

- Connect as `ai_readonly` (file 02) and query the **views only**, always filtered by the
  `business_id` Express verified — e.g. `SELECT * FROM v_analytics_overview WHERE business_id = $1`.
- Every number the assistant cites should come from a view row. Velocity, days-of-cover,
  recommended quantities and confidence labels are precomputed in
  `v_sales_by_product` / `v_restock_recommendations` (14-day cover target) — recompute
  from `avg_daily_quantity_last_30d` if you want a different target.
- The role is SELECT-only: no writes, no RPCs (verified — inserts and `record_sale` are denied).

## Decisions baked in (flag disagreements early)

- One business per user (`businesses.owner_id` UNIQUE) — matches singular `GET /api/business`.
- Default currency `NGN`, timezone `Africa/Lagos` (daily trends bucket in business timezone).
- Quantities are `numeric` (weighable goods like kg/litre work); money is `numeric(14,2)`.
- Payment methods: `cash, transfer, card, credit, split, other`;
  statuses: `paid, partially_paid, unpaid, refunded`.
- Gross profit uses the weighted-average cost snapshot on each sale item, so later cost
  changes never rewrite past profit.

## After running — smoke checks

```sql
SELECT * FROM v_analytics_overview;                       -- empty business → one zeroed row
SELECT public.seed_demo_data('<your-business-uuid>');     -- dev only (file 03 first)
SELECT * FROM v_top_products ORDER BY revenue_rank LIMIT 5;
SELECT * FROM v_restock_recommendations LIMIT 5;          -- Milk + Rice on the demo seed
```
