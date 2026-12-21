# Alignment audit — schema v1.0 vs all three source documents

Sources checked:
1. **API Contract v1.0** (endpoints, response format, dev rules)
2. **Squad FAGGIN Features & Roadmap PDF** (15 features, Dev 2 backend deliverables)
3. **Squad FAGGIN Intelligent Inventory & Business Assistant deck** (stack, safeguards, AI layer)

## Deck claims → schema evidence

| Document claim | Where the schema satisfies it | Status |
|---|---|---|
| Core loop: register → add products → record sales/purchases → stock & profit auto-update → restock advice | Supabase Auth · `products`+auto `inventory` · `record_sale()`/`record_purchase()` · analytics views · `v_restock_recommendations` | ✅ |
| "Atomic sales — sale, stock and ledger saved in one transaction" | `record_sale()` does all writes in one PL/pgSQL transaction; any failure rolls back everything | ✅ tested (multi-item oversell left stock and sales untouched) |
| "No double sales — request ids and row locks protect the last unit" | `idempotency_key` (UNIQUE per business) + `FOR UPDATE` row locks in product-id order | ✅ tested (1 winner, 1 `INSUFFICIENT_STOCK`, final qty = 1, never negative) |
| "Audit ledger — stock always equals the sum of its movements" | `stock_movements` written by all three RPCs; invariant verified by query below (0 violations across all test products incl. seeded demo) | ✅ as long as writes go through the RPCs (enforced for `authenticated`; Express service-role is the trusted writer) |
| "Shop isolation — RLS plus API ownership checks" | RLS own-row policies on every table + ownership re-check inside each RPC + Express JWT lookup by `owner_id` | ✅ tested (user 2 sees none of user 1's rows; direct RPC call for another's business → `FORBIDDEN`) |
| "The browser never calls the AI service or the LLM directly" | Express is the only public API: direct writes to `sales` are grant-denied, AI role is internal SELECT-only | ✅ |
| AI Layer 1 (deterministic): exact revenue/profit/stock/low-stock from SQL | `v_analytics_overview`, `v_product_stock.stock_value`, `v_stock_alerts` — pure SQL, same input → same output | ✅ |
| AI Layer 2 (statistical): sales speed, trends, forecasts, restock quantities, confidence labels | `v_sales_by_product` (avg daily sales, days of cover, last 7/30d), `v_daily_sales_trends`, `v_restock_recommendations` (recommended qty, estimated cost, priority, `confidence_label`). Forecasting itself lives in FastAPI per roadmap Dev 4 — it reads these inputs | ✅ inputs ready |
| AI Layer 3 (language model only restates given facts) | `ai_readonly` can SELECT views but cannot write or call money/stock RPCs — it physically cannot change a number | ✅ tested (INSERT + RPC both permission-denied) |
| Example answer: "14 left ≈ 1.4 days… suggested 86 units ≈ NGN 18,920" | `v_restock_recommendations` exposes exactly these fields: `quantity_on_hand`, `days_of_cover_last_30d`, `recommended_order_quantity`, `estimated_purchase_cost` | ✅ same shape |
| Built for Nigerian retailers; NGN example | `businesses.currency` default `NGN`, timezone `Africa/Lagos` (daily trends bucket per business timezone); seed uses Nigerian grocery products/prices | ✅ |

## Contract endpoints → schema

Auth → Supabase Auth · Business → `businesses` · Products CRUD → `products` (+auto inventory,
DELETE = soft-delete `is_active=false`, see assumptions) · Inventory → `inventory` /
`v_inventory_movements` · Adjustments → `adjust_stock()` · Sales → `record_sale()` ·
Purchases → `record_purchase()` · Analytics (4 GETs) → 4 views · AI (ask/insights/restock)
→ Express→FastAPI over SELECT-only views. Protected-endpoint/JWT/validation/error-format
rules are Express-layer duties; the DB enforces its share (ownership, checks, error codes).

## Roadmap (Dev 2 backend) deliverables

Schema+RLS ✓ · analytics views ✓ · seed data ✓ (exactly the roadmap's 12 products / 30 days) ·
atomic `record_sale()` with idempotency ✓ · isolation + parallel-sale tests ✓ (run during
validation) · `record_purchase()`/`adjust_stock()`/ledger ✓ · read-only AI role ✓ · indexes
on all tenant query paths ✓ (10k-sales load check still to do on staging — indexes are in place).
JWT middleware, health check, OpenAPI = Express deliverables, not SQL.

"After G1" extensions are pre-provisioned where cheap: `barcode`, `image_url`, `suppliers`,
`expenses` tables; receipts from `sale_number` + item snapshots; weekly summaries aggregable
from `v_daily_sales_trends`. CSV import/offline-sync run server-side through the same RPCs
(idempotency keys make offline retries safe).

## Assumptions the documents don't specify — confirm with the integration lead

1. **One business per user** (`owner_id` UNIQUE) — inferred from singular `GET /api/business`.
2. **Exact payment strings**: method ∈ `cash, transfer, card, credit, split, other`;
   status ∈ `paid, partially_paid, unpaid, refunded`. Frontend must send these verbatim.
3. **Product DELETE = soft delete** (`is_active=false`); hard delete is FK-blocked once history exists.
4. **Restock target = 14 days of cover** in the view, and `fast` heuristic ≥ 1 unit/day —
   the AI dev can recompute both from `avg_daily_quantity_last_30d`.
5. **Quantities are numeric** (kg/litre goods), money `numeric(14,2)`.
6. All stock/money writes must go through the three RPCs (service-role callers included) —
   that's what keeps "stock = sum of movements" true.

## Proof queries (run anytime, e.g. for judges' data-integrity questions)

```sql
-- Stock must equal ledger sum for every product (expect 0 rows):
SELECT i.product_id, i.quantity_on_hand, COALESCE(SUM(m.quantity_change),0) AS ledger_sum
FROM inventory i LEFT JOIN stock_movements m ON m.product_id = i.product_id
GROUP BY i.product_id, i.quantity_on_hand
HAVING i.quantity_on_hand <> COALESCE(SUM(m.quantity_change),0);

-- Every sale total must equal the sum of its items (expect 0 rows):
SELECT s.id FROM sales s
JOIN (SELECT sale_id, SUM(line_total) t FROM sale_items GROUP BY sale_id) x ON x.sale_id = s.id
WHERE s.total_amount <> x.t;
```

**Verdict:** aligned with all three documents; no conflicts found in the new deck.
The six assumptions above are the only open decisions — they're flagged for the
integration lead per the contract's "coordinate changes before integration" rule.
