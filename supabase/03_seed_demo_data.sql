-- ============================================================================
-- SQUAD FAGGIN — Optional 30-day demo seed (DEV PROJECTS ONLY)
-- ============================================================================
-- WHAT IT DOES
--   For ONE existing business: creates 12 grocery products, records an
--   initial purchase (stock-in) for each, then simulates 30 days of sales
--   through the REAL record_sale() RPC — so inventory, ledger, revenue and
--   profit in the analytics views are all internally consistent.
--   Sales volume per product is deterministic (setseed) so every demo
--   run / rehearsal produces the same believable dataset.
--
-- HOW TO RUN
--   1. Run 01_schema.sql first.
--   2. Register a user (app signup, or Dashboard → Authentication → Users),
--      then create that user's business (app onboarding, or an INSERT).
--   3. Find the business id:
--        SELECT id, name FROM public.businesses;
--   4. Run this file, then call:
--        SELECT public.seed_demo_data('<your-business-uuid>');
--   5. Check the dashboard numbers:
--        SELECT * FROM public.v_analytics_overview;
--        SELECT * FROM public.v_top_products ORDER BY revenue_rank LIMIT 5;
--        SELECT * FROM public.v_restock_recommendations LIMIT 5;
--
--   Milk and Rice initial quantities are intentionally set so those two
--   fast sellers run low by day 30 — the stock-alerts and restock views
--   then have real demo rows for the presentation.
--
--   Run it ONCE per business — it refuses to seed a business that already
--   has products, so you cannot double-load the demo by accident.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.seed_demo_data(p_business_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id   uuid;
  v_product_id uuid;
  v_products   integer := 0;
  v_sales      integer := 0;
  v_day        integer;
  v_prod       record;
  v_prob       double precision;
  v_qty        integer;
  v_sold_at    timestamptz;
  v_result     jsonb;
BEGIN
  SELECT owner_id INTO v_owner_id FROM public.businesses WHERE id = p_business_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BUSINESS_NOT_FOUND: %', p_business_id;
  END IF;

  IF EXISTS (SELECT 1 FROM public.products WHERE business_id = p_business_id) THEN
    RAISE EXCEPTION 'ALREADY_SEEDED: business % already has products — refusing to seed twice', p_business_id;
  END IF;

  PERFORM setseed(0.42);  -- same demo data every run

  -- 12 products + initial stock-in (purchased 31 days ago, before day 1 of sales)
  FOR v_prod IN
    SELECT * FROM (VALUES
      ('Premium Rice (50kg)'       , 'RICE-50'   , 'Grocery'  , 'bag'  , 52000::numeric, 65000::numeric, 15::numeric, 70::numeric, 0.80, 3),
      ('Honey Beans (25kg)'        , 'BEANS-25'  , 'Grocery'  , 'bag'  , 38000,          46000,          15,           100,          0.60, 2),
      ('Yellow Garri (25kg)'       , 'GARRI-25'  , 'Grocery'  , 'bag'  , 24000,          30000,          20,           120,          0.65, 3),
      ('Palm Oil (5L)'             , 'PALM-OIL-5L','Grocery' , 'bottle', 9500,           12000,          20,           150,          0.75, 4),
      ('Vegetable Oil (5L)'        , 'VEG-OIL-5L', 'Grocery' , 'bottle', 11000,          14000,          15,           120,          0.45, 2),
      ('Sugar (25kg)'              , 'SUGAR-25'  , 'Grocery'  , 'bag'  , 21000,          26000,          15,           100,          0.50, 2),
      ('Wheat Flour (25kg)'        , 'FLOUR-25'  , 'Grocery'  , 'bag'  , 19000,          24000,          10,           80,           0.35, 2),
      ('Peak Milk Powder (400g)'   , 'MILK-400'  , 'Grocery'  , 'tin'  , 4500,           5800,           30,           110,          0.70, 5),
      ('Lipton Tea (500g)'         , 'TEA-500'   , 'Grocery'  , 'box'  , 3200,           4200,           20,           150,          0.40, 3),
      ('Biscuits (400g)'           , 'BISC-400'  , 'Snacks'   , 'pack' , 1200,           1600,           50,           300,          0.85, 5),
      ('Bath Soap (200g)'          , 'SOAP-200'  , 'Household', 'piece', 900,            1300,           50,           300,          0.55, 4),
      ('Seasoning Cubes (pack)'    , 'MAGGI-PK'  , 'Grocery'  , 'pack' , 2500,           3200,           40,           250,          0.65, 4)
    ) AS t(product_name, sku, category, unit, cost_price, selling_price, reorder_level, initial_qty, sell_probability, max_daily_qty)
  LOOP
    INSERT INTO public.products
      (business_id, owner_id, name, sku, category, unit, cost_price, selling_price, reorder_level)
    VALUES
      (p_business_id, v_owner_id, v_prod.product_name, v_prod.sku, v_prod.category,
       v_prod.unit, v_prod.cost_price, v_prod.selling_price, v_prod.reorder_level)
    RETURNING id INTO v_product_id;

    v_products := v_products + 1;

    v_result := public.record_purchase(
      p_business_id     => p_business_id,
      p_items           => jsonb_build_array(jsonb_build_object(
                             'product_id', v_product_id,
                             'quantity',   v_prod.initial_qty,
                             'unit_cost',  v_prod.cost_price)),
      p_supplier_name   => 'Demo Supplier',
      p_idempotency_key => 'seed-initial-' || v_prod.sku,
      p_purchased_at    => now() - interval '31 days'
    );
  END LOOP;

  -- 30 days of sales (oldest → newest), business hours 08:00–19:00
  FOR v_day IN 0..29 LOOP
    FOR v_prod IN
      SELECT p.id AS product_id, p.sku,
             CASE p.sku
               WHEN 'RICE-50'    THEN 0.80
               WHEN 'PALM-OIL-5L' THEN 0.75
               WHEN 'MILK-400'   THEN 0.70
               WHEN 'GARRI-25'   THEN 0.65
               WHEN 'MAGGI-PK'   THEN 0.65
               WHEN 'BEANS-25'   THEN 0.60
               WHEN 'SOAP-200'   THEN 0.55
               WHEN 'SUGAR-25'   THEN 0.50
               WHEN 'VEG-OIL-5L' THEN 0.45
               WHEN 'TEA-500'    THEN 0.40
               WHEN 'FLOUR-25'   THEN 0.35
               WHEN 'BISC-400'   THEN 0.85
               ELSE 0.50
             END AS prob,
             CASE WHEN p.sku IN ('RICE-50','GARRI-25') THEN 3
                  WHEN p.sku IN ('MILK-400','BISC-400') THEN 5
                  WHEN p.sku IN ('PALM-OIL-5L','SOAP-200','MAGGI-PK') THEN 4
                  ELSE 2
             END AS max_qty
        FROM public.products p
       WHERE p.business_id = p_business_id
    LOOP
      v_prob := v_prod.prob;
      IF random() < v_prob THEN
        v_qty := 1 + floor(random() * v_prod.max_qty)::integer;
        v_sold_at := date_trunc('day', now())
                   - make_interval(days => 29 - v_day)
                   + make_interval(hours => (8 + floor(random() * 11))::integer,
                                   mins  => floor(random() * 60)::integer);

        PERFORM public.record_sale(
          p_business_id     => p_business_id,
          p_items           => jsonb_build_array(jsonb_build_object(
                                 'product_id', v_prod.product_id,
                                 'quantity',   v_qty)),
          p_payment_method  => (ARRAY['cash','transfer','card'])[1 + floor(random() * 3)::integer],
          p_idempotency_key => 'seed-sale-' || v_prod.sku || '-' || v_day::text,
          p_sold_at         => v_sold_at
        );
        v_sales := v_sales + 1;
      END IF;
    END LOOP;
  END LOOP;

  RETURN jsonb_build_object(
    'business_id', p_business_id,
    'products_created', v_products,
    'sales_created', v_sales,
    'note', 'Demo data only. Percentages/prices are sample NGN figures.');
END;
$$;

COMMENT ON FUNCTION public.seed_demo_data(uuid)
  IS 'DEV ONLY: 12 products + initial stock + 30 days of deterministic sales via the real RPCs. Refuses to run twice on one business.';

REVOKE ALL ON FUNCTION public.seed_demo_data(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seed_demo_data(uuid) TO service_role;

-- NOTE: deliberately NOT granted to `authenticated` — run it from the
-- SQL Editor (postgres) or via the backend service key only.
