-- ============================================================================
-- SQUAD FAGGIN — Intelligent Inventory & Business Assistant
-- Supabase schema v1.0 (initial development)
-- ============================================================================
-- HOW TO RUN
--   1. Supabase Dashboard → SQL Editor → New query
--   2. Paste this ENTIRE file → Run
--   3. Run 02_ai_readonly_grants.sql afterwards (optional, for the AI service)
--   4. Run 03_seed_demo_data.sql only on a dev project (optional demo data)
--
-- ARCHITECTURE THIS SCHEMA SUPPORTS
--   Frontend (React/Vite) → Backend (Express, JWT verified, service_role key)
--                         → AI service (FastAPI, SELECT-only role reading views)
--   The browser never talks to Postgres directly for sales/purchases.
--   Express verifies the Supabase JWT, checks the business belongs to the
--   caller, then calls the SECURITY DEFINER RPCs below with the service key.
--   RLS below is the second line of defence for any direct authenticated access.
--
-- KEY DESIGN RULES (from API contract + roadmap)
--   * One user owns one business               → businesses.owner_id UNIQUE
--   * Every tenant row carries owner_id        → fast, simple RLS per table
--   * Money/stock can never drift              → record_sale()/record_purchase()/
--                                                adjust_stock() are atomic, and
--                                                write a stock_movements ledger row
--   * No invented numbers for AI               → analytics are VIEWS computed
--                                                from sales/purchase/ledger rows
--   * Safe retries on flaky networks           → idempotency_key on sales/purchases
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Helper: keep updated_at honest on every UPDATE
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 1. BUSINESSES  (GET/POST/PUT /api/business)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.businesses (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE
              DEFAULT auth.uid(),
  name        text NOT NULL CHECK (btrim(name) <> ''),
  category    text,                       -- e.g. 'Grocery', 'Pharmacy', 'General Store'
  description text,
  phone       text,
  email       text,
  address     text,
  currency    text NOT NULL DEFAULT 'NGN' CHECK (char_length(currency) = 3),
  timezone    text NOT NULL DEFAULT 'Africa/Lagos',
  logo_url    text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.businesses IS 'One row per shop. owner_id is UNIQUE: one business per user (GET /api/business is singular).';

-- ============================================================================
-- 2. PRODUCTS  (CRUD /api/products)  — stock itself lives in inventory
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.products (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id   uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
                DEFAULT auth.uid(),
  name          text NOT NULL CHECK (btrim(name) <> ''),
  sku           text,
  barcode       text,                     -- ready for future barcode scanning
  category      text,
  description   text,
  unit          text NOT NULL DEFAULT 'pcs',   -- pcs, bag, kg, litre, pack, tin...
  cost_price    numeric(14,2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  selling_price numeric(14,2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  reorder_level numeric(14,3) NOT NULL DEFAULT 5 CHECK (reorder_level >= 0),
  image_url     text,                     -- ready for future product images
  is_active     boolean NOT NULL DEFAULT true,  -- soft-delete flag (see README)
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT products_business_sku_unique     UNIQUE (business_id, sku),
  CONSTRAINT products_business_barcode_unique UNIQUE (business_id, barcode)
);
COMMENT ON TABLE public.products IS 'Catalogue only. Quantity on hand is in inventory; history is in sale_items/stock_movements snapshots.';

-- ============================================================================
-- 3. INVENTORY  (GET /api/inventory) — one row per product, auto-created
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.inventory (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id       uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id          uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
                    DEFAULT auth.uid(),
  product_id        uuid NOT NULL UNIQUE REFERENCES public.products(id) ON DELETE CASCADE,
  quantity_on_hand  numeric(14,3) NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  quantity_reserved numeric(14,3) NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0),
  average_cost      numeric(14,2) NOT NULL DEFAULT 0 CHECK (average_cost >= 0),
  last_counted_at   timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN public.inventory.average_cost IS 'Weighted-average unit cost, updated by record_purchase(). Used for stock valuation and gross profit.';

-- Auto-create the inventory row the moment a product is created,
-- so a product can never exist without stock tracking.
CREATE OR REPLACE FUNCTION public.create_inventory_for_product()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.inventory (business_id, owner_id, product_id, quantity_on_hand, average_cost)
  VALUES (NEW.business_id, NEW.owner_id, NEW.id, 0, NEW.cost_price)
  ON CONFLICT (product_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_create_inventory ON public.products;
CREATE TRIGGER trg_products_create_inventory
  AFTER INSERT ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.create_inventory_for_product();

-- ============================================================================
-- 4. SUPPLIERS  (extension from roadmap "if time allows" — FK-ready now)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.suppliers (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
              DEFAULT auth.uid(),
  name        text NOT NULL CHECK (btrim(name) <> ''),
  phone       text,
  email       text,
  address     text,
  notes       text,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 5. SALES + SALE ITEMS  (GET/POST /api/sales) — created ONLY via record_sale()
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.sales (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
                  DEFAULT auth.uid(),
  idempotency_key text,                   -- client-generated UUID per checkout attempt
  sale_number     text,                   -- optional human reference, e.g. 'SALE-0001'
  customer_name   text,
  payment_method  text NOT NULL DEFAULT 'cash'
                  CHECK (payment_method IN ('cash','transfer','card','credit','split','other')),
  payment_status  text NOT NULL DEFAULT 'paid'
                  CHECK (payment_status IN ('paid','partially_paid','unpaid','refunded')),
  total_amount    numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  total_cost      numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  gross_profit    numeric(14,2) NOT NULL DEFAULT 0,  -- == total_amount - total_cost (set by record_sale)
  note            text,
  sold_at         timestamptz NOT NULL DEFAULT now(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_business_idempotency_unique UNIQUE (business_id, idempotency_key)
);
COMMENT ON TABLE public.sales IS 'Header row only. NEVER insert directly from the app — use record_sale() so stock, ledger and profit stay consistent.';

CREATE TABLE IF NOT EXISTS public.sale_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
               DEFAULT auth.uid(),
  sale_id      uuid NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  product_id   uuid NOT NULL REFERENCES public.products(id),
  product_name text NOT NULL,             -- snapshot at time of sale
  unit_price   numeric(14,2) NOT NULL CHECK (unit_price >= 0),  -- snapshot
  unit_cost    numeric(14,2) NOT NULL CHECK (unit_cost >= 0),   -- snapshot (for profit)
  quantity     numeric(14,3) NOT NULL CHECK (quantity > 0),
  line_total   numeric(14,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  line_cost    numeric(14,2) GENERATED ALWAYS AS (quantity * unit_cost) STORED,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 6. PURCHASES + PURCHASE ITEMS  (GET/POST /api/purchases) — via record_purchase()
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.purchases (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
                  DEFAULT auth.uid(),
  supplier_id     uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  supplier_name   text,                   -- snapshot at time of purchase
  idempotency_key text,
  purchase_number text,
  payment_method  text NOT NULL DEFAULT 'cash'
                  CHECK (payment_method IN ('cash','transfer','card','credit','split','other')),
  payment_status  text NOT NULL DEFAULT 'paid'
                  CHECK (payment_status IN ('paid','partially_paid','unpaid','refunded')),
  total_amount    numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  note            text,
  purchased_at    timestamptz NOT NULL DEFAULT now(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT purchases_business_idempotency_unique UNIQUE (business_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS public.purchase_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
               DEFAULT auth.uid(),
  purchase_id  uuid NOT NULL REFERENCES public.purchases(id) ON DELETE CASCADE,
  product_id   uuid NOT NULL REFERENCES public.products(id),
  product_name text NOT NULL,             -- snapshot
  unit_cost    numeric(14,2) NOT NULL CHECK (unit_cost >= 0),  -- snapshot
  quantity     numeric(14,3) NOT NULL CHECK (quantity > 0),
  line_total   numeric(14,2) GENERATED ALWAYS AS (quantity * unit_cost) STORED,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 7. INVENTORY ADJUSTMENTS  (POST /api/inventory/adjustments) — via adjust_stock()
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.inventory_adjustments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
                  DEFAULT auth.uid(),
  product_id      uuid NOT NULL REFERENCES public.products(id),
  adjustment_type text NOT NULL DEFAULT 'adjustment'
                  CHECK (adjustment_type IN ('increase','decrease','stocktake','correction','adjustment')),
  quantity_change numeric(14,3) NOT NULL CHECK (quantity_change <> 0),
  quantity_before numeric(14,3) NOT NULL CHECK (quantity_before >= 0),
  quantity_after  numeric(14,3) NOT NULL CHECK (quantity_after >= 0),
  reason          text NOT NULL CHECK (btrim(reason) <> ''),
  note            text,
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 8. STOCK MOVEMENTS — the ledger. Every stock change writes one row here.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
                  DEFAULT auth.uid(),
  product_id      uuid NOT NULL REFERENCES public.products(id),
  movement_type   text NOT NULL
                  CHECK (movement_type IN ('sale','purchase','adjustment','stocktake','correction','initial_stock','return')),
  quantity_change numeric(14,3) NOT NULL CHECK (quantity_change <> 0),  -- + in, - out
  quantity_before numeric(14,3) NOT NULL CHECK (quantity_before >= 0),
  quantity_after  numeric(14,3) NOT NULL CHECK (quantity_after >= 0),
  unit_cost       numeric(14,2) CHECK (unit_cost IS NULL OR unit_cost >= 0),
  reference_type  text CHECK (reference_type IN ('sale','purchase','adjustment')),
  reference_id    uuid,                   -- polymorphic: sales.id / purchases.id / inventory_adjustments.id
  note            text,
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.stock_movements IS 'Append-only ledger. If stock ever looks wrong, this table explains why. Never update/delete rows here.';

-- ============================================================================
-- 9. EXPENSES  (roadmap extension — needed later for net profit / weekly summary)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.expenses (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id    uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
                 DEFAULT auth.uid(),
  category       text NOT NULL DEFAULT 'other',
  description    text NOT NULL CHECK (btrim(description) <> ''),
  amount         numeric(14,2) NOT NULL CHECK (amount > 0),
  payment_method text NOT NULL DEFAULT 'cash'
                 CHECK (payment_method IN ('cash','transfer','card','credit','split','other')),
  incurred_at    timestamptz NOT NULL DEFAULT now(),
  note           text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

-- updated_at triggers ---------------------------------------------------------
DROP TRIGGER IF EXISTS trg_businesses_updated_at ON public.businesses;
CREATE TRIGGER trg_businesses_updated_at BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_inventory_updated_at ON public.inventory;
CREATE TRIGGER trg_inventory_updated_at BEFORE UPDATE ON public.inventory
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_suppliers_updated_at ON public.suppliers;
CREATE TRIGGER trg_suppliers_updated_at BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_expenses_updated_at ON public.expenses;
CREATE TRIGGER trg_expenses_updated_at BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- INDEXES  (tenant-first: almost every query starts with business_id)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_products_business_active   ON public.products (business_id, is_active);
CREATE INDEX IF NOT EXISTS idx_products_business_category ON public.products (business_id, category);
CREATE INDEX IF NOT EXISTS idx_inventory_business         ON public.inventory (business_id);
CREATE INDEX IF NOT EXISTS idx_sales_business_sold_at     ON public.sales (business_id, sold_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_owner                ON public.sales (owner_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale            ON public.sale_items (sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_business_prod   ON public.sale_items (business_id, product_id);
CREATE INDEX IF NOT EXISTS idx_purchases_business_at      ON public.purchases (business_id, purchased_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase    ON public.purchase_items (purchase_id);
CREATE INDEX IF NOT EXISTS idx_purchase_items_business_prod ON public.purchase_items (business_id, product_id);
CREATE INDEX IF NOT EXISTS idx_movements_product_created  ON public.stock_movements (product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_movements_business_created ON public.stock_movements (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_movements_reference        ON public.stock_movements (reference_type, reference_id);
CREATE INDEX IF NOT EXISTS idx_adjustments_product        ON public.inventory_adjustments (product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_suppliers_business         ON public.suppliers (business_id);
CREATE INDEX IF NOT EXISTS idx_expenses_business_at       ON public.expenses (business_id, incurred_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY
--   * authenticated (direct Supabase calls): own rows only, and money/stock
--     tables are READ-ONLY — writes must go through the RPCs below.
--   * service_role (Express backend): bypasses RLS, is the trusted writer.
-- ============================================================================
ALTER TABLE public.businesses            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses              ENABLE ROW LEVEL SECURITY;

-- Full own-row CRUD: catalogue-like tables
DROP POLICY IF EXISTS businesses_own_rows ON public.businesses;
CREATE POLICY businesses_own_rows ON public.businesses
  FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS products_own_rows ON public.products;
CREATE POLICY products_own_rows ON public.products
  FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS suppliers_own_rows ON public.suppliers;
CREATE POLICY suppliers_own_rows ON public.suppliers
  FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS expenses_own_rows ON public.expenses;
CREATE POLICY expenses_own_rows ON public.expenses
  FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- Read-own only: stock & money tables (writes happen inside the RPCs,
-- which run as SECURITY DEFINER / service_role)
DROP POLICY IF EXISTS inventory_own_rows ON public.inventory;
CREATE POLICY inventory_own_rows ON public.inventory
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

DROP POLICY IF EXISTS sales_own_rows ON public.sales;
CREATE POLICY sales_own_rows ON public.sales
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

DROP POLICY IF EXISTS sale_items_own_rows ON public.sale_items;
CREATE POLICY sale_items_own_rows ON public.sale_items
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

DROP POLICY IF EXISTS purchases_own_rows ON public.purchases;
CREATE POLICY purchases_own_rows ON public.purchases
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

DROP POLICY IF EXISTS purchase_items_own_rows ON public.purchase_items;
CREATE POLICY purchase_items_own_rows ON public.purchase_items
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

DROP POLICY IF EXISTS adjustments_own_rows ON public.inventory_adjustments;
CREATE POLICY adjustments_own_rows ON public.inventory_adjustments
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

DROP POLICY IF EXISTS movements_own_rows ON public.stock_movements;
CREATE POLICY movements_own_rows ON public.stock_movements
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

-- ============================================================================
-- RPC 1: record_sale() — atomic sale + stock deduction + ledger (roadmap Dev 2)
--   * Locks inventory rows FOR UPDATE (in product_id order → no deadlocks,
--     no parallel overselling).
--   * Replays safely: same (business_id, idempotency_key) returns the
--     original sale instead of double-deducting.
--   * Raises 'INSUFFICIENT_STOCK: ...' → Express maps this to HTTP 400.
--   * p_items: [{"product_id":"<uuid>", "quantity":2, "unit_price":1500}, ...]
--     unit_price is optional (defaults to products.selling_price).
-- ============================================================================
CREATE OR REPLACE FUNCTION public.record_sale(
  p_business_id     uuid,
  p_items           jsonb,
  p_payment_method  text        DEFAULT 'cash',
  p_payment_status  text        DEFAULT 'paid',
  p_customer_name   text        DEFAULT NULL,
  p_note            text        DEFAULT NULL,
  p_idempotency_key text        DEFAULT NULL,
  p_sold_at         timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id    uuid;
  v_sale_id     uuid;
  v_total       numeric(14,2) := 0;
  v_cost        numeric(14,2) := 0;
  v_exist_total numeric(14,2);
  v_exist_cost  numeric(14,2);
  v_rec         record;
  v_item        jsonb;
  v_product_id  uuid;
  v_qty         numeric(14,3);
  v_unit_price  numeric(14,2);
  v_unit_cost   numeric(14,2);
  v_product     record;
  v_qty_before  numeric(14,3);
  v_qty_after   numeric(14,3);
BEGIN
  -- Idempotent replay: this checkout already succeeded.
  -- NOTE: probe into separate variables — a no-rows SELECT INTO would
  -- otherwise NULL out the v_total/v_cost accumulators below.
  IF p_idempotency_key IS NOT NULL THEN
    SELECT id, total_amount, total_cost INTO v_sale_id, v_exist_total, v_exist_cost
      FROM public.sales
     WHERE business_id = p_business_id AND idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'sale_id', v_sale_id, 'total_amount', v_exist_total, 'total_cost', v_exist_cost,
        'gross_profit', v_exist_total - v_exist_cost, 'idempotent_replay', true);
    END IF;
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'EMPTY_SALE_ITEMS: at least one item is required';
  END IF;
  IF p_payment_method NOT IN ('cash','transfer','card','credit','split','other') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_METHOD: %', p_payment_method;
  END IF;
  IF p_payment_status NOT IN ('paid','partially_paid','unpaid','refunded') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_STATUS: %', p_payment_status;
  END IF;

  SELECT owner_id INTO v_owner_id FROM public.businesses WHERE id = p_business_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BUSINESS_NOT_FOUND: %', p_business_id;
  END IF;
  -- Direct authenticated calls are ownership-checked here.
  -- Service-role calls (Express) have auth.uid() = NULL and were already
  -- verified by Express JWT middleware before reaching this RPC.
  IF auth.uid() IS NOT NULL AND v_owner_id <> auth.uid() THEN
    RAISE EXCEPTION 'FORBIDDEN: business does not belong to caller' USING ERRCODE = '42501';
  END IF;

  -- Header first (totals updated at the end). Any failure below rolls back
  -- the whole transaction, so stock can never be half-deducted.
  BEGIN
    INSERT INTO public.sales
      (business_id, owner_id, idempotency_key, customer_name, payment_method,
       payment_status, total_amount, total_cost, gross_profit, note, sold_at)
    VALUES
      (p_business_id, v_owner_id, p_idempotency_key, p_customer_name, p_payment_method,
       p_payment_status, 0, 0, 0, p_note, COALESCE(p_sold_at, now()))
    RETURNING id INTO v_sale_id;
  EXCEPTION WHEN unique_violation THEN
    -- A parallel request with the same idempotency key won the race.
    IF p_idempotency_key IS NOT NULL THEN
      SELECT id, total_amount, total_cost INTO v_sale_id, v_exist_total, v_exist_cost
        FROM public.sales
       WHERE business_id = p_business_id AND idempotency_key = p_idempotency_key;
      IF FOUND THEN
        RETURN jsonb_build_object(
          'sale_id', v_sale_id, 'total_amount', v_exist_total, 'total_cost', v_exist_cost,
          'gross_profit', v_exist_total - v_exist_cost, 'idempotent_replay', true);
      END IF;
    END IF;
    RAISE;
  END;

  -- Items in deterministic order → consistent lock order, no deadlocks.
  FOR v_rec IN
    SELECT value AS elem
      FROM jsonb_array_elements(p_items) AS t(value)
     ORDER BY (value->>'product_id')::uuid
  LOOP
    v_item := v_rec.elem;

    IF v_item->>'product_id' IS NULL THEN
      RAISE EXCEPTION 'PRODUCT_ID_REQUIRED: every sale item needs a product_id';
    END IF;
    v_product_id := (v_item->>'product_id')::uuid;
    v_qty := COALESCE((v_item->>'quantity')::numeric, 0);
    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'INVALID_QUANTITY: quantity must be > 0 for product %', v_product_id;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.products
                    WHERE id = v_product_id AND business_id = p_business_id) THEN
      RAISE EXCEPTION 'PRODUCT_NOT_FOUND: % does not belong to this business', v_product_id;
    END IF;

    INSERT INTO public.inventory (business_id, owner_id, product_id, quantity_on_hand, average_cost)
    VALUES (p_business_id, v_owner_id, v_product_id, 0, 0)
    ON CONFLICT (product_id) DO NOTHING;

    SELECT p.id, p.name, p.selling_price, p.cost_price, p.is_active,
           i.id AS inventory_id, i.quantity_on_hand, i.average_cost
      INTO v_product
      FROM public.products p
      JOIN public.inventory i ON i.product_id = p.id
     WHERE p.id = v_product_id AND p.business_id = p_business_id
       FOR UPDATE OF i;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'PRODUCT_NOT_FOUND: % does not belong to this business', v_product_id;
    END IF;
    IF NOT v_product.is_active THEN
      RAISE EXCEPTION 'PRODUCT_INACTIVE: % (%) is not on sale', v_product_id, v_product.name;
    END IF;

    v_qty_before := v_product.quantity_on_hand;
    IF v_qty_before < v_qty THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK: product % (%) has % available, requested %',
        v_product_id, v_product.name, v_qty_before, v_qty;
    END IF;

    v_unit_price := COALESCE((v_item->>'unit_price')::numeric, v_product.selling_price);
    v_unit_cost  := COALESCE((v_item->>'unit_cost')::numeric,
                             NULLIF(v_product.average_cost, 0), v_product.cost_price);
    IF v_unit_price < 0 OR v_unit_cost < 0 THEN
      RAISE EXCEPTION 'INVALID_PRICE: prices cannot be negative for product %', v_product_id;
    END IF;

    v_qty_after := v_qty_before - v_qty;
    UPDATE public.inventory
       SET quantity_on_hand = v_qty_after
     WHERE id = v_product.inventory_id;

    INSERT INTO public.sale_items
      (business_id, owner_id, sale_id, product_id, product_name, unit_price, unit_cost, quantity)
    VALUES
      (p_business_id, v_owner_id, v_sale_id, v_product_id, v_product.name, v_unit_price, v_unit_cost, v_qty);

    INSERT INTO public.stock_movements
      (business_id, owner_id, product_id, movement_type, quantity_change,
       quantity_before, quantity_after, unit_cost, reference_type, reference_id, created_by)
    VALUES
      (p_business_id, v_owner_id, v_product_id, 'sale', -v_qty,
       v_qty_before, v_qty_after, v_unit_cost, 'sale', v_sale_id, v_owner_id);

    v_total := v_total + (v_qty * v_unit_price);
    v_cost  := v_cost  + (v_qty * v_unit_cost);
  END LOOP;

  UPDATE public.sales
     SET total_amount = v_total, total_cost = v_cost, gross_profit = v_total - v_cost
   WHERE id = v_sale_id;

  RETURN jsonb_build_object(
    'sale_id', v_sale_id, 'total_amount', v_total, 'total_cost', v_cost,
    'gross_profit', v_total - v_cost, 'idempotent_replay', false);
END;
$$;
COMMENT ON FUNCTION public.record_sale(uuid, jsonb, text, text, text, text, text, timestamptz)
  IS 'Atomic sale: validates stock, deducts inventory, writes sale_items + ledger. Idempotent via p_idempotency_key.';

-- ============================================================================
-- RPC 2: record_purchase() — restock + weighted-average cost + ledger
--   * p_items: [{"product_id":"<uuid>", "quantity":10, "unit_cost":1200}, ...]
--     unit_cost is optional (defaults to products.cost_price).
--   * Updates inventory.average_cost AND products.cost_price to the new
--     weighted average: (old_qty*old_avg + new_qty*new_cost) / (old_qty+new_qty)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.record_purchase(
  p_business_id     uuid,
  p_items           jsonb,
  p_supplier_id     uuid        DEFAULT NULL,
  p_supplier_name   text        DEFAULT NULL,
  p_payment_method  text        DEFAULT 'cash',
  p_payment_status  text        DEFAULT 'paid',
  p_note            text        DEFAULT NULL,
  p_idempotency_key text        DEFAULT NULL,
  p_purchased_at    timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id    uuid;
  v_supplier    text := p_supplier_name;
  v_purchase_id uuid;
  v_total       numeric(14,2) := 0;
  v_exist_total numeric(14,2);
  v_rec         record;
  v_item        jsonb;
  v_product_id  uuid;
  v_qty         numeric(14,3);
  v_unit_cost   numeric(14,2);
  v_product     record;
  v_qty_before  numeric(14,3);
  v_qty_after   numeric(14,3);
  v_before_cost numeric(14,2);
  v_new_avg     numeric(14,2);
BEGIN
  -- Probe into a separate variable so a no-rows SELECT INTO cannot
  -- NULL out the v_total accumulator below.
  IF p_idempotency_key IS NOT NULL THEN
    SELECT id, total_amount INTO v_purchase_id, v_exist_total
      FROM public.purchases
     WHERE business_id = p_business_id AND idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'purchase_id', v_purchase_id, 'total_amount', v_exist_total, 'idempotent_replay', true);
    END IF;
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'EMPTY_PURCHASE_ITEMS: at least one item is required';
  END IF;
  IF p_payment_method NOT IN ('cash','transfer','card','credit','split','other') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_METHOD: %', p_payment_method;
  END IF;
  IF p_payment_status NOT IN ('paid','partially_paid','unpaid','refunded') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_STATUS: %', p_payment_status;
  END IF;

  SELECT owner_id INTO v_owner_id FROM public.businesses WHERE id = p_business_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BUSINESS_NOT_FOUND: %', p_business_id;
  END IF;
  IF auth.uid() IS NOT NULL AND v_owner_id <> auth.uid() THEN
    RAISE EXCEPTION 'FORBIDDEN: business does not belong to caller' USING ERRCODE = '42501';
  END IF;

  IF p_supplier_id IS NOT NULL THEN
    SELECT name INTO v_supplier FROM public.suppliers
     WHERE id = p_supplier_id AND business_id = p_business_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'SUPPLIER_NOT_FOUND: % does not belong to this business', p_supplier_id;
    END IF;
  END IF;

  BEGIN
    INSERT INTO public.purchases
      (business_id, owner_id, supplier_id, supplier_name, idempotency_key,
       payment_method, payment_status, total_amount, note, purchased_at)
    VALUES
      (p_business_id, v_owner_id, p_supplier_id, v_supplier, p_idempotency_key,
       p_payment_method, p_payment_status, 0, p_note, COALESCE(p_purchased_at, now()))
    RETURNING id INTO v_purchase_id;
  EXCEPTION WHEN unique_violation THEN
    IF p_idempotency_key IS NOT NULL THEN
      SELECT id, total_amount INTO v_purchase_id, v_exist_total
        FROM public.purchases
       WHERE business_id = p_business_id AND idempotency_key = p_idempotency_key;
      IF FOUND THEN
        RETURN jsonb_build_object(
          'purchase_id', v_purchase_id, 'total_amount', v_exist_total, 'idempotent_replay', true);
      END IF;
    END IF;
    RAISE;
  END;

  FOR v_rec IN
    SELECT value AS elem
      FROM jsonb_array_elements(p_items) AS t(value)
     ORDER BY (value->>'product_id')::uuid
  LOOP
    v_item := v_rec.elem;

    IF v_item->>'product_id' IS NULL THEN
      RAISE EXCEPTION 'PRODUCT_ID_REQUIRED: every purchase item needs a product_id';
    END IF;
    v_product_id := (v_item->>'product_id')::uuid;
    v_qty := COALESCE((v_item->>'quantity')::numeric, 0);
    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'INVALID_QUANTITY: quantity must be > 0 for product %', v_product_id;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.products
                    WHERE id = v_product_id AND business_id = p_business_id) THEN
      RAISE EXCEPTION 'PRODUCT_NOT_FOUND: % does not belong to this business', v_product_id;
    END IF;

    INSERT INTO public.inventory (business_id, owner_id, product_id, quantity_on_hand, average_cost)
    VALUES (p_business_id, v_owner_id, v_product_id, 0, 0)
    ON CONFLICT (product_id) DO NOTHING;

    SELECT p.id, p.name, p.cost_price,
           i.id AS inventory_id, i.quantity_on_hand, i.average_cost
      INTO v_product
      FROM public.products p
      JOIN public.inventory i ON i.product_id = p.id
     WHERE p.id = v_product_id AND p.business_id = p_business_id
       FOR UPDATE OF i;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'PRODUCT_NOT_FOUND: % does not belong to this business', v_product_id;
    END IF;

    v_unit_cost := COALESCE((v_item->>'unit_cost')::numeric, v_product.cost_price);
    IF v_unit_cost < 0 THEN
      RAISE EXCEPTION 'INVALID_PRICE: unit_cost cannot be negative for product %', v_product_id;
    END IF;

    v_qty_before  := v_product.quantity_on_hand;
    v_qty_after   := v_qty_before + v_qty;
    v_before_cost := COALESCE(NULLIF(v_product.average_cost, 0), v_product.cost_price);
    v_new_avg := ROUND(
      ((v_qty_before * v_before_cost) + (v_qty * v_unit_cost)) / NULLIF(v_qty_after, 0), 2);

    UPDATE public.inventory
       SET quantity_on_hand = v_qty_after, average_cost = v_new_avg
     WHERE id = v_product.inventory_id;

    -- Keep the catalogue cost in sync with the weighted average.
    UPDATE public.products SET cost_price = v_new_avg WHERE id = v_product_id;

    INSERT INTO public.purchase_items
      (business_id, owner_id, purchase_id, product_id, product_name, unit_cost, quantity)
    VALUES
      (p_business_id, v_owner_id, v_purchase_id, v_product_id, v_product.name, v_unit_cost, v_qty);

    INSERT INTO public.stock_movements
      (business_id, owner_id, product_id, movement_type, quantity_change,
       quantity_before, quantity_after, unit_cost, reference_type, reference_id, created_by)
    VALUES
      (p_business_id, v_owner_id, v_product_id, 'purchase', v_qty,
       v_qty_before, v_qty_after, v_unit_cost, 'purchase', v_purchase_id, v_owner_id);

    v_total := v_total + (v_qty * v_unit_cost);
  END LOOP;

  UPDATE public.purchases SET total_amount = v_total WHERE id = v_purchase_id;

  RETURN jsonb_build_object(
    'purchase_id', v_purchase_id, 'total_amount', v_total, 'idempotent_replay', false);
END;
$$;
COMMENT ON FUNCTION public.record_purchase(uuid, jsonb, uuid, text, text, text, text, text, timestamptz)
  IS 'Atomic restock: adds quantity, updates weighted-average cost, writes purchase_items + ledger. Idempotent via p_idempotency_key.';

-- ============================================================================
-- RPC 3: adjust_stock() — POST /api/inventory/adjustments
--   Pass EITHER p_quantity_change (+/- delta, e.g. damaged stock = -3)
--   OR     p_new_quantity (physical stocktake count, delta is computed).
--   p_reason is REQUIRED — every adjustment must be explainable in the ledger.
--   Raises 'INSUFFICIENT_STOCK: ...' if the result would go below zero.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.adjust_stock(
  p_business_id     uuid,
  p_product_id      uuid,
  p_quantity_change numeric(14,3) DEFAULT NULL,
  p_new_quantity    numeric(14,3) DEFAULT NULL,
  p_reason          text          DEFAULT NULL,
  p_note            text          DEFAULT NULL,
  p_adjustment_type text          DEFAULT 'adjustment'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id    uuid;
  v_product     record;
  v_before      numeric(14,3);
  v_after       numeric(14,3);
  v_delta       numeric(14,3);
  v_adj_id      uuid;
  v_movement    text;
BEGIN
  IF (p_quantity_change IS NULL AND p_new_quantity IS NULL)
     OR (p_quantity_change IS NOT NULL AND p_new_quantity IS NOT NULL) THEN
    RAISE EXCEPTION 'INVALID_ADJUSTMENT: pass exactly one of p_quantity_change or p_new_quantity';
  END IF;
  IF p_reason IS NULL OR btrim(p_reason) = '' THEN
    RAISE EXCEPTION 'REASON_REQUIRED: every stock adjustment needs a reason';
  END IF;
  IF p_adjustment_type NOT IN ('increase','decrease','stocktake','correction','adjustment') THEN
    RAISE EXCEPTION 'INVALID_ADJUSTMENT_TYPE: %', p_adjustment_type;
  END IF;

  SELECT owner_id INTO v_owner_id FROM public.businesses WHERE id = p_business_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BUSINESS_NOT_FOUND: %', p_business_id;
  END IF;
  IF auth.uid() IS NOT NULL AND v_owner_id <> auth.uid() THEN
    RAISE EXCEPTION 'FORBIDDEN: business does not belong to caller' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.products
                  WHERE id = p_product_id AND business_id = p_business_id) THEN
    RAISE EXCEPTION 'PRODUCT_NOT_FOUND: % does not belong to this business', p_product_id;
  END IF;

  INSERT INTO public.inventory (business_id, owner_id, product_id, quantity_on_hand, average_cost)
  VALUES (p_business_id, v_owner_id, p_product_id, 0, 0)
  ON CONFLICT (product_id) DO NOTHING;

  SELECT p.id, p.name, i.id AS inventory_id, i.quantity_on_hand
    INTO v_product
    FROM public.products p
    JOIN public.inventory i ON i.product_id = p.id
   WHERE p.id = p_product_id AND p.business_id = p_business_id
     FOR UPDATE OF i;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PRODUCT_NOT_FOUND: % does not belong to this business', p_product_id;
  END IF;

  v_before := v_product.quantity_on_hand;
  v_after  := COALESCE(p_new_quantity, v_before + p_quantity_change);
  v_delta  := v_after - v_before;

  IF v_after < 0 THEN
    RAISE EXCEPTION 'INSUFFICIENT_STOCK: product % (%) has % available, adjustment would leave %',
      p_product_id, v_product.name, v_before, v_after;
  END IF;
  IF v_delta = 0 THEN
    RAISE EXCEPTION 'INVALID_ADJUSTMENT: quantity does not change anything';
  END IF;

  INSERT INTO public.inventory_adjustments
    (business_id, owner_id, product_id, adjustment_type, quantity_change,
     quantity_before, quantity_after, reason, note, created_by)
  VALUES
    (p_business_id, v_owner_id, p_product_id, p_adjustment_type, v_delta,
     v_before, v_after, p_reason, p_note, v_owner_id)
  RETURNING id INTO v_adj_id;

  UPDATE public.inventory
     SET quantity_on_hand = v_after,
         last_counted_at = CASE WHEN p_new_quantity IS NOT NULL THEN now() ELSE last_counted_at END
   WHERE id = v_product.inventory_id;

  v_movement := CASE p_adjustment_type
                  WHEN 'stocktake'  THEN 'stocktake'
                  WHEN 'correction' THEN 'correction'
                  ELSE 'adjustment'
                END;

  INSERT INTO public.stock_movements
    (business_id, owner_id, product_id, movement_type, quantity_change,
     quantity_before, quantity_after, reference_type, reference_id, note, created_by)
  VALUES
    (p_business_id, v_owner_id, p_product_id, v_movement, v_delta,
     v_before, v_after, 'adjustment', v_adj_id, p_reason, v_owner_id);

  RETURN jsonb_build_object(
    'adjustment_id', v_adj_id, 'product_id', p_product_id,
    'quantity_before', v_before, 'quantity_after', v_after, 'quantity_change', v_delta);
END;
$$;
COMMENT ON FUNCTION public.adjust_stock(uuid, uuid, numeric, numeric, text, text, text)
  IS 'Manual stock correction/stocktake. Exactly one of p_quantity_change / p_new_quantity, plus a mandatory reason.';

-- RPC permissions: nobody public; Express (service_role) and signed-in users
-- (ownership-checked inside each function) may execute.
REVOKE ALL ON FUNCTION public.record_sale(uuid, jsonb, text, text, text, text, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_purchase(uuid, jsonb, uuid, text, text, text, text, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.adjust_stock(uuid, uuid, numeric, numeric, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_sale(uuid, jsonb, text, text, text, text, text, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_purchase(uuid, jsonb, uuid, text, text, text, text, text, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.adjust_stock(uuid, uuid, numeric, numeric, text, text, text) TO authenticated, service_role;

-- ============================================================================
-- ANALYTICS VIEWS  (GET /api/analytics/*  +  verified data source for AI)
-- security_invoker = true → RLS of the calling user still applies.
-- The AI role is SELECT-only with no RPC/write access (see
-- 02_ai_readonly_grants.sql), so the assistant can never invent a number:
-- it reads computed truth, filtered by the JWT-verified business_id.
-- ============================================================================

-- Current stock per product, with valuation + status
CREATE OR REPLACE VIEW public.v_product_stock
WITH (security_invoker = true) AS
SELECT
  p.business_id,
  p.owner_id,
  p.id              AS product_id,
  p.name            AS product_name,
  p.sku,
  p.barcode,
  p.category,
  p.unit,
  p.cost_price,
  p.selling_price,
  p.reorder_level,
  p.is_active,
  p.image_url,
  COALESCE(i.quantity_on_hand, 0)  AS quantity_on_hand,
  COALESCE(i.quantity_reserved, 0) AS quantity_reserved,
  COALESCE(i.average_cost, p.cost_price) AS average_cost,
  COALESCE(i.quantity_on_hand, 0) * COALESCE(i.average_cost, p.cost_price) AS stock_value,
  CASE
    WHEN COALESCE(i.quantity_on_hand, 0) = 0 THEN 'out_of_stock'
    WHEN COALESCE(i.quantity_on_hand, 0) <= p.reorder_level THEN 'low_stock'
    ELSE 'in_stock'
  END AS stock_status,
  i.last_counted_at,
  i.updated_at AS last_stock_updated_at,
  p.created_at,
  p.updated_at
FROM public.products p
LEFT JOIN public.inventory i ON i.product_id = p.id;

-- Low / out-of-stock alerts  →  GET /api/analytics/stock-alerts
CREATE OR REPLACE VIEW public.v_stock_alerts
WITH (security_invoker = true) AS
SELECT *
FROM public.v_product_stock
WHERE is_active
  AND (quantity_on_hand = 0 OR quantity_on_hand <= reorder_level);

-- Per-product sales performance + velocity (last 7 / 30 days, rolling)
CREATE OR REPLACE VIEW public.v_sales_by_product
WITH (security_invoker = true) AS
WITH sale_agg AS (
  SELECT
    si.business_id,
    s.owner_id,
    si.product_id,
    SUM(si.quantity)                    AS total_quantity_sold,
    SUM(si.line_total)                  AS total_revenue,
    SUM(si.line_cost)                   AS total_cost,
    COUNT(DISTINCT si.sale_id)          AS transaction_count,
    MIN(s.sold_at)                      AS first_sold_at,
    MAX(s.sold_at)                      AS last_sold_at,
    SUM(CASE WHEN s.sold_at >= now() - interval '7 days'  THEN si.quantity ELSE 0 END) AS quantity_sold_last_7d,
    SUM(CASE WHEN s.sold_at >= now() - interval '30 days' THEN si.quantity ELSE 0 END) AS quantity_sold_last_30d,
    SUM(CASE WHEN s.sold_at >= now() - interval '30 days' THEN si.line_total ELSE 0 END) AS revenue_last_30d
  FROM public.sale_items si
  JOIN public.sales s ON s.id = si.sale_id
  GROUP BY si.business_id, s.owner_id, si.product_id
)
SELECT
  ps.business_id,
  ps.owner_id,
  ps.product_id,
  ps.product_name,
  ps.sku,
  ps.category,
  ps.unit,
  ps.is_active,
  ps.quantity_on_hand,
  ps.reorder_level,
  ps.average_cost,
  ps.selling_price,
  ps.stock_status,
  COALESCE(sa.total_quantity_sold, 0)      AS total_quantity_sold,
  COALESCE(sa.total_revenue, 0)            AS total_revenue,
  COALESCE(sa.total_cost, 0)               AS total_cost,
  COALESCE(sa.total_revenue, 0) - COALESCE(sa.total_cost, 0) AS gross_profit,
  COALESCE(sa.transaction_count, 0)        AS transaction_count,
  sa.first_sold_at,
  sa.last_sold_at,
  CASE WHEN sa.first_sold_at IS NULL THEN NULL
       ELSE GREATEST((CURRENT_DATE - (sa.first_sold_at AT TIME ZONE 'Africa/Lagos')::date), 0)
  END AS days_since_first_sale,
  COALESCE(sa.quantity_sold_last_7d, 0)    AS quantity_sold_last_7d,
  COALESCE(sa.quantity_sold_last_30d, 0)   AS quantity_sold_last_30d,
  COALESCE(sa.revenue_last_30d, 0)         AS revenue_last_30d,
  COALESCE(sa.quantity_sold_last_30d, 0) / 30.0 AS avg_daily_quantity_last_30d,
  CASE WHEN COALESCE(sa.quantity_sold_last_30d, 0) > 0
       THEN ps.quantity_on_hand / (sa.quantity_sold_last_30d / 30.0)
       ELSE NULL
  END AS days_of_cover_last_30d,
  CASE
    WHEN sa.product_id IS NULL THEN 'no_sales'
    WHEN ps.quantity_on_hand = 0 THEN 'out_of_stock'
    WHEN COALESCE(sa.quantity_sold_last_30d, 0) / 30.0 >= 1 THEN 'fast'
    WHEN COALESCE(sa.quantity_sold_last_30d, 0) > 0 THEN 'slow'
    ELSE 'no_recent_sales'
  END AS velocity_class_heuristic
FROM public.v_product_stock ps
LEFT JOIN sale_agg sa
  ON sa.product_id = ps.product_id AND sa.business_id = ps.business_id;

-- Ranked products  →  GET /api/analytics/top-products
CREATE OR REPLACE VIEW public.v_top_products
WITH (security_invoker = true) AS
SELECT
  sbp.*,
  ROW_NUMBER() OVER (PARTITION BY sbp.business_id ORDER BY sbp.total_revenue DESC)        AS revenue_rank,
  ROW_NUMBER() OVER (PARTITION BY sbp.business_id ORDER BY sbp.total_quantity_sold DESC)  AS quantity_rank,
  ROW_NUMBER() OVER (PARTITION BY sbp.business_id ORDER BY sbp.revenue_last_30d DESC)     AS revenue_rank_last_30d
FROM public.v_sales_by_product sbp
WHERE sbp.total_revenue > 0;

-- Daily revenue/profit series (bucketed in the business timezone)
-- → GET /api/analytics/sales-trends (backend filters/orders by sale_date)
CREATE OR REPLACE VIEW public.v_daily_sales_trends
WITH (security_invoker = true) AS
SELECT
  s.business_id,
  s.owner_id,
  (s.sold_at AT TIME ZONE b.timezone)::date AS sale_date,
  COUNT(*)                                  AS transaction_count,
  SUM(s.total_amount)                       AS revenue,
  SUM(s.total_cost)                         AS total_cost,
  SUM(s.total_amount - s.total_cost)        AS gross_profit
FROM public.sales s
JOIN public.businesses b ON b.id = s.business_id
GROUP BY s.business_id, s.owner_id, (s.sold_at AT TIME ZONE b.timezone)::date;

-- One-row KPI dashboard per business  →  GET /api/analytics/overview
CREATE OR REPLACE VIEW public.v_analytics_overview
WITH (security_invoker = true) AS
WITH business_sales AS (
  SELECT
    b.id AS business_id,
    COUNT(s.id) AS total_transactions,
    COALESCE(SUM(s.total_amount), 0) AS total_revenue,
    COALESCE(SUM(s.total_cost), 0)   AS total_cost,
    COALESCE(SUM(s.total_amount - s.total_cost), 0) AS gross_profit,
    COALESCE(SUM(CASE WHEN s.sold_at >= now() - interval '7 days'  THEN s.total_amount ELSE 0 END), 0) AS revenue_last_7d,
    COALESCE(SUM(CASE WHEN s.sold_at >= now() - interval '30 days' THEN s.total_amount ELSE 0 END), 0) AS revenue_last_30d,
    COALESCE(SUM(CASE WHEN s.sold_at >= now() - interval '30 days' THEN s.total_amount - s.total_cost ELSE 0 END), 0) AS gross_profit_last_30d
  FROM public.businesses b
  LEFT JOIN public.sales s ON s.business_id = b.id
  GROUP BY b.id
),
business_products AS (
  SELECT business_id,
         COUNT(*) FILTER (WHERE is_active) AS active_products,
         COUNT(*)                          AS total_products
    FROM public.products
   GROUP BY business_id
),
business_stock AS (
  SELECT business_id,
         COALESCE(SUM(stock_value) FILTER (WHERE is_active), 0) AS inventory_value,
         COUNT(*) FILTER (WHERE is_active AND stock_status = 'low_stock')    AS low_stock_count,
         COUNT(*) FILTER (WHERE is_active AND stock_status = 'out_of_stock') AS out_of_stock_count
    FROM public.v_product_stock
   GROUP BY business_id
)
SELECT
  b.id            AS business_id,
  b.owner_id,
  b.name          AS business_name,
  b.currency,
  b.timezone,
  COALESCE(bs.total_transactions, 0)  AS total_transactions,
  COALESCE(bs.total_revenue, 0)       AS total_revenue,
  COALESCE(bs.total_cost, 0)          AS total_cost,
  COALESCE(bs.gross_profit, 0)        AS gross_profit,
  COALESCE(bs.revenue_last_7d, 0)     AS revenue_last_7d,
  COALESCE(bs.revenue_last_30d, 0)    AS revenue_last_30d,
  COALESCE(bs.gross_profit_last_30d, 0) AS gross_profit_last_30d,
  COALESCE(bp.active_products, 0)     AS active_products,
  COALESCE(bp.total_products, 0)      AS total_products,
  COALESCE(bst.inventory_value, 0)    AS inventory_value,
  COALESCE(bst.low_stock_count, 0)    AS low_stock_count,
  COALESCE(bst.out_of_stock_count, 0) AS out_of_stock_count
FROM public.businesses b
LEFT JOIN business_sales   bs  ON bs.business_id  = b.id
LEFT JOIN business_products bp ON bp.business_id = b.id
LEFT JOIN business_stock   bst ON bst.business_id = b.id;

-- Restock suggestions  →  GET /api/ai/restock-recommendations
-- Target: 14 days of cover. The AI service may recompute with its own target
-- from avg_daily_quantity_last_30d — every input it needs is in this view.
CREATE OR REPLACE VIEW public.v_restock_recommendations
WITH (security_invoker = true) AS
WITH calc AS (
  SELECT
    sbp.*,
    CASE WHEN sbp.avg_daily_quantity_last_30d > 0
         THEN GREATEST(CEIL(sbp.avg_daily_quantity_last_30d * 14 - sbp.quantity_on_hand), 0)
         ELSE 0
    END AS recommended_order_quantity
  FROM public.v_sales_by_product sbp
)
SELECT
  c.business_id,
  c.owner_id,
  c.product_id,
  c.product_name,
  c.sku,
  c.category,
  c.unit,
  c.quantity_on_hand,
  c.reorder_level,
  c.avg_daily_quantity_last_30d,
  c.quantity_sold_last_30d,
  c.days_of_cover_last_30d,
  c.days_since_first_sale,
  c.last_sold_at,
  c.average_cost,
  c.selling_price,
  c.recommended_order_quantity,
  c.recommended_order_quantity * c.average_cost AS estimated_purchase_cost,
  c.recommended_order_quantity * c.selling_price AS potential_revenue,
  CASE
    WHEN c.quantity_on_hand = 0 THEN 'high'
    WHEN c.days_of_cover_last_30d <= 7 THEN 'high'
    WHEN c.days_of_cover_last_30d <= 14 THEN 'medium'
    ELSE 'low'
  END AS priority,
  CASE
    WHEN COALESCE(c.days_since_first_sale, 0) >= 30 AND c.quantity_sold_last_30d >= 10 THEN 'high'
    WHEN COALESCE(c.days_since_first_sale, 0) >= 7 THEN 'medium'
    ELSE 'low'
  END AS confidence_label
FROM calc c
WHERE c.is_active
  AND c.avg_daily_quantity_last_30d > 0
  AND (c.days_of_cover_last_30d IS NULL
       OR c.days_of_cover_last_30d < 14
       OR c.quantity_on_hand <= c.reorder_level);

-- Human-friendly ledger browser  →  GET /api/inventory (movement history)
CREATE OR REPLACE VIEW public.v_inventory_movements
WITH (security_invoker = true) AS
SELECT
  sm.id,
  sm.business_id,
  sm.owner_id,
  sm.product_id,
  p.name AS product_name,
  sm.movement_type,
  sm.quantity_change,
  sm.quantity_before,
  sm.quantity_after,
  sm.unit_cost,
  sm.reference_type,
  sm.reference_id,
  sm.note,
  sm.created_by,
  sm.created_at
FROM public.stock_movements sm
LEFT JOIN public.products p ON p.id = sm.product_id;

-- ============================================================================
-- TABLE / VIEW PERMISSIONS
-- ============================================================================
GRANT USAGE ON SCHEMA public TO authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.businesses, public.products, public.suppliers, public.expenses
  TO authenticated, service_role;

GRANT SELECT ON
  public.inventory, public.sales, public.sale_items,
  public.purchases, public.purchase_items,
  public.inventory_adjustments, public.stock_movements
  TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.inventory, public.sales, public.sale_items,
  public.purchases, public.purchase_items,
  public.inventory_adjustments, public.stock_movements
  TO service_role;

GRANT SELECT ON
  public.v_product_stock, public.v_stock_alerts, public.v_sales_by_product,
  public.v_top_products, public.v_daily_sales_trends, public.v_analytics_overview,
  public.v_restock_recommendations, public.v_inventory_movements
  TO authenticated, service_role;

-- NOTE: the ai_readonly role intentionally gets NOTHING above.
-- Run 02_ai_readonly_grants.sql afterwards for its SELECT-only access.

-- ============================================================================
-- END OF SCHEMA — quick verification queries for the SQL Editor:
--
--   SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1;
--   SELECT viewname FROM pg_views WHERE schemaname = 'public' ORDER BY 1;
--   SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--    WHERE n.nspname = 'public' AND proname IN ('record_sale','record_purchase','adjust_stock');
-- ============================================================================
