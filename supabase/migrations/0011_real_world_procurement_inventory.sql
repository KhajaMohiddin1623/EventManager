-- MOIN EVENTS — Migration 0011
-- Real-World Indian Catering & Wholesale Inventory Procurement Schema
-- Idempotent: safe to run multiple times without duplicating rows or overwriting live stock.

-- ---------------------------------------------------------------------------
-- 1. Suppliers Directory (Wholesale Markets & Local Indian Suppliers)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  contact_person text,
  phone text NOT NULL,
  email text,
  category_specialty text,
  market_area text,
  address text,
  payment_terms text DEFAULT 'Credit 7 Days',
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_suppliers_updated_at ON suppliers;
CREATE TRIGGER trg_suppliers_updated_at
  BEFORE UPDATE ON suppliers
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Extend inventory_items with Real-World Purchasing Configuration
-- ---------------------------------------------------------------------------
ALTER TABLE inventory_items
  ADD COLUMN IF NOT EXISTS purchase_method text NOT NULL DEFAULT 'fixed_pack',
  ADD COLUMN IF NOT EXISTS purchase_unit_label text NOT NULL DEFAULT 'kg',
  ADD COLUMN IF NOT EXISTS pack_size numeric(12,3) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS pack_size_unit text NOT NULL DEFAULT 'kg',
  ADD COLUMN IF NOT EXISTS min_order_qty numeric(12,3) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS order_increment numeric(12,3) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS default_supplier_id uuid REFERENCES suppliers(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_inventory_items_purchase_method'
  ) THEN
    ALTER TABLE inventory_items
      ADD CONSTRAINT chk_inventory_items_purchase_method
      CHECK (purchase_method IN ('fixed_pack', 'bulk_weight', 'individual_pieces', 'bulk_volume'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_inventory_items_pack_size_positive'
  ) THEN
    ALTER TABLE inventory_items
      ADD CONSTRAINT chk_inventory_items_pack_size_positive
      CHECK (pack_size > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_inventory_items_min_order_positive'
  ) THEN
    ALTER TABLE inventory_items
      ADD CONSTRAINT chk_inventory_items_min_order_positive
      CHECK (min_order_qty > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_inventory_items_order_increment_positive'
  ) THEN
    ALTER TABLE inventory_items
      ADD CONSTRAINT chk_inventory_items_order_increment_positive
      CHECK (order_increment > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_inventory_items_pack_size_unit'
  ) THEN
    ALTER TABLE inventory_items
      ADD CONSTRAINT chk_inventory_items_pack_size_unit
      CHECK (pack_size_unit IN ('kg', 'g', 'l', 'ml', 'pcs', 'pkt', 'box', 'tin', 'set'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_inventory_items_supplier ON inventory_items (default_supplier_id);

-- ---------------------------------------------------------------------------
-- 3. Supplier-Specific Available Package Sizes
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory_pack_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  supplier_id uuid REFERENCES suppliers(id) ON DELETE SET NULL,
  pack_label text NOT NULL,
  purchase_unit_label text NOT NULL,
  pack_size numeric(12,3) NOT NULL CHECK (pack_size > 0),
  pack_size_unit text NOT NULL CHECK (pack_size_unit IN ('kg', 'g', 'l', 'ml', 'pcs', 'pkt', 'box', 'tin', 'set')),
  min_order_qty numeric(12,3) NOT NULL DEFAULT 1 CHECK (min_order_qty > 0),
  order_increment numeric(12,3) NOT NULL DEFAULT 1 CHECK (order_increment > 0),
  price_per_pack numeric(12,2) NOT NULL DEFAULT 0 CHECK (price_per_pack >= 0),
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pack_options_item ON inventory_pack_options (inventory_item_id);
CREATE INDEX IF NOT EXISTS idx_pack_options_supplier ON inventory_pack_options (supplier_id);

DROP TRIGGER IF EXISTS trg_inventory_pack_options_updated_at ON inventory_pack_options;
CREATE TRIGGER trg_inventory_pack_options_updated_at
  BEFORE UPDATE ON inventory_pack_options
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Purchase Orders & Actual Delivery Receiving
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number text NOT NULL UNIQUE,
  supplier_id uuid REFERENCES suppliers(id) ON DELETE SET NULL,
  supplier_name text,
  event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'ordered', 'partially_received', 'received', 'cancelled')
  ),
  order_date date NOT NULL DEFAULT CURRENT_DATE,
  expected_delivery_date date,
  bill_reference text,
  total_estimated_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (total_estimated_cost >= 0),
  total_actual_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (total_actual_cost >= 0),
  notes text,
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_purchase_orders_supplier ON purchase_orders (supplier_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_event ON purchase_orders (event_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON purchase_orders (status);

DROP TRIGGER IF EXISTS trg_purchase_orders_updated_at ON purchase_orders;
CREATE TRIGGER trg_purchase_orders_updated_at
  BEFORE UPDATE ON purchase_orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id uuid NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  inventory_item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  required_qty numeric(12,3) NOT NULL DEFAULT 0 CHECK (required_qty >= 0),
  available_stock_snapshot numeric(12,3) NOT NULL DEFAULT 0 CHECK (available_stock_snapshot >= 0),
  net_shortage_qty numeric(12,3) NOT NULL DEFAULT 0 CHECK (net_shortage_qty >= 0),
  purchase_method text NOT NULL DEFAULT 'fixed_pack' CHECK (
    purchase_method IN ('fixed_pack', 'bulk_weight', 'individual_pieces', 'bulk_volume')
  ),
  pack_label text NOT NULL,
  purchase_unit_label text NOT NULL,
  pack_size numeric(12,3) NOT NULL CHECK (pack_size > 0),
  pack_size_unit text NOT NULL CHECK (pack_size_unit IN ('kg', 'g', 'l', 'ml', 'pcs', 'pkt', 'box', 'tin', 'set')),
  ordered_pack_qty numeric(12,3) NOT NULL CHECK (ordered_pack_qty > 0),
  ordered_stock_qty numeric(12,3) NOT NULL CHECK (ordered_stock_qty > 0),
  actual_received_pack_qty numeric(12,3),
  actual_received_stock_qty numeric(12,3),
  stock_unit text NOT NULL CHECK (stock_unit IN ('kg', 'g', 'l', 'ml', 'pcs', 'pkt', 'box', 'tin', 'set')),
  unit_price_per_pack numeric(12,2) NOT NULL DEFAULT 0 CHECK (unit_price_per_pack >= 0),
  estimated_line_total numeric(12,2) NOT NULL DEFAULT 0 CHECK (estimated_line_total >= 0),
  actual_line_total numeric(12,2),
  variance_reason text,
  received_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_po_items_po ON purchase_order_items (purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_po_items_item ON purchase_order_items (inventory_item_id);

DROP TRIGGER IF EXISTS trg_purchase_order_items_updated_at ON purchase_order_items;
CREATE TRIGGER trg_purchase_order_items_updated_at
  BEFORE UPDATE ON purchase_order_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Extend stock_movements & event_ingredient_plans
-- ---------------------------------------------------------------------------
ALTER TABLE stock_movements
  ADD COLUMN IF NOT EXISTS purchase_order_id uuid REFERENCES purchase_orders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS supplier_id uuid REFERENCES suppliers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS pack_qty numeric(12,3),
  ADD COLUMN IF NOT EXISTS pack_label text,
  ADD COLUMN IF NOT EXISTS ordered_qty numeric(12,3);

ALTER TABLE event_ingredient_plans
  ADD COLUMN IF NOT EXISTS planned_pack_qty numeric(12,3),
  ADD COLUMN IF NOT EXISTS planned_pack_label text,
  ADD COLUMN IF NOT EXISTS selected_pack_option_id uuid REFERENCES inventory_pack_options(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS actual_received_qty numeric(12,3);

-- ---------------------------------------------------------------------------
-- 6. Upgrade record_stock_movement RPC (Backwards-Compatible)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION record_stock_movement(
  p_item_id uuid,
  p_movement_type text,
  p_quantity numeric,
  p_reason text,
  p_event_id uuid DEFAULT NULL,
  p_unit_cost numeric DEFAULT NULL,
  p_movement_date date DEFAULT CURRENT_DATE,
  p_allow_negative_override boolean DEFAULT false,
  p_purchase_order_id uuid DEFAULT NULL,
  p_supplier_id uuid DEFAULT NULL,
  p_pack_qty numeric DEFAULT NULL,
  p_pack_label text DEFAULT NULL,
  p_ordered_qty numeric DEFAULT NULL,
  p_adjustment_direction text DEFAULT 'in'
)
RETURNS stock_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item inventory_items;
  v_delta_stock numeric := 0;
  v_delta_reserved numeric := 0;
  v_new_stock numeric;
  v_new_reserved numeric;
  v_row stock_movements;
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive.';
  END IF;

  IF p_movement_type IN ('adjustment', 'wastage', 'damaged') AND NOT has_permission('can_adjust_stock') THEN
    RAISE EXCEPTION 'Permission can_adjust_stock is required for %.', p_movement_type;
  ELSIF NOT has_permission('can_manage_inventory') THEN
    RAISE EXCEPTION 'Permission can_manage_inventory is required.';
  END IF;

  SELECT * INTO v_item FROM inventory_items WHERE id = p_item_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory item not found.';
  END IF;

  IF p_movement_type IN ('opening', 'purchase', 'received', 'return') THEN
    v_delta_stock := p_quantity;
  ELSIF p_movement_type IN ('issue', 'consumption', 'wastage', 'damaged') THEN
    v_delta_stock := -p_quantity;
  ELSIF p_movement_type = 'reservation' THEN
    IF (v_item.current_stock - v_item.reserved_stock) < p_quantity THEN
      RAISE EXCEPTION 'Insufficient unreserved stock to reserve %. Available unreserved: % %.',
        p_quantity, GREATEST(v_item.current_stock - v_item.reserved_stock, 0), v_item.default_unit;
    END IF;
    v_delta_reserved := p_quantity;
  ELSIF p_movement_type = 'release_reservation' THEN
    v_delta_reserved := -LEAST(p_quantity, v_item.reserved_stock);
  ELSIF p_movement_type = 'adjustment' THEN
    IF lower(COALESCE(p_adjustment_direction, 'in')) = 'out' THEN
      v_delta_stock := -p_quantity;
    ELSE
      v_delta_stock := p_quantity;
    END IF;
  END IF;

  v_new_stock := v_item.current_stock + v_delta_stock;
  v_new_reserved := GREATEST(v_item.reserved_stock + v_delta_reserved, 0);

  IF v_new_stock < 0 AND NOT (p_allow_negative_override AND has_permission('can_adjust_stock')) THEN
    RAISE EXCEPTION 'Insufficient stock (% %). Authorize a stock adjustment to allow negative stock.',
      v_item.current_stock, v_item.default_unit;
  END IF;

  UPDATE inventory_items
  SET current_stock = v_new_stock,
      reserved_stock = v_new_reserved,
      unit_cost = COALESCE(p_unit_cost, unit_cost)
  WHERE id = p_item_id;

  INSERT INTO stock_movements (
    item_id, event_id, purchase_order_id, supplier_id, movement_type,
    quantity, unit, pack_qty, pack_label, ordered_qty, unit_cost,
    movement_date, reason, allow_negative_override, created_by
  ) VALUES (
    p_item_id, p_event_id, p_purchase_order_id, p_supplier_id, p_movement_type,
    p_quantity, v_item.default_unit, p_pack_qty, p_pack_label, p_ordered_qty,
    COALESCE(p_unit_cost, v_item.unit_cost),
    COALESCE(p_movement_date, CURRENT_DATE), trim(p_reason),
    p_allow_negative_override, auth.uid()
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- ---------------------------------------------------------------------------
-- 7. Atomic RPC: Receive a Purchase Order Line at Actual Delivered Quantity
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION receive_purchase_order_item(
  p_po_item_id uuid,
  p_actual_received_stock_qty numeric,
  p_actual_received_pack_qty numeric DEFAULT NULL,
  p_actual_line_total numeric DEFAULT NULL,
  p_bill_reference text DEFAULT NULL,
  p_variance_reason text DEFAULT NULL,
  p_received_date date DEFAULT CURRENT_DATE
)
RETURNS purchase_order_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_po_item purchase_order_items;
  v_po purchase_orders;
  v_unit_cost numeric;
  v_total_lines integer;
  v_received_lines integer;
  v_new_status text;
  v_total_actual numeric;
  v_updated purchase_order_items;
BEGIN
  IF NOT has_permission('can_manage_inventory') THEN
    RAISE EXCEPTION 'Permission can_manage_inventory is required to receive deliveries.';
  END IF;

  IF p_actual_received_stock_qty IS NULL OR p_actual_received_stock_qty <= 0 THEN
    RAISE EXCEPTION 'Actual received quantity must be positive.';
  END IF;

  SELECT * INTO v_po_item FROM purchase_order_items WHERE id = p_po_item_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Purchase order item not found.';
  END IF;

  SELECT * INTO v_po FROM purchase_orders WHERE id = v_po_item.purchase_order_id FOR UPDATE;
  IF v_po.status = 'cancelled' THEN
    RAISE EXCEPTION 'Cannot receive items on a cancelled purchase order.';
  END IF;

  v_unit_cost := CASE
    WHEN COALESCE(p_actual_line_total, 0) > 0 THEN round(p_actual_line_total / p_actual_received_stock_qty, 2)
    WHEN v_po_item.ordered_stock_qty > 0 AND v_po_item.estimated_line_total > 0
      THEN round(v_po_item.estimated_line_total / v_po_item.ordered_stock_qty, 2)
    ELSE NULL
  END;

  UPDATE purchase_order_items
  SET actual_received_stock_qty = p_actual_received_stock_qty,
      actual_received_pack_qty = p_actual_received_pack_qty,
      actual_line_total = COALESCE(p_actual_line_total, round(COALESCE(v_unit_cost, 0) * p_actual_received_stock_qty, 2)),
      variance_reason = NULLIF(trim(COALESCE(p_variance_reason, '')), ''),
      received_at = now()
  WHERE id = p_po_item_id
  RETURNING * INTO v_updated;

  PERFORM record_stock_movement(
    v_po_item.inventory_item_id,
    'received',
    p_actual_received_stock_qty,
    'PO ' || v_po.po_number || ' delivery' ||
      CASE WHEN NULLIF(trim(COALESCE(p_bill_reference, '')), '') IS NOT NULL
        THEN ' (Bill: ' || trim(p_bill_reference) || ')'
        ELSE '' END ||
      CASE WHEN NULLIF(trim(COALESCE(p_variance_reason, '')), '') IS NOT NULL
        THEN ' — ' || trim(p_variance_reason)
        ELSE '' END,
    v_po.event_id,
    v_unit_cost,
    COALESCE(p_received_date, CURRENT_DATE),
    false,
    v_po.id,
    v_po.supplier_id,
    p_actual_received_pack_qty,
    v_po_item.pack_label,
    v_po_item.ordered_stock_qty,
    'in'
  );

  SELECT count(*), count(received_at), COALESCE(sum(COALESCE(actual_line_total, 0)), 0)
  INTO v_total_lines, v_received_lines, v_total_actual
  FROM purchase_order_items
  WHERE purchase_order_id = v_po.id;

  v_new_status := CASE
    WHEN v_received_lines >= v_total_lines THEN 'received'
    WHEN v_received_lines > 0 THEN 'partially_received'
    ELSE v_po.status
  END;

  UPDATE purchase_orders
  SET status = v_new_status,
      bill_reference = COALESCE(NULLIF(trim(COALESCE(p_bill_reference, '')), ''), bill_reference),
      total_actual_cost = v_total_actual
  WHERE id = v_po.id;

  RETURN v_updated;
END;
$$;

-- ---------------------------------------------------------------------------
-- 8. Row Level Security & Grants
-- ---------------------------------------------------------------------------
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_pack_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active users view suppliers" ON suppliers;
CREATE POLICY "Active users view suppliers" ON suppliers FOR SELECT USING (current_user_is_active());
DROP POLICY IF EXISTS "Inventory managers edit suppliers" ON suppliers;
CREATE POLICY "Inventory managers edit suppliers" ON suppliers FOR ALL USING (has_permission('can_manage_inventory')) WITH CHECK (has_permission('can_manage_inventory'));

DROP POLICY IF EXISTS "Active users view pack options" ON inventory_pack_options;
CREATE POLICY "Active users view pack options" ON inventory_pack_options FOR SELECT USING (current_user_is_active());
DROP POLICY IF EXISTS "Inventory managers edit pack options" ON inventory_pack_options;
CREATE POLICY "Inventory managers edit pack options" ON inventory_pack_options FOR ALL USING (has_permission('can_manage_inventory')) WITH CHECK (has_permission('can_manage_inventory'));

DROP POLICY IF EXISTS "Active users view purchase orders" ON purchase_orders;
CREATE POLICY "Active users view purchase orders" ON purchase_orders FOR SELECT USING (current_user_is_active());
DROP POLICY IF EXISTS "Inventory managers edit purchase orders" ON purchase_orders;
CREATE POLICY "Inventory managers edit purchase orders" ON purchase_orders FOR ALL USING (has_permission('can_manage_inventory')) WITH CHECK (has_permission('can_manage_inventory'));

DROP POLICY IF EXISTS "Active users view purchase order items" ON purchase_order_items;
CREATE POLICY "Active users view purchase order items" ON purchase_order_items FOR SELECT USING (current_user_is_active());
DROP POLICY IF EXISTS "Inventory managers edit purchase order items" ON purchase_order_items;
CREATE POLICY "Inventory managers edit purchase order items" ON purchase_order_items FOR ALL USING (has_permission('can_manage_inventory')) WITH CHECK (has_permission('can_manage_inventory'));

GRANT SELECT, INSERT, UPDATE, DELETE ON suppliers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON inventory_pack_options TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON purchase_orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON purchase_order_items TO authenticated;

-- ---------------------------------------------------------------------------
-- 9. Seed Realistic Indian Wholesale Suppliers & Configure All 63 Seed Items
-- ---------------------------------------------------------------------------
INSERT INTO suppliers (name, contact_person, phone, category_specialty, market_area, payment_terms, notes) VALUES
  ('Sri Balaji Rice & Grains', 'Ramesh Gupta', '+91 98480 22110', 'Rice, Pulses & Bulk Staples', 'Begum Bazar, Hyderabad', 'Credit 15 Days', 'Supplies 25 kg & 50 kg sealed rice bags for functions and catering.'),
  ('Deccan Poultry & Meat Suppliers', 'Imran Qureshi', '+91 98490 33445', 'Chicken, Mutton & Eggs', 'Tolichowki, Hyderabad', 'Cash / UPI on Delivery', 'Whole kg orders accepted; exact weighing scale weight billed on delivery. Egg trays of 30.'),
  ('Gudimalkapur Fresh Sabzi Mandi', 'Venkatesh Yadav', '+91 98661 55220', 'Fresh Vegetables & Herbs', 'Gudimalkapur, Hyderabad', 'Daily Settlement', 'Loose kg or 25 kg crates for onions & tomatoes.'),
  ('Nizam Kirana & Masale', 'Faisal Siddiqui', '+91 97012 77889', 'Spices, Sauces, Dry Fruits & Kirana', 'Begum Bazar, Hyderabad', 'Credit 7 Days', 'Sauce bottles (500/650/700 ml/1 L), spices (100 g/500 g/1 kg), dry fruits & tins.'),
  ('Telangana Dairy & Oil Agency', 'Srinivas Reddy', '+91 99491 44667', 'Oil, Ghee, Milk, Curd, Cream & Butter', 'Mehdipatnam, Hyderabad', 'Credit 7 Days', 'Cooking oil 1 L/5 L/15 L tins, ghee jars/tins, milk packets & 5 L cans.')
ON CONFLICT (name) DO NOTHING;

DO $$
DECLARE
  v_rice_sup uuid;
  v_meat_sup uuid;
  v_veg_sup uuid;
  v_kirana_sup uuid;
  v_dairy_sup uuid;
  v_item record;
BEGIN
  SELECT id INTO v_rice_sup FROM suppliers WHERE name = 'Sri Balaji Rice & Grains';
  SELECT id INTO v_meat_sup FROM suppliers WHERE name = 'Deccan Poultry & Meat Suppliers';
  SELECT id INTO v_veg_sup FROM suppliers WHERE name = 'Gudimalkapur Fresh Sabzi Mandi';
  SELECT id INTO v_kirana_sup FROM suppliers WHERE name = 'Nizam Kirana & Masale';
  SELECT id INTO v_dairy_sup FROM suppliers WHERE name = 'Telangana Dairy & Oil Agency';

  -- Rice (25 kg & 50 kg bags)
  FOR v_item IN SELECT id, name, unit_cost, current_stock FROM inventory_items WHERE lower(name) IN ('basmathi rice', 'kurnoolsona rice') LOOP
    UPDATE inventory_items SET
      purchase_method = 'fixed_pack',
      purchase_unit_label = 'bag',
      pack_size = 25,
      pack_size_unit = 'kg',
      min_order_qty = 1,
      order_increment = 1,
      default_supplier_id = v_rice_sup,
      supplier_name = 'Sri Balaji Rice & Grains',
      min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 50 ELSE min_stock_threshold END,
      unit_cost = CASE WHEN unit_cost = 0 THEN (CASE WHEN lower(v_item.name) LIKE '%basmathi%' THEN 112 ELSE 58 END) ELSE unit_cost END
    WHERE id = v_item.id;

    IF NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, price_per_pack, is_default) VALUES
        (v_item.id, v_rice_sup, '25 kg bag', 'bag', 25, 'kg', CASE WHEN lower(v_item.name) LIKE '%basmathi%' THEN 2800 ELSE 1450 END, true),
        (v_item.id, v_rice_sup, '50 kg bag', 'bag', 50, 'kg', CASE WHEN lower(v_item.name) LIKE '%basmathi%' THEN 5500 ELSE 2850 END, false);
    END IF;
  END LOOP;

  -- Chicken & Mutton (Bulk Weight, whole kg orders)
  FOR v_item IN SELECT id, name, unit_cost FROM inventory_items WHERE lower(name) IN ('chicken bralier', 'mutton') LOOP
    UPDATE inventory_items SET
      purchase_method = 'bulk_weight',
      purchase_unit_label = 'kg',
      pack_size = 1,
      pack_size_unit = 'kg',
      min_order_qty = 5,
      order_increment = 1,
      default_supplier_id = v_meat_sup,
      supplier_name = 'Deccan Poultry & Meat Suppliers',
      unit_cost = CASE WHEN unit_cost = 0 THEN (CASE WHEN lower(v_item.name) LIKE '%mutton%' THEN 760 ELSE 210 END) ELSE unit_cost END
    WHERE id = v_item.id;

    IF NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, min_order_qty, order_increment, price_per_pack, is_default) VALUES
        (v_item.id, v_meat_sup, 'Bulk (whole kg)', 'kg', 1, 'kg', 5, 1, CASE WHEN lower(v_item.name) LIKE '%mutton%' THEN 760 ELSE 210 END, true);
    END IF;
  END LOOP;

  -- Eggs (Tray of 30 or single pieces)
  FOR v_item IN SELECT id FROM inventory_items WHERE lower(name) = 'eggs' LOOP
    UPDATE inventory_items SET
      purchase_method = 'individual_pieces',
      purchase_unit_label = 'tray',
      pack_size = 30,
      pack_size_unit = 'pcs',
      min_order_qty = 1,
      order_increment = 1,
      default_supplier_id = v_meat_sup,
      supplier_name = 'Deccan Poultry & Meat Suppliers',
      min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 60 ELSE min_stock_threshold END,
      unit_cost = CASE WHEN unit_cost = 0 THEN 6 ELSE unit_cost END
    WHERE id = v_item.id;

    IF NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, price_per_pack, is_default) VALUES
        (v_item.id, v_meat_sup, '30 pcs tray', 'tray', 30, 'pcs', 180, true),
        (v_item.id, v_meat_sup, 'Single piece', 'pcs', 1, 'pcs', 6, false);
    END IF;
  END LOOP;

  -- Sauces & Vinegar (500 ml, 650 ml, 700 ml, 1 L bottles — never imaginary sizes)
  FOR v_item IN SELECT id, name FROM inventory_items WHERE lower(name) IN ('venigar bottle', 'green chilli sos', 'tamata sos', 'soya sos') LOOP
    UPDATE inventory_items SET
      purchase_method = 'fixed_pack',
      purchase_unit_label = 'bottle',
      pack_size = 700,
      pack_size_unit = 'ml',
      min_order_qty = 1,
      order_increment = 1,
      default_supplier_id = v_kirana_sup,
      supplier_name = 'Nizam Kirana & Masale',
      min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 2 ELSE min_stock_threshold END,
      unit_cost = CASE WHEN unit_cost = 0 THEN (CASE WHEN lower(v_item.name) LIKE '%venigar%' THEN 95 ELSE 145 END) ELSE unit_cost END
    WHERE id = v_item.id;

    IF NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, price_per_pack, is_default) VALUES
        (v_item.id, v_kirana_sup, '500 ml bottle', 'bottle', 500, 'ml', CASE WHEN lower(v_item.name) LIKE '%venigar%' THEN 55 ELSE 80 END, false),
        (v_item.id, v_kirana_sup, '650 ml bottle', 'bottle', 650, 'ml', CASE WHEN lower(v_item.name) LIKE '%venigar%' THEN 70 ELSE 98 END, false),
        (v_item.id, v_kirana_sup, '700 ml bottle', 'bottle', 700, 'ml', CASE WHEN lower(v_item.name) LIKE '%venigar%' THEN 75 ELSE 105 END, true),
        (v_item.id, v_kirana_sup, '1 L bottle', 'bottle', 1, 'l', CASE WHEN lower(v_item.name) LIKE '%venigar%' THEN 95 ELSE 145 END, false);
    END IF;
  END LOOP;

  -- Cooking Oil & Salad Oil (1 L, 5 L, 15 L containers)
  FOR v_item IN SELECT id, name, default_unit FROM inventory_items WHERE lower(name) IN ('oil', 'salad oil') LOOP
    UPDATE inventory_items SET
      purchase_method = 'fixed_pack',
      purchase_unit_label = 'tin',
      pack_size = 15,
      pack_size_unit = v_item.default_unit,
      min_order_qty = 1,
      order_increment = 1,
      default_supplier_id = v_dairy_sup,
      supplier_name = 'Telangana Dairy & Oil Agency',
      min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 15 ELSE min_stock_threshold END,
      unit_cost = CASE WHEN unit_cost = 0 THEN 148 ELSE unit_cost END
    WHERE id = v_item.id;

    IF NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, price_per_pack, is_default) VALUES
        (v_item.id, v_dairy_sup, '1 ' || upper(v_item.default_unit) || ' pouch', 'pouch', 1, v_item.default_unit, 152, false),
        (v_item.id, v_dairy_sup, '5 ' || upper(v_item.default_unit) || ' can', 'can', 5, v_item.default_unit, 750, false),
        (v_item.id, v_dairy_sup, '15 ' || upper(v_item.default_unit) || ' tin', 'tin', 15, v_item.default_unit, 2220, true);
    END IF;
  END LOOP;

  -- Ghee (500 g, 1 kg, 5 kg, 15 kg)
  FOR v_item IN SELECT id FROM inventory_items WHERE lower(name) = 'ghee' LOOP
    UPDATE inventory_items SET
      purchase_method = 'fixed_pack',
      purchase_unit_label = 'tin',
      pack_size = 1,
      pack_size_unit = 'kg',
      min_order_qty = 1,
      order_increment = 1,
      default_supplier_id = v_dairy_sup,
      supplier_name = 'Telangana Dairy & Oil Agency',
      min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 5 ELSE min_stock_threshold END,
      unit_cost = CASE WHEN unit_cost = 0 THEN 620 ELSE unit_cost END
    WHERE id = v_item.id;

    IF NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, price_per_pack, is_default) VALUES
        (v_item.id, v_dairy_sup, '500 g jar', 'jar', 500, 'g', 320, false),
        (v_item.id, v_dairy_sup, '1 kg tin', 'tin', 1, 'kg', 620, true),
        (v_item.id, v_dairy_sup, '5 kg tin', 'tin', 5, 'kg', 3050, false),
        (v_item.id, v_dairy_sup, '15 kg tin', 'tin', 15, 'kg', 9000, false);
    END IF;
  END LOOP;

  -- Milk (500 ml, 1 L packets, 5 L can)
  FOR v_item IN SELECT id FROM inventory_items WHERE lower(name) = 'milk' LOOP
    UPDATE inventory_items SET
      purchase_method = 'bulk_volume',
      purchase_unit_label = 'pkt',
      pack_size = 1,
      pack_size_unit = 'l',
      min_order_qty = 1,
      order_increment = 1,
      default_supplier_id = v_dairy_sup,
      supplier_name = 'Telangana Dairy & Oil Agency',
      min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 5 ELSE min_stock_threshold END,
      unit_cost = CASE WHEN unit_cost = 0 THEN 64 ELSE unit_cost END
    WHERE id = v_item.id;

    IF NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, price_per_pack, is_default) VALUES
        (v_item.id, v_dairy_sup, '500 ml pkt', 'pkt', 500, 'ml', 33, false),
        (v_item.id, v_dairy_sup, '1 L pkt', 'pkt', 1, 'l', 64, true),
        (v_item.id, v_dairy_sup, '5 L can', 'can', 5, 'l', 310, false);
    END IF;
  END LOOP;

  -- Curd (500 g, 1 kg pkt, 5 kg bucket)
  FOR v_item IN SELECT id FROM inventory_items WHERE lower(name) = 'curd' LOOP
    UPDATE inventory_items SET
      purchase_method = 'fixed_pack',
      purchase_unit_label = 'pkt',
      pack_size = 1,
      pack_size_unit = 'kg',
      min_order_qty = 1,
      order_increment = 1,
      default_supplier_id = v_dairy_sup,
      supplier_name = 'Telangana Dairy & Oil Agency',
      min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 5 ELSE min_stock_threshold END,
      unit_cost = CASE WHEN unit_cost = 0 THEN 70 ELSE unit_cost END
    WHERE id = v_item.id;

    IF NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, price_per_pack, is_default) VALUES
        (v_item.id, v_dairy_sup, '500 g pkt', 'pkt', 500, 'g', 36, false),
        (v_item.id, v_dairy_sup, '1 kg pkt', 'pkt', 1, 'kg', 70, true),
        (v_item.id, v_dairy_sup, '5 kg bucket', 'bucket', 5, 'kg', 340, false);
    END IF;
  END LOOP;

  -- Vijaya Cream, Vijaya Butter, Milk Maid dabba, Pikka Kova
  UPDATE inventory_items SET
    purchase_method = 'fixed_pack', purchase_unit_label = 'carton', pack_size = 1, pack_size_unit = 'l',
    default_supplier_id = v_dairy_sup, supplier_name = 'Telangana Dairy & Oil Agency',
    min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 2 ELSE min_stock_threshold END,
    unit_cost = CASE WHEN unit_cost = 0 THEN 240 ELSE unit_cost END
  WHERE lower(name) = 'vijaya cream';

  UPDATE inventory_items SET
    purchase_method = 'fixed_pack', purchase_unit_label = 'block', pack_size = 500, pack_size_unit = 'g',
    default_supplier_id = v_dairy_sup, supplier_name = 'Telangana Dairy & Oil Agency',
    min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 2 ELSE min_stock_threshold END,
    unit_cost = CASE WHEN unit_cost = 0 THEN 580 ELSE unit_cost END
  WHERE lower(name) = 'vijaya butter';

  UPDATE inventory_items SET
    purchase_method = 'fixed_pack', purchase_unit_label = 'tin', pack_size = 400, pack_size_unit = 'ml',
    default_supplier_id = v_kirana_sup, supplier_name = 'Nizam Kirana & Masale',
    min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 2 ELSE min_stock_threshold END,
    unit_cost = CASE WHEN unit_cost = 0 THEN 365 ELSE unit_cost END
  WHERE lower(name) = 'milk maid dabba';

  UPDATE inventory_items SET
    purchase_method = 'bulk_weight', purchase_unit_label = 'kg', pack_size = 1, pack_size_unit = 'kg',
    default_supplier_id = v_dairy_sup, supplier_name = 'Telangana Dairy & Oil Agency',
    unit_cost = CASE WHEN unit_cost = 0 THEN 420 ELSE unit_cost END
  WHERE lower(name) = 'pikka kova';

  -- Bulk Vegetables (loose kg & 25 kg crates for onions & tomatoes)
  FOR v_item IN SELECT id, name FROM inventory_items WHERE lower(name) IN ('ullipaayalu', 'tomata', 'pacchimirchi', 'vankailu', 'gongoora aaku', 'karivepaku', 'allam', 'vellulli') LOOP
    UPDATE inventory_items SET
      purchase_method = 'bulk_weight',
      purchase_unit_label = 'kg',
      pack_size = 1,
      pack_size_unit = 'kg',
      min_order_qty = 1,
      order_increment = 1,
      default_supplier_id = v_veg_sup,
      supplier_name = 'Gudimalkapur Fresh Sabzi Mandi',
      unit_cost = CASE WHEN unit_cost = 0 THEN
        CASE lower(v_item.name)
          WHEN 'ullipaayalu' THEN 36
          WHEN 'tomata' THEN 30
          WHEN 'pacchimirchi' THEN 60
          WHEN 'allam' THEN 120
          WHEN 'vellulli' THEN 160
          ELSE 45
        END
      ELSE unit_cost END
    WHERE id = v_item.id;

    IF lower(v_item.name) IN ('ullipaayalu', 'tomata') AND NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, price_per_pack, is_default) VALUES
        (v_item.id, v_veg_sup, 'Bulk (whole kg)', 'kg', 1, 'kg', CASE WHEN lower(v_item.name) = 'ullipaayalu' THEN 36 ELSE 30 END, true),
        (v_item.id, v_veg_sup, '25 kg crate', 'crate', 25, 'kg', CASE WHEN lower(v_item.name) = 'ullipaayalu' THEN 850 ELSE 700 END, false);
    END IF;
  END LOOP;

  -- Spices, Masalas & Colours (100 g, 250 g, 500 g, 1 kg fixed packets)
  FOR v_item IN SELECT id, name FROM inventory_items WHERE lower(name) IN (
    'pasupu', 'kaaram', 'dhaniya powder', 'jilakarra powder', 'chicken tandoori masala',
    'chat masala', 'mutton masala', 'kasthurimethi aaku', 'white pepper', 'black pepper',
    'gasagasalu', 'shazeera', 'dalsinchekka', 'yaalukalu', 'lavangaalu',
    'aanasaa puvvu', 'mithai rangu', 'orange and red colour'
  ) LOOP
    UPDATE inventory_items SET
      purchase_method = 'fixed_pack',
      purchase_unit_label = 'pkt',
      pack_size = 500,
      pack_size_unit = 'g',
      min_order_qty = 1,
      order_increment = 1,
      default_supplier_id = v_kirana_sup,
      supplier_name = 'Nizam Kirana & Masale',
      min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 1 ELSE min_stock_threshold END,
      unit_cost = CASE WHEN unit_cost = 0 THEN
        CASE
          WHEN lower(v_item.name) IN ('yaalukalu', 'lavangaalu', 'gasagasalu', 'shazeera') THEN 1800
          WHEN lower(v_item.name) LIKE '%pepper%' THEN 760
          WHEN lower(v_item.name) LIKE '%masala%' THEN 520
          ELSE 260
        END
      ELSE unit_cost END
    WHERE id = v_item.id;

    IF NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, price_per_pack, is_default) VALUES
        (v_item.id, v_kirana_sup, '100 g pkt', 'pkt', 100, 'g', 45, false),
        (v_item.id, v_kirana_sup, '500 g pkt', 'pkt', 500, 'g', 210, true),
        (v_item.id, v_kirana_sup, '1 kg pkt', 'pkt', 1, 'kg', 400, false);
    END IF;
  END LOOP;

  -- Dry Fruits (250 g, 500 g, 1 kg packs)
  FOR v_item IN SELECT id, name FROM inventory_items WHERE lower(name) IN ('geedipappu', 'geedinuka', 'baadam', 'kissmiss', 'pucchhapappu') LOOP
    UPDATE inventory_items SET
      purchase_method = 'fixed_pack',
      purchase_unit_label = 'pkt',
      pack_size = 500,
      pack_size_unit = 'g',
      min_order_qty = 1,
      order_increment = 1,
      default_supplier_id = v_kirana_sup,
      supplier_name = 'Nizam Kirana & Masale',
      min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 2 ELSE min_stock_threshold END,
      unit_cost = CASE WHEN unit_cost = 0 THEN 780 ELSE unit_cost END
    WHERE id = v_item.id;

    IF NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, price_per_pack, is_default) VALUES
        (v_item.id, v_kirana_sup, '250 g pkt', 'pkt', 250, 'g', 200, false),
        (v_item.id, v_kirana_sup, '500 g pkt', 'pkt', 500, 'g', 390, true),
        (v_item.id, v_kirana_sup, '1 kg pkt', 'pkt', 1, 'kg', 760, false);
    END IF;
  END LOOP;

  -- Dry Staples: Sugar, Maida, Corn Flour, Salt, Kalluppu, Chana Dal, Tamarind (1 kg, 5 kg, 25 kg)
  FOR v_item IN SELECT id, name FROM inventory_items WHERE lower(name) IN ('sugar', 'maida', 'corn flour', 'salt', 'kalluppu', 'pacchhi sanagapappu', 'chinthapandu') LOOP
    UPDATE inventory_items SET
      purchase_method = 'fixed_pack',
      purchase_unit_label = 'pkt',
      pack_size = 1,
      pack_size_unit = 'kg',
      min_order_qty = 1,
      order_increment = 1,
      default_supplier_id = v_rice_sup,
      supplier_name = 'Sri Balaji Rice & Grains',
      min_stock_threshold = CASE WHEN min_stock_threshold = 0 THEN 10 ELSE min_stock_threshold END,
      unit_cost = CASE WHEN unit_cost = 0 THEN
        CASE
          WHEN lower(v_item.name) IN ('salt', 'kalluppu') THEN 26
          WHEN lower(v_item.name) = 'sugar' THEN 44
          WHEN lower(v_item.name) = 'chinthapandu' THEN 160
          ELSE 58
        END
      ELSE unit_cost END
    WHERE id = v_item.id;

    IF NOT EXISTS (SELECT 1 FROM inventory_pack_options WHERE inventory_item_id = v_item.id) THEN
      INSERT INTO inventory_pack_options (inventory_item_id, supplier_id, pack_label, purchase_unit_label, pack_size, pack_size_unit, price_per_pack, is_default) VALUES
        (v_item.id, v_rice_sup, '1 kg pkt', 'pkt', 1, 'kg', CASE WHEN lower(v_item.name) IN ('salt', 'kalluppu') THEN 26 WHEN lower(v_item.name) = 'sugar' THEN 44 ELSE 58 END, true),
        (v_item.id, v_rice_sup, '5 kg bag', 'bag', 5, 'kg', CASE WHEN lower(v_item.name) IN ('salt', 'kalluppu') THEN 125 WHEN lower(v_item.name) = 'sugar' THEN 215 ELSE 280 END, false),
        (v_item.id, v_rice_sup, '25 kg bag', 'bag', 25, 'kg', CASE WHEN lower(v_item.name) IN ('salt', 'kalluppu') THEN 600 WHEN lower(v_item.name) = 'sugar' THEN 1060 ELSE 1350 END, false);
    END IF;
  END LOOP;

  -- Individual Pieces: Bunches, Bread, Lemons, Coconuts, Bottle Gourd, Cloth
  UPDATE inventory_items SET
    purchase_method = 'individual_pieces', purchase_unit_label = 'bunch', pack_size = 1, pack_size_unit = 'pcs',
    default_supplier_id = v_veg_sup, supplier_name = 'Gudimalkapur Fresh Sabzi Mandi',
    unit_cost = CASE WHEN unit_cost = 0 THEN 12 ELSE unit_cost END
  WHERE lower(name) IN ('kotthimeera kattalu', 'podina kattalu');

  UPDATE inventory_items SET
    purchase_method = 'individual_pieces', purchase_unit_label = 'pcs', pack_size = 1, pack_size_unit = 'pcs',
    default_supplier_id = v_veg_sup, supplier_name = 'Gudimalkapur Fresh Sabzi Mandi',
    unit_cost = CASE WHEN unit_cost = 0 THEN
      CASE lower(name) WHEN 'nimmakailu' THEN 5 WHEN 'kobbarikailu' THEN 35 ELSE 40 END
    ELSE unit_cost END
  WHERE lower(name) IN ('nimmakailu', 'kobbarikailu', 'sorakai');

  UPDATE inventory_items SET
    purchase_method = 'individual_pieces', purchase_unit_label = 'loaf', pack_size = 1, pack_size_unit = 'pcs',
    default_supplier_id = v_kirana_sup, supplier_name = 'Nizam Kirana & Masale',
    unit_cost = CASE WHEN unit_cost = 0 THEN 48 ELSE unit_cost END
  WHERE lower(name) = 'navarang bread';

  UPDATE inventory_items SET
    purchase_method = 'individual_pieces', purchase_unit_label = 'pcs', pack_size = 1, pack_size_unit = 'pcs',
    default_supplier_id = v_kirana_sup, supplier_name = 'Nizam Kirana & Masale',
    unit_cost = CASE WHEN unit_cost = 0 THEN 120 ELSE unit_cost END
  WHERE lower(name) = 'sain cloath';

  -- Seed realistic opening stock (in whole packs!) ONLY if item currently has 0 stock and 0 movements
  FOR v_item IN
    SELECT i.id, i.name, i.default_unit, i.unit_cost,
      CASE lower(i.name)
        WHEN 'basmathi rice' THEN 50        -- 2 × 25 kg bags
        WHEN 'kurnoolsona rice' THEN 75     -- 3 × 25 kg bags
        WHEN 'oil' THEN 30                  -- 2 × 15 L tins
        WHEN 'salad oil' THEN 15            -- 1 × 15 L tin
        WHEN 'ghee' THEN 6                  -- 6 × 1 kg tins
        WHEN 'green chilli sos' THEN 1.4    -- 2 × 700 ml bottles
        WHEN 'tamata sos' THEN 2.1          -- 3 × 700 ml bottles
        WHEN 'soya sos' THEN 0.7            -- 1 × 700 ml bottle
        WHEN 'venigar bottle' THEN 1.4      -- 2 × 700 ml bottles
        WHEN 'eggs' THEN 90                 -- 3 × 30 pcs trays
        WHEN 'pasupu' THEN 2                -- 4 × 500 g pkts
        WHEN 'kaaram' THEN 3                -- 6 × 500 g pkts
        WHEN 'salt' THEN 15                 -- 3 × 5 kg bags
        WHEN 'sugar' THEN 25                -- 1 × 25 kg bag
        WHEN 'geedipappu' THEN 3            -- 6 × 500 g pkts
        WHEN 'milk' THEN 10                 -- 10 × 1 L pkts
        ELSE 0
      END AS open_qty,
      CASE lower(i.name)
        WHEN 'basmathi rice' THEN '2 bags × 25 kg'
        WHEN 'kurnoolsona rice' THEN '3 bags × 25 kg'
        WHEN 'oil' THEN '2 tins × 15 L'
        WHEN 'salad oil' THEN '1 tin × 15 L'
        WHEN 'ghee' THEN '6 tins × 1 kg'
        WHEN 'green chilli sos' THEN '2 bottles × 700 ml'
        WHEN 'tamata sos' THEN '3 bottles × 700 ml'
        WHEN 'soya sos' THEN '1 bottle × 700 ml'
        WHEN 'venigar bottle' THEN '2 bottles × 700 ml'
        WHEN 'eggs' THEN '3 trays × 30 pcs'
        WHEN 'pasupu' THEN '4 pkts × 500 g'
        WHEN 'kaaram' THEN '6 pkts × 500 g'
        WHEN 'salt' THEN '3 bags × 5 kg'
        WHEN 'sugar' THEN '1 bag × 25 kg'
        WHEN 'geedipappu' THEN '6 pkts × 500 g'
        WHEN 'milk' THEN '10 pkts × 1 L'
        ELSE NULL
      END AS pack_note
    FROM inventory_items i
    WHERE i.current_stock = 0
      AND NOT EXISTS (SELECT 1 FROM stock_movements sm WHERE sm.item_id = i.id)
      AND lower(i.name) IN (
        'basmathi rice', 'kurnoolsona rice', 'oil', 'salad oil', 'ghee',
        'green chilli sos', 'tamata sos', 'soya sos', 'venigar bottle',
        'eggs', 'pasupu', 'kaaram', 'salt', 'sugar', 'geedipappu', 'milk'
      )
  LOOP
    IF v_item.open_qty > 0 THEN
      UPDATE inventory_items SET current_stock = v_item.open_qty WHERE id = v_item.id;
      INSERT INTO stock_movements (item_id, movement_type, quantity, unit, unit_cost, pack_label, reason)
      VALUES (
        v_item.id, 'opening', v_item.open_qty, v_item.default_unit, v_item.unit_cost,
        v_item.pack_note, 'Opening wholesale stock (' || COALESCE(v_item.pack_note, '') || ')'
      );
    END IF;
  END LOOP;
END $$;
