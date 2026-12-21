-- ============================================================================
-- SQUAD FAGGIN — 001_initial_schema.sql  →  CORRECTIONS MIGRATION
-- File: 002_corrections.sql   (run this ONE file next, after 001)
-- ============================================================================
-- HOW TO RUN: Supabase Dashboard → SQL Editor → paste ENTIRE file → Run.
-- Safe to re-run. Preserves every existing table/function signature;
-- CREATE OR REPLACE is used for the three stock/money RPCs only.
--
-- CORRECTIONS APPLIED (numbered as in the review request):
--  1  record_sale() no longer reads any client-supplied unit_cost.
--     Cost always comes from inventory.average_cost / products.cost_price.
--  2  Composite (business_id, owner_id) and (…_id, business_id) foreign keys
--     make cross-business references impossible at the DB level.
--  3  Sale/purchase validation hardened (object items, typed quantity/price,
--     > 0 quantities, non-negative prices, insufficient-stock check).
--  4  Idempotency: blank keys normalised to NULL, per-key advisory lock
--     serialises concurrent duplicates, UNIQUE constraints retained.
--  5  EVERY inventory quantity change writes a stock_movements row —
--     via the RPCs through a new AFTER trigger (single source of truth),
--     and even for direct inventory UPDATEs/INSERTs by trusted roles.
--  6  record_purchase() idempotent + locked; cannot double-add stock.
--  7  sales.gross_profit is now a GENERATED column (total_amount-total_cost);
--     sale cost snapshots come only from trusted DB cost records.
--  8  All multi-write operations remain single-transaction RPCs; the
--     rewritten bodies validate before writing and roll back fully on error.
--  9  RLS policies re-asserted; composite FKs enforce business/owner match.
-- 10  Extra tenant-first indexes for business/product/sales/inventory paths.
-- 11  Extra CHECK constraints (non-blank fields, ledger balance, ref pairing).
-- 12  v_sales_by_product "days since first sale" now uses each business's
--     own timezone instead of a hard-coded one.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 2. BUSINESS ISOLATION — composite keys/FKs (correction #2)
--    Parent-side UNIQUEs first (required for composite FK references)…
-- ----------------------------------------------------------------------------
ALTER TABLE public.businesses
  DROP CONSTRAINT IF EXISTS uq_businesses_id_owner CASCADE,
  ADD CONSTRAINT uq_businesses_id_owner UNIQUE (id, owner_id);
ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS uq_products_id_business CASCADE,
  ADD CONSTRAINT uq_products_id_business UNIQUE (id, business_id);
ALTER TABLE public.suppliers
  DROP CONSTRAINT IF EXISTS uq_suppliers_id_business CASCADE,
  ADD CONSTRAINT uq_suppliers_id_business UNIQUE (id, business_id);
ALTER TABLE public.sales
  DROP CONSTRAINT IF EXISTS uq_sales_id_business CASCADE,
  ADD CONSTRAINT uq_sales_id_business UNIQUE (id, business_id);
ALTER TABLE public.purchases
  DROP CONSTRAINT IF EXISTS uq_purchases_id_business CASCADE,
  ADD CONSTRAINT uq_purchases_id_business UNIQUE (id, business_id);
ALTER TABLE public.inventory
  DROP CONSTRAINT IF EXISTS uq_inventory_product_business CASCADE,
  ADD CONSTRAINT uq_inventory_product_business UNIQUE (product_id, business_id);

-- …then child-side composite FKs. A row can no longer point at a product,
-- sale, purchase or supplier that belongs to a different business, nor at a
-- business owned by a different user.
ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS fk_products_business_owner,
  ADD CONSTRAINT fk_products_business_owner
    FOREIGN KEY (business_id, owner_id) REFERENCES public.businesses(id, owner_id) ON DELETE CASCADE;
ALTER TABLE public.suppliers
  DROP CONSTRAINT IF EXISTS fk_suppliers_business_owner,
  ADD CONSTRAINT fk_suppliers_business_owner
    FOREIGN KEY (business_id, owner_id) REFERENCES public.businesses(id, owner_id) ON DELETE CASCADE;
ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS fk_expenses_business_owner,
  ADD CONSTRAINT fk_expenses_business_owner
    FOREIGN KEY (business_id, owner_id) REFERENCES public.businesses(id, owner_id) ON DELETE CASCADE;
ALTER TABLE public.inventory
  DROP CONSTRAINT IF EXISTS fk_inventory_business_owner,
  ADD CONSTRAINT fk_inventory_business_owner
    FOREIGN KEY (business_id, owner_id) REFERENCES public.businesses(id, owner_id) ON DELETE CASCADE,
  DROP CONSTRAINT IF EXISTS fk_inventory_product_business,
  ADD CONSTRAINT fk_inventory_product_business
    FOREIGN KEY (product_id, business_id) REFERENCES public.products(id, business_id) ON DELETE CASCADE;
ALTER TABLE public.sales
  DROP CONSTRAINT IF EXISTS fk_sales_business_owner,
  ADD CONSTRAINT fk_sales_business_owner
    FOREIGN KEY (business_id, owner_id) REFERENCES public.businesses(id, owner_id) ON DELETE CASCADE;
ALTER TABLE public.sale_items
  DROP CONSTRAINT IF EXISTS fk_sale_items_business_owner,
  ADD CONSTRAINT fk_sale_items_business_owner
    FOREIGN KEY (business_id, owner_id) REFERENCES public.businesses(id, owner_id) ON DELETE CASCADE,
  DROP CONSTRAINT IF EXISTS fk_sale_items_sale_business,
  ADD CONSTRAINT fk_sale_items_sale_business
    FOREIGN KEY (sale_id, business_id) REFERENCES public.sales(id, business_id) ON DELETE CASCADE,
  DROP CONSTRAINT IF EXISTS fk_sale_items_product_business,
  ADD CONSTRAINT fk_sale_items_product_business
    FOREIGN KEY (product_id, business_id) REFERENCES public.products(id, business_id);
ALTER TABLE public.purchases
  DROP CONSTRAINT IF EXISTS fk_purchases_business_owner,
  ADD CONSTRAINT fk_purchases_business_owner
    FOREIGN KEY (business_id, owner_id) REFERENCES public.businesses(id, owner_id) ON DELETE CASCADE,
  DROP CONSTRAINT IF EXISTS fk_purchases_supplier_business,
  ADD CONSTRAINT fk_purchases_supplier_business
    FOREIGN KEY (supplier_id, business_id) REFERENCES public.suppliers(id, business_id)
    ON DELETE SET NULL (supplier_id);
ALTER TABLE public.purchase_items
  DROP CONSTRAINT IF EXISTS fk_purchase_items_business_owner,
  ADD CONSTRAINT fk_purchase_items_business_owner
    FOREIGN KEY (business_id, owner_id) REFERENCES public.businesses(id, owner_id) ON DELETE CASCADE,
  DROP CONSTRAINT IF EXISTS fk_purchase_items_purchase_business,
  ADD CONSTRAINT fk_purchase_items_purchase_business
    FOREIGN KEY (purchase_id, business_id) REFERENCES public.purchases(id, business_id) ON DELETE CASCADE,
  DROP CONSTRAINT IF EXISTS fk_purchase_items_product_business,
  ADD CONSTRAINT fk_purchase_items_product_business
    FOREIGN KEY (product_id, business_id) REFERENCES public.products(id, business_id);
ALTER TABLE public.inventory_adjustments
  DROP CONSTRAINT IF EXISTS fk_adjustments_business_owner,
  ADD CONSTRAINT fk_adjustments_business_owner
    FOREIGN KEY (business_id, owner_id) REFERENCES public.businesses(id, owner_id) ON DELETE CASCADE,
  DROP CONSTRAINT IF EXISTS fk_adjustments_product_business,
  ADD CONSTRAINT fk_adjustments_product_business
    FOREIGN KEY (product_id, business_id) REFERENCES public.products(id, business_id);
ALTER TABLE public.stock_movements
  DROP CONSTRAINT IF EXISTS fk_movements_business_owner,
  ADD CONSTRAINT fk_movements_business_owner
    FOREIGN KEY (business_id, owner_id) REFERENCES public.businesses(id, owner_id) ON DELETE CASCADE,
  DROP CONSTRAINT IF EXISTS fk_movements_product_business,
  ADD CONSTRAINT fk_movements_product_business
    FOREIGN KEY (product_id, business_id) REFERENCES public.products(id, business_id);

-- ----------------------------------------------------------------------------
-- 11. INPUT VALIDATION — additional CHECK constraints
--     (existing NOT NULL / >= 0 / <> 0 checks from 001 are retained)
-- ----------------------------------------------------------------------------
ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS chk_products_unit_nonblank,
  ADD CONSTRAINT chk_products_unit_nonblank CHECK (btrim(unit) <> ''),
  DROP CONSTRAINT IF EXISTS chk_products_sku_nonblank,
  ADD CONSTRAINT chk_products_sku_nonblank CHECK (sku IS NULL OR btrim(sku) <> ''),
  DROP CONSTRAINT IF EXISTS chk_products_barcode_nonblank,
  ADD CONSTRAINT chk_products_barcode_nonblank CHECK (barcode IS NULL OR btrim(barcode) <> '');
ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS chk_expenses_category_nonblank,
  ADD CONSTRAINT chk_expenses_category_nonblank CHECK (btrim(category) <> '');
-- Ledger balance: after must always equal before + change (corrections #5/#11)
ALTER TABLE public.inventory_adjustments
  DROP CONSTRAINT IF EXISTS chk_adjustments_balance,
  ADD CONSTRAINT chk_adjustments_balance
    CHECK (quantity_after = quantity_before + quantity_change);
ALTER TABLE public.stock_movements
  DROP CONSTRAINT IF EXISTS chk_movements_balance,
  ADD CONSTRAINT chk_movements_balance
    CHECK (quantity_after = quantity_before + quantity_change),
  DROP CONSTRAINT IF EXISTS chk_movements_reference_pair,
  ADD CONSTRAINT chk_movements_reference_pair
    CHECK ((reference_type IS NULL) = (reference_id IS NULL));
-- Blank idempotency keys are meaningless and would collide — forbid storage
ALTER TABLE public.sales
  DROP CONSTRAINT IF EXISTS chk_sales_idempotency_nonblank,
  ADD CONSTRAINT chk_sales_idempotency_nonblank
    CHECK (idempotency_key IS NULL OR btrim(idempotency_key) <> '');
ALTER TABLE public.purchases
  DROP CONSTRAINT IF EXISTS chk_purchases_idempotency_nonblank,
  ADD CONSTRAINT chk_purchases_idempotency_nonblank
    CHECK (idempotency_key IS NULL OR btrim(idempotency_key) <> '');

-- ----------------------------------------------------------------------------
-- 7. PROFIT CONSISTENCY — gross_profit becomes a GENERATED column.
--    It can now never disagree with total_amount - total_cost, no matter
--    who writes the sales row. (Views already computed it this way.)
-- ----------------------------------------------------------------------------
ALTER TABLE public.sales DROP COLUMN IF EXISTS gross_profit;
ALTER TABLE public.sales
  ADD COLUMN gross_profit numeric(14,2) NOT NULL
  GENERATED ALWAYS AS (total_amount - total_cost) STORED;

-- ----------------------------------------------------------------------------
-- 9. RLS — re-asserted verbatim (own-rows for authenticated; stock/money
--    tables read-only for authenticated, written only via the RPCs below)
-- ----------------------------------------------------------------------------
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

DROP POLICY IF EXISTS businesses_own_rows ON public.businesses;
CREATE POLICY businesses_own_rows ON public.businesses
  FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS products_own_rows ON public.products;
CREATE POLICY products_own_rows ON public.products
  FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS suppliers_own_rows ON public.suppliers;
CREATE POLICY suppliers_own_rows ON public.suppliers
  FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS expenses_own_rows ON public.expenses;
CREATE POLICY expenses_own_rows ON public.expenses
  FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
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

-- ----------------------------------------------------------------------------
-- 10. INDEXES — tenant-first composites for the hot paths
--     (owner_id-first for RLS-filtered reads; (…_id, business_id) pairs for
--      the new composite FKs; business+product+date for movement history)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_products_owner_business
  ON public.products (owner_id, business_id);
CREATE INDEX IF NOT EXISTS idx_inventory_owner_business
  ON public.inventory (owner_id, business_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_owner_business
  ON public.suppliers (owner_id, business_id);
CREATE INDEX IF NOT EXISTS idx_sales_owner_business_sold
  ON public.sales (owner_id, business_id, sold_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchases_owner_business_purchased
  ON public.purchases (owner_id, business_id, purchased_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchases_supplier_business
  ON public.purchases (supplier_id, business_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale_business
  ON public.sale_items (sale_id, business_id);
CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase_business
  ON public.purchase_items (purchase_id, business_id);
CREATE INDEX IF NOT EXISTS idx_movements_business_product_created
  ON public.stock_movements (business_id, product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_adjustments_business_product_created
  ON public.inventory_adjustments (business_id, product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_owner_business_at
  ON public.expenses (owner_id, business_id, incurred_at DESC);

-- ----------------------------------------------------------------------------
-- 5. STOCK INTEGRITY — movement trigger (new; no existing feature removed).
--    The three RPCs below set transaction-local context (app.movement_*)
--    before updating inventory, and this trigger writes the ledger row.
--    RPCs no longer insert movement rows themselves → exactly one row per
--    quantity change, and even a direct trusted-role UPDATE/INSERT of
--    quantity_on_hand is ledgered automatically ('adjustment' / 'initial_stock').
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_inventory_movement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type     text := NULLIF(current_setting('app.movement_type', true), '');
  v_ref_type text := NULLIF(current_setting('app.movement_reference_type', true), '');
  v_ref_id   text := NULLIF(current_setting('app.movement_reference_id', true), '');
  v_unit     text := NULLIF(current_setting('app.movement_unit_cost', true), '');
  v_note     text := NULLIF(current_setting('app.movement_note', true), '');
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.quantity_on_hand = 0 THEN
      RETURN NEW;  -- catalogue creation at zero stock needs no ledger row
    END IF;
    INSERT INTO public.stock_movements
      (business_id, owner_id, product_id, movement_type, quantity_change,
       quantity_before, quantity_after, unit_cost, reference_type, reference_id, note, created_by)
    VALUES
      (NEW.business_id, NEW.owner_id, NEW.product_id, COALESCE(v_type, 'initial_stock'),
       NEW.quantity_on_hand, 0, NEW.quantity_on_hand,
       CASE WHEN v_unit IS NULL THEN NULL ELSE v_unit::numeric END,
       v_ref_type, CASE WHEN v_ref_id IS NULL THEN NULL ELSE v_ref_id::uuid END,
       v_note, NEW.owner_id);
    RETURN NEW;
  END IF;

  -- UPDATE: average_cost/reserved-only changes are not stock movements.
  IF NEW.quantity_on_hand IS NOT DISTINCT FROM OLD.quantity_on_hand THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.stock_movements
    (business_id, owner_id, product_id, movement_type, quantity_change,
     quantity_before, quantity_after, unit_cost, reference_type, reference_id, note, created_by)
  VALUES
    (NEW.business_id, NEW.owner_id, NEW.product_id, COALESCE(v_type, 'adjustment'),
     NEW.quantity_on_hand - OLD.quantity_on_hand,
     OLD.quantity_on_hand, NEW.quantity_on_hand,
     CASE WHEN v_unit IS NULL THEN NULL ELSE v_unit::numeric END,
     v_ref_type, CASE WHEN v_ref_id IS NULL THEN NULL ELSE v_ref_id::uuid END,
     v_note, NEW.owner_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_inventory_log_movement ON public.inventory;
CREATE TRIGGER trg_inventory_log_movement
  AFTER INSERT OR UPDATE OF quantity_on_hand ON public.inventory
  FOR EACH ROW EXECUTE FUNCTION public.log_inventory_movement();

REVOKE ALL ON FUNCTION public.log_inventory_movement() FROM PUBLIC;

-- ----------------------------------------------------------------------------
-- 1/3/4/6/7/8. REWRITTEN RPCs — same names & signatures (no duplicates).
--   Changes vs 001: trusted sale cost only (#1), hardened validation (#3),
--   advisory-locked idempotency with blank-key normalisation (#4/#6),
--   gross_profit never written by hand (#7), ledger via trigger (#5).
-- ----------------------------------------------------------------------------

-- === record_sale() ==========================================================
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
  v_idem        text := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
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
  -- Idempotency (#4): serialise concurrent duplicates on this key, then
  -- replay-check inside the lock. UNIQUE constraint remains the backstop.
  IF v_idem IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext(p_business_id::text || ':' || v_idem));
    SELECT id, total_amount, total_cost INTO v_sale_id, v_exist_total, v_exist_cost
      FROM public.sales
     WHERE business_id = p_business_id AND idempotency_key = v_idem;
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
  IF auth.uid() IS NOT NULL AND v_owner_id <> auth.uid() THEN
    RAISE EXCEPTION 'FORBIDDEN: business does not belong to caller' USING ERRCODE = '42501';
  END IF;

  BEGIN
    INSERT INTO public.sales
      (business_id, owner_id, idempotency_key, customer_name, payment_method,
       payment_status, total_amount, total_cost, note, sold_at)
    VALUES
      (p_business_id, v_owner_id, v_idem, p_customer_name, p_payment_method,
       p_payment_status, 0, 0, p_note, COALESCE(p_sold_at, now()))
    RETURNING id INTO v_sale_id;
  EXCEPTION WHEN unique_violation THEN
    IF v_idem IS NOT NULL THEN
      SELECT id, total_amount, total_cost INTO v_sale_id, v_exist_total, v_exist_cost
        FROM public.sales
       WHERE business_id = p_business_id AND idempotency_key = v_idem;
      IF FOUND THEN
        RETURN jsonb_build_object(
          'sale_id', v_sale_id, 'total_amount', v_exist_total, 'total_cost', v_exist_cost,
          'gross_profit', v_exist_total - v_exist_cost, 'idempotent_replay', true);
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

    -- Validation (#3): object items, required typed quantity, valid price.
    IF jsonb_typeof(v_item) <> 'object' THEN
      RAISE EXCEPTION 'INVALID_SALE_ITEM: each item must be an object';
    END IF;
    IF v_item->>'product_id' IS NULL THEN
      RAISE EXCEPTION 'PRODUCT_ID_REQUIRED: every sale item needs a product_id';
    END IF;
    v_product_id := (v_item->>'product_id')::uuid;

    IF NOT (v_item ? 'quantity') OR jsonb_typeof(v_item->'quantity') = 'null'
       OR jsonb_typeof(v_item->'quantity') NOT IN ('number','string') THEN
      RAISE EXCEPTION 'INVALID_QUANTITY: quantity is required for product %', v_product_id;
    END IF;
    v_qty := (v_item->>'quantity')::numeric;
    IF v_qty IS NULL OR v_qty <= 0 THEN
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

    -- Price (#3): optional selling-price override (e.g. discount), else
    -- the product's current selling price. Negative/non-numeric rejected.
    IF (v_item->'unit_price') IS NOT NULL THEN
      IF jsonb_typeof(v_item->'unit_price') = 'null'
         OR jsonb_typeof(v_item->'unit_price') NOT IN ('number','string') THEN
        RAISE EXCEPTION 'INVALID_PRICE: unit_price must be a number for product %', v_product_id;
      END IF;
      v_unit_price := (v_item->>'unit_price')::numeric;
      IF v_unit_price IS NULL OR v_unit_price < 0 THEN
        RAISE EXCEPTION 'INVALID_PRICE: unit_price cannot be negative for product %', v_product_id;
      END IF;
    ELSE
      v_unit_price := v_product.selling_price;
    END IF;

    -- Cost (#1/#7): ANY client-supplied "unit_cost" in the payload is
    -- deliberately IGNORED. Cost comes only from trusted DB records:
    -- inventory weighted-average cost, falling back to product cost_price.
    v_unit_cost := COALESCE(NULLIF(v_product.average_cost, 0), v_product.cost_price);

    v_qty_after := v_qty_before - v_qty;

    -- Ledger context for the movement trigger (#5), then deduct stock.
    PERFORM set_config('app.movement_type', 'sale', true);
    PERFORM set_config('app.movement_reference_type', 'sale', true);
    PERFORM set_config('app.movement_reference_id', v_sale_id::text, true);
    PERFORM set_config('app.movement_unit_cost', v_unit_cost::text, true);
    PERFORM set_config('app.movement_note', COALESCE(p_note, ''), true);
    UPDATE public.inventory
       SET quantity_on_hand = v_qty_after
     WHERE id = v_product.inventory_id;

    INSERT INTO public.sale_items
      (business_id, owner_id, sale_id, product_id, product_name, unit_price, unit_cost, quantity)
    VALUES
      (p_business_id, v_owner_id, v_sale_id, v_product_id, v_product.name, v_unit_price, v_unit_cost, v_qty);

    v_total := v_total + (v_qty * v_unit_price);
    v_cost  := v_cost  + (v_qty * v_unit_cost);
  END LOOP;

  -- Clear ledger context so later statements in this transaction are clean.
  PERFORM set_config('app.movement_type', '', true);
  PERFORM set_config('app.movement_reference_type', '', true);
  PERFORM set_config('app.movement_reference_id', '', true);
  PERFORM set_config('app.movement_unit_cost', '', true);
  PERFORM set_config('app.movement_note', '', true);

  -- gross_profit is GENERATED (total_amount - total_cost) — never set by hand.
  UPDATE public.sales
     SET total_amount = v_total, total_cost = v_cost
   WHERE id = v_sale_id;

  RETURN jsonb_build_object(
    'sale_id', v_sale_id, 'total_amount', v_total, 'total_cost', v_cost,
    'gross_profit', v_total - v_cost, 'idempotent_replay', false);
END;
$$;
COMMENT ON FUNCTION public.record_sale(uuid, jsonb, text, text, text, text, text, timestamptz)
  IS 'Atomic sale: trusted DB cost only (client unit_cost ignored), stock lock, idempotent, ledger via trigger.';

-- === record_purchase() ======================================================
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
  v_idem        text := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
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
  -- Idempotency (#4/#6): lock per key, then replay-check; stock can only
  -- be added once per (business_id, idempotency_key).
  IF v_idem IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext(p_business_id::text || ':' || v_idem));
    SELECT id, total_amount INTO v_purchase_id, v_exist_total
      FROM public.purchases
     WHERE business_id = p_business_id AND idempotency_key = v_idem;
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
      (p_business_id, v_owner_id, p_supplier_id, v_supplier, v_idem,
       p_payment_method, p_payment_status, 0, p_note, COALESCE(p_purchased_at, now()))
    RETURNING id INTO v_purchase_id;
  EXCEPTION WHEN unique_violation THEN
    IF v_idem IS NOT NULL THEN
      SELECT id, total_amount INTO v_purchase_id, v_exist_total
        FROM public.purchases
       WHERE business_id = p_business_id AND idempotency_key = v_idem;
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

    IF jsonb_typeof(v_item) <> 'object' THEN
      RAISE EXCEPTION 'INVALID_PURCHASE_ITEM: each item must be an object';
    END IF;
    IF v_item->>'product_id' IS NULL THEN
      RAISE EXCEPTION 'PRODUCT_ID_REQUIRED: every purchase item needs a product_id';
    END IF;
    v_product_id := (v_item->>'product_id')::uuid;

    IF NOT (v_item ? 'quantity') OR jsonb_typeof(v_item->'quantity') = 'null'
       OR jsonb_typeof(v_item->'quantity') NOT IN ('number','string') THEN
      RAISE EXCEPTION 'INVALID_QUANTITY: quantity is required for product %', v_product_id;
    END IF;
    v_qty := (v_item->>'quantity')::numeric;
    IF v_qty IS NULL OR v_qty <= 0 THEN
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

    -- Purchase unit_cost is the real supplier cost — client-supplied and
    -- validated here (unlike sale cost, which is trusted-DB-only, #1).
    IF (v_item->'unit_cost') IS NOT NULL THEN
      IF jsonb_typeof(v_item->'unit_cost') = 'null'
         OR jsonb_typeof(v_item->'unit_cost') NOT IN ('number','string') THEN
        RAISE EXCEPTION 'INVALID_PRICE: unit_cost must be a number for product %', v_product_id;
      END IF;
      v_unit_cost := (v_item->>'unit_cost')::numeric;
      IF v_unit_cost IS NULL OR v_unit_cost < 0 THEN
        RAISE EXCEPTION 'INVALID_PRICE: unit_cost cannot be negative for product %', v_product_id;
      END IF;
    ELSE
      v_unit_cost := v_product.cost_price;
    END IF;

    v_qty_before  := v_product.quantity_on_hand;
    v_qty_after   := v_qty_before + v_qty;
    v_before_cost := COALESCE(NULLIF(v_product.average_cost, 0), v_product.cost_price);
    v_new_avg := ROUND(
      ((v_qty_before * v_before_cost) + (v_qty * v_unit_cost)) / NULLIF(v_qty_after, 0), 2);

    PERFORM set_config('app.movement_type', 'purchase', true);
    PERFORM set_config('app.movement_reference_type', 'purchase', true);
    PERFORM set_config('app.movement_reference_id', v_purchase_id::text, true);
    PERFORM set_config('app.movement_unit_cost', v_unit_cost::text, true);
    PERFORM set_config('app.movement_note', COALESCE(p_note, ''), true);
    UPDATE public.inventory
       SET quantity_on_hand = v_qty_after, average_cost = v_new_avg
     WHERE id = v_product.inventory_id;

    UPDATE public.products SET cost_price = v_new_avg WHERE id = v_product_id;

    INSERT INTO public.purchase_items
      (business_id, owner_id, purchase_id, product_id, product_name, unit_cost, quantity)
    VALUES
      (p_business_id, v_owner_id, v_purchase_id, v_product_id, v_product.name, v_unit_cost, v_qty);

    v_total := v_total + (v_qty * v_unit_cost);
  END LOOP;

  PERFORM set_config('app.movement_type', '', true);
  PERFORM set_config('app.movement_reference_type', '', true);
  PERFORM set_config('app.movement_reference_id', '', true);
  PERFORM set_config('app.movement_unit_cost', '', true);
  PERFORM set_config('app.movement_note', '', true);

  UPDATE public.purchases SET total_amount = v_total WHERE id = v_purchase_id;

  RETURN jsonb_build_object(
    'purchase_id', v_purchase_id, 'total_amount', v_total, 'idempotent_replay', false);
END;
$$;
COMMENT ON FUNCTION public.record_purchase(uuid, jsonb, uuid, text, text, text, text, text, timestamptz)
  IS 'Atomic restock: weighted-average cost, idempotent under concurrency, ledger via trigger.';

-- === adjust_stock() =========================================================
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

  v_movement := CASE p_adjustment_type
                  WHEN 'stocktake'  THEN 'stocktake'
                  WHEN 'correction' THEN 'correction'
                  ELSE 'adjustment'
                END;

  PERFORM set_config('app.movement_type', v_movement, true);
  PERFORM set_config('app.movement_reference_type', 'adjustment', true);
  PERFORM set_config('app.movement_reference_id', v_adj_id::text, true);
  PERFORM set_config('app.movement_unit_cost', '', true);
  PERFORM set_config('app.movement_note', p_reason, true);
  UPDATE public.inventory
     SET quantity_on_hand = v_after,
         last_counted_at = CASE WHEN p_new_quantity IS NOT NULL THEN now() ELSE last_counted_at END
   WHERE id = v_product.inventory_id;
  PERFORM set_config('app.movement_type', '', true);
  PERFORM set_config('app.movement_reference_type', '', true);
  PERFORM set_config('app.movement_reference_id', '', true);
  PERFORM set_config('app.movement_note', '', true);

  RETURN jsonb_build_object(
    'adjustment_id', v_adj_id, 'product_id', p_product_id,
    'quantity_before', v_before, 'quantity_after', v_after, 'quantity_change', v_delta);
END;
$$;
COMMENT ON FUNCTION public.adjust_stock(uuid, uuid, numeric, numeric, text, text, text)
  IS 'Manual stock correction/stocktake. Exactly one of p_quantity_change / p_new_quantity, plus a mandatory reason. Ledger via trigger.';

-- RPC permissions re-asserted (trigger helper stays owner-only)
REVOKE ALL ON FUNCTION public.record_sale(uuid, jsonb, text, text, text, text, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_purchase(uuid, jsonb, uuid, text, text, text, text, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.adjust_stock(uuid, uuid, numeric, numeric, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_sale(uuid, jsonb, text, text, text, text, text, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_purchase(uuid, jsonb, uuid, text, text, text, text, text, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.adjust_stock(uuid, uuid, numeric, numeric, text, text, text) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 12. ANALYTICS ACCURACY — v_sales_by_product must bucket "days since first
--     sale" in EACH BUSINESS's timezone (was hard-coded Africa/Lagos).
--     Output columns are unchanged, so dependent views are unaffected.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_sales_by_product
WITH (security_invoker = true) AS
WITH sale_agg AS (
  SELECT
    si.business_id,
    s.owner_id,
    si.product_id,
    b.timezone AS business_timezone,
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
  JOIN public.businesses b ON b.id = si.business_id
  GROUP BY si.business_id, s.owner_id, si.product_id, b.timezone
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
       ELSE GREATEST((CURRENT_DATE - (sa.first_sold_at AT TIME ZONE sa.business_timezone)::date), 0)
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

-- ----------------------------------------------------------------------------
-- Table/view permissions re-asserted (additive; ai_readonly grants from
-- 02_ai_readonly_grants.sql, if already applied, are untouched)
-- ----------------------------------------------------------------------------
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

-- ============================================================================
-- END — verification queries (optional; run manually after applying):
--
--   -- 2: cross-business insert must FAIL with a composite FK violation:
--   INSERT INTO sale_items (business_id, owner_id, sale_id, product_id, product_name, unit_price, unit_cost, quantity)
--   VALUES ('<bizA>', '<ownerA>', '<sale-in-A>', '<product-in-B>', 'x', 1, 1, 1);
--
--   -- 5: stock equals ledger for every product (expect 0 rows):
--   SELECT i.product_id FROM inventory i
--   LEFT JOIN stock_movements m ON m.product_id = i.product_id
--   GROUP BY i.product_id, i.quantity_on_hand
--   HAVING i.quantity_on_hand <> COALESCE(SUM(m.quantity_change),0);
--
--   -- 7: header profit is generated (expect t for every sale):
--   SELECT bool_and(gross_profit = total_amount - total_cost) FROM sales;
-- ============================================================================
