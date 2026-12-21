-- ============================================================================
-- SQUAD FAGGIN — SELECT-only role for the AI service (FastAPI)
-- ============================================================================
-- PURPOSE
--   The AI assistant must answer from VERIFIED data and invent nothing.
--   So the AI service connects as `ai_readonly`, a role that can only
--   SELECT — never INSERT/UPDATE/DELETE, never call the stock/money RPCs,
--   never touch auth data. Its intended query surface is the analytics
--   views (v_analytics_overview, v_sales_by_product, ...), whose figures
--   are computed from real sales / purchases / ledger rows.
--
-- WHY BASE-TABLE SELECT GRANTS TOO?
--   The views use security_invoker = true, so Postgres checks the CALLER's
--   privileges on the underlying tables — a views-only grant would fail
--   with "permission denied for table ...". The read policies below let
--   this internal role read rows; writes remain impossible (no grants,
--   no RPC EXECUTE). Keep this credential server-side ONLY, like the
--   service_role key, and always filter views by the business_id that
--   Express verified from the user's JWT (never from the chat prompt).
--
-- STEP 1 — create the role (pick ONE):
--   Option A (Dashboard): Database → Roles → Create role
--     Name: ai_readonly · Login: enabled · Password: <strong random password>
--   Option B (SQL, run manually — do NOT commit a real password to git):
--     CREATE ROLE ai_readonly WITH LOGIN PASSWORD '<replace-with-strong-password>';
--
-- STEP 2 — run this file in the SQL Editor.
-- STEP 3 — AI service connection string uses ai_readonly (server-side env only).
-- ============================================================================

GRANT USAGE ON SCHEMA public TO ai_readonly;

-- Intended query surface: the computed analytics views.
GRANT SELECT ON
  public.v_product_stock,
  public.v_stock_alerts,
  public.v_sales_by_product,
  public.v_top_products,
  public.v_daily_sales_trends,
  public.v_analytics_overview,
  public.v_restock_recommendations,
  public.v_inventory_movements
TO ai_readonly;

-- Technically required under the views (security_invoker), SELECT only.
GRANT SELECT ON
  public.businesses, public.products, public.inventory, public.suppliers,
  public.sales, public.sale_items, public.purchases, public.purchase_items,
  public.inventory_adjustments, public.stock_movements, public.expenses
TO ai_readonly;

-- Read policies for this role. RLS is enabled on all tables, and a role
-- with no applicable policy sees zero rows — so grant it read access here.
DROP POLICY IF EXISTS ai_readonly_read ON public.businesses;
CREATE POLICY ai_readonly_read ON public.businesses
  FOR SELECT TO ai_readonly USING (true);

DROP POLICY IF EXISTS ai_readonly_read ON public.products;
CREATE POLICY ai_readonly_read ON public.products
  FOR SELECT TO ai_readonly USING (true);

DROP POLICY IF EXISTS ai_readonly_read ON public.inventory;
CREATE POLICY ai_readonly_read ON public.inventory
  FOR SELECT TO ai_readonly USING (true);

DROP POLICY IF EXISTS ai_readonly_read ON public.suppliers;
CREATE POLICY ai_readonly_read ON public.suppliers
  FOR SELECT TO ai_readonly USING (true);

DROP POLICY IF EXISTS ai_readonly_read ON public.sales;
CREATE POLICY ai_readonly_read ON public.sales
  FOR SELECT TO ai_readonly USING (true);

DROP POLICY IF EXISTS ai_readonly_read ON public.sale_items;
CREATE POLICY ai_readonly_read ON public.sale_items
  FOR SELECT TO ai_readonly USING (true);

DROP POLICY IF EXISTS ai_readonly_read ON public.purchases;
CREATE POLICY ai_readonly_read ON public.purchases
  FOR SELECT TO ai_readonly USING (true);

DROP POLICY IF EXISTS ai_readonly_read ON public.purchase_items;
CREATE POLICY ai_readonly_read ON public.purchase_items
  FOR SELECT TO ai_readonly USING (true);

DROP POLICY IF EXISTS ai_readonly_read ON public.inventory_adjustments;
CREATE POLICY ai_readonly_read ON public.inventory_adjustments
  FOR SELECT TO ai_readonly USING (true);

DROP POLICY IF EXISTS ai_readonly_read ON public.stock_movements;
CREATE POLICY ai_readonly_read ON public.stock_movements
  FOR SELECT TO ai_readonly USING (true);

DROP POLICY IF EXISTS ai_readonly_read ON public.expenses;
CREATE POLICY ai_readonly_read ON public.expenses
  FOR SELECT TO ai_readonly USING (true);

-- Explicitly NOT allowed: no writes anywhere, no money/stock RPCs.
REVOKE INSERT, UPDATE, DELETE ON
  public.businesses, public.products, public.inventory, public.suppliers,
  public.sales, public.sale_items, public.purchases, public.purchase_items,
  public.inventory_adjustments, public.stock_movements, public.expenses
FROM ai_readonly;

REVOKE ALL ON FUNCTION public.record_sale(uuid, jsonb, text, text, text, text, text, timestamptz) FROM ai_readonly;
REVOKE ALL ON FUNCTION public.record_purchase(uuid, jsonb, uuid, text, text, text, text, text, timestamptz) FROM ai_readonly;
REVOKE ALL ON FUNCTION public.adjust_stock(uuid, uuid, numeric, numeric, text, text, text) FROM ai_readonly;

-- The AI service must filter every query by the business_id that the
-- Express backend verified from the user's JWT — never a business_id
-- taken from the chat prompt. Example:
--   SELECT * FROM v_analytics_overview WHERE business_id = $1;
--
-- Verification (run as postgres in SQL Editor):
--   SELECT grantee, table_name, privilege_type
--     FROM information_schema.role_table_grants
--    WHERE grantee = 'ai_readonly' ORDER BY table_name;
--   -- expect only SELECT rows.
