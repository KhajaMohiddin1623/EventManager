-- MOIN EVENTS — Phase 3 Migration
-- Catering Menus, Dishes, Recipes, Ingredients, Inventory & Stock Ledger

-- ---------------------------------------------------------------------------
-- 1. Inventory Categories & Items
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO inventory_categories (name, sort_order) VALUES
  ('Groceries', 1),
  ('Vegetables', 2),
  ('Dairy', 3),
  ('Meat and Poultry', 4),
  ('Spices', 5),
  ('Cooking Ingredients', 6),
  ('Vanta Samanlu', 7),
  ('Decoration Materials', 8),
  ('General Event Supplies', 9),
  ('Other', 99)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES inventory_categories(id) ON DELETE RESTRICT,
  name text NOT NULL,
  default_unit text NOT NULL DEFAULT 'kg' CHECK (default_unit IN ('kg', 'g', 'l', 'ml', 'pcs', 'pkt', 'box', 'tin', 'set')),
  current_stock numeric(12,3) NOT NULL DEFAULT 0,
  reserved_stock numeric(12,3) NOT NULL DEFAULT 0 CHECK (reserved_stock >= 0),
  min_stock_threshold numeric(12,3) NOT NULL DEFAULT 0 CHECK (min_stock_threshold >= 0),
  unit_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  supplier_name text,
  storage_location text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_items_category ON inventory_items (category_id);

CREATE TRIGGER trg_inventory_items_updated_at
  BEFORE UPDATE ON inventory_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Immutable Stock Movement Ledger
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  movement_type text NOT NULL CHECK (
    movement_type IN (
      'opening',
      'purchase',
      'received',
      'reservation',
      'release_reservation',
      'issue',
      'return',
      'consumption',
      'wastage',
      'damaged',
      'adjustment'
    )
  ),
  quantity numeric(12,3) NOT NULL CHECK (quantity > 0),
  unit text NOT NULL,
  unit_cost numeric(12,2),
  movement_date date NOT NULL DEFAULT CURRENT_DATE,
  reason text NOT NULL,
  allow_negative_override boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_item ON stock_movements (item_id, movement_date DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_event ON stock_movements (event_id);

-- Atomic stock movement RPC enforcing non-negative stock unless authorized adjustment
CREATE OR REPLACE FUNCTION record_stock_movement(
  p_item_id uuid,
  p_movement_type text,
  p_quantity numeric,
  p_reason text,
  p_event_id uuid DEFAULT NULL,
  p_unit_cost numeric DEFAULT NULL,
  p_movement_date date DEFAULT CURRENT_DATE,
  p_allow_negative_override boolean DEFAULT false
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
    -- Positive adjustment adds stock unless allow_negative_override is explicitly marked with negative intent in reason
    v_delta_stock := p_quantity;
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
    item_id, event_id, movement_type, quantity, unit, unit_cost, movement_date, reason, allow_negative_override, created_by
  ) VALUES (
    p_item_id, p_event_id, p_movement_type, p_quantity, v_item.default_unit, COALESCE(p_unit_cost, v_item.unit_cost), COALESCE(p_movement_date, CURRENT_DATE), trim(p_reason), p_allow_negative_override, auth.uid()
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Recipes, Dishes & Menus
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Main Course',
  base_servings integer NOT NULL DEFAULT 100 CHECK (base_servings > 0),
  yield_factor numeric(6,3) NOT NULL DEFAULT 1.000 CHECK (yield_factor > 0 AND yield_factor <= 2.0),
  prep_notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_recipes_updated_at
  BEFORE UPDATE ON recipes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS recipe_ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id uuid NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  inventory_item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  quantity_per_base numeric(12,3) NOT NULL CHECK (quantity_per_base > 0),
  unit text NOT NULL CHECK (unit IN ('kg', 'g', 'l', 'ml', 'pcs', 'pkt', 'box', 'tin', 'set')),
  notes text
);

CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_recipe ON recipe_ingredients (recipe_id);

CREATE TABLE IF NOT EXISTS menus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  per_person_selling_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (per_person_selling_price >= 0),
  fixed_menu_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (fixed_menu_price >= 0),
  is_custom boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_menus_updated_at
  BEFORE UPDATE ON menus
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS menu_dishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_id uuid NOT NULL REFERENCES menus(id) ON DELETE CASCADE,
  recipe_id uuid NOT NULL REFERENCES recipes(id) ON DELETE RESTRICT,
  portion_multiplier numeric(6,2) NOT NULL DEFAULT 1.0 CHECK (portion_multiplier > 0),
  sort_order integer NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------------
-- 4. Event Catering Selections & Operational Ingredient Tracking
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_menus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  menu_id uuid REFERENCES menus(id) ON DELETE SET NULL,
  menu_name text NOT NULL,
  per_person_price numeric(12,2) NOT NULL DEFAULT 0,
  cooking_only_charge numeric(12,2) NOT NULL DEFAULT 0,
  consumables_cost numeric(12,2) NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS event_ingredient_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  inventory_item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  theoretical_qty numeric(12,3) NOT NULL DEFAULT 0,
  planned_purchase_qty numeric(12,3) NOT NULL DEFAULT 0,
  reserved_qty numeric(12,3) NOT NULL DEFAULT 0,
  issued_qty numeric(12,3) NOT NULL DEFAULT 0,
  actual_used_qty numeric(12,3) NOT NULL DEFAULT 0,
  returned_qty numeric(12,3) NOT NULL DEFAULT 0,
  wastage_qty numeric(12,3) NOT NULL DEFAULT 0,
  unit text NOT NULL,
  adjustment_reason text,
  updated_by uuid REFERENCES profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, inventory_item_id)
);

CREATE TRIGGER trg_event_ingredient_plans_updated_at
  BEFORE UPDATE ON event_ingredient_plans
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Row Level Security
-- ---------------------------------------------------------------------------
ALTER TABLE inventory_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipe_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_dishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_ingredient_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active users view inventory categories" ON inventory_categories FOR SELECT USING (current_user_is_active());
CREATE POLICY "Inventory managers edit inventory categories" ON inventory_categories FOR ALL USING (has_permission('can_manage_inventory')) WITH CHECK (has_permission('can_manage_inventory'));

CREATE POLICY "Active users view inventory items" ON inventory_items FOR SELECT USING (current_user_is_active());
CREATE POLICY "Inventory managers edit inventory items" ON inventory_items FOR ALL USING (has_permission('can_manage_inventory')) WITH CHECK (has_permission('can_manage_inventory'));

CREATE POLICY "Active users view stock movements" ON stock_movements FOR SELECT USING (current_user_is_active());
CREATE POLICY "Inventory managers insert stock movements" ON stock_movements FOR INSERT WITH CHECK (has_permission('can_manage_inventory'));

CREATE POLICY "Active users view recipes" ON recipes FOR SELECT USING (current_user_is_active());
CREATE POLICY "Catalog managers edit recipes" ON recipes FOR ALL USING (has_permission('can_manage_catalog')) WITH CHECK (has_permission('can_manage_catalog'));

CREATE POLICY "Active users view recipe ingredients" ON recipe_ingredients FOR SELECT USING (current_user_is_active());
CREATE POLICY "Catalog managers edit recipe ingredients" ON recipe_ingredients FOR ALL USING (has_permission('can_manage_catalog')) WITH CHECK (has_permission('can_manage_catalog'));

CREATE POLICY "Active users view menus" ON menus FOR SELECT USING (current_user_is_active());
CREATE POLICY "Catalog managers edit menus" ON menus FOR ALL USING (has_permission('can_manage_catalog')) WITH CHECK (has_permission('can_manage_catalog'));

CREATE POLICY "Active users view menu dishes" ON menu_dishes FOR SELECT USING (current_user_is_active());
CREATE POLICY "Catalog managers edit menu dishes" ON menu_dishes FOR ALL USING (has_permission('can_manage_catalog')) WITH CHECK (has_permission('can_manage_catalog'));

CREATE POLICY "Active users view event menus" ON event_menus FOR SELECT USING (current_user_is_active());
CREATE POLICY "Booking editors edit event menus" ON event_menus FOR ALL USING (has_permission('can_edit_bookings')) WITH CHECK (has_permission('can_edit_bookings'));

CREATE POLICY "Active users view event ingredient plans" ON event_ingredient_plans FOR SELECT USING (current_user_is_active());
CREATE POLICY "Authorized users manage event ingredient plans" ON event_ingredient_plans FOR ALL USING (has_permission('can_manage_inventory') OR has_permission('can_edit_bookings')) WITH CHECK (has_permission('can_manage_inventory') OR has_permission('can_edit_bookings'));
